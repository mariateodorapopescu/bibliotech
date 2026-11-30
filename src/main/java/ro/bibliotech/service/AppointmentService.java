package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.AppointmentDto;
import ro.bibliotech.dto.SlotDto;
import ro.bibliotech.entity.AppointmentStatus;
import ro.bibliotech.entity.Library;
import ro.bibliotech.entity.Loan;
import ro.bibliotech.entity.RequestStatus;
import ro.bibliotech.entity.ReturnAppointment;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.LoanRequestRepository;
import ro.bibliotech.repository.ReturnAppointmentRepository;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Programari pentru returnarea cartilor: membrul alege ziua si ora la biblioteca de unde a imprumutat.
 * Reguli: luni-sambata, intervale de 30 de minute intre 09:00 si 17:30, cel mult 3 programari pe interval si
 * bibliotecă, cel mult 21 de zile in avans, cel putin o ora de acum incolo.
 */
@Service
@RequiredArgsConstructor
public class AppointmentService {

    static final LocalTime FIRST = LocalTime.of(9, 0);
    static final LocalTime LAST = LocalTime.of(17, 0);
    static final int CAPACITY = 3;
    static final int HORIZON_DAYS = 21;

    private final ReturnAppointmentRepository appointments;
    private final LoanRepository loans;
    private final LoanRequestRepository loanRequests;
    private final LibraryRepository libraries;

    @Transactional(readOnly = true)
    public List<AppointmentDto> mine(Long userId) {
        return appointments.findByUser(userId).stream().map(AppointmentDto::from).toList();
    }

    /** Pentru personal: programarile de azi incolo (si cele de ieri, ca sa se vada cele ratate). scope = biblioteca. */
    @Transactional(readOnly = true)
    public List<AppointmentDto> upcoming(Long scope) {
        return appointments.findForStaff(scope, LocalDate.now().minusDays(1).atStartOfDay(), AppointmentStatus.CANCELLED)
                .stream().map(AppointmentDto::from).toList();
    }

    /** Intervalele unei zile, cu locurile ramase. */
    @Transactional(readOnly = true)
    public List<SlotDto> slots(Long userId, Long loanId, LocalDate date) {
        Loan loan = ownActiveLoan(userId, loanId);
        Library library = libraryOf(loan);
        List<SlotDto> out = new ArrayList<>();
        if (!dayAllowed(date)) {
            return out;
        }
        Map<LocalDateTime, Integer> booked = new HashMap<>();
        for (ReturnAppointment a : appointments.findByLibraryIdAndStatusInAndScheduledAtBetween(library.getId(),
                AppointmentStatus.ACTIVE, date.atStartOfDay(), date.plusDays(1).atStartOfDay())) {
            booked.merge(a.getScheduledAt(), 1, Integer::sum);
        }
        LocalDateTime earliest = LocalDateTime.now().plusHours(1);
        for (LocalTime t = FIRST; !t.isAfter(LAST.plusMinutes(30)); t = t.plusMinutes(30)) {
            LocalDateTime at = date.atTime(t);
            // ultimul interval incepe la 17:30
            int free = CAPACITY - booked.getOrDefault(at, 0);
            out.add(new SlotDto(t.toString(), Math.max(free, 0), free > 0 && at.isAfter(earliest)));
        }
        return out;
    }

    /**
     * Membrul cere o programare (PENDING); bibliotecarul o confirma sau o respinge. O cerere activa pentru acelasi
     * imprumut este inlocuita (anulata), deci membrul isi poate muta ora.
     */
    @Transactional
    public AppointmentDto create(Long userId, Long loanId, LocalDateTime at) {
        Loan loan = ownActiveLoan(userId, loanId);
        Library library = libraryOf(loan);
        LocalDateTime when = at.withSecond(0).withNano(0);
        validateSlot(when);
        long taken = appointments.findByLibraryIdAndStatusInAndScheduledAtBetween(library.getId(),
                AppointmentStatus.ACTIVE, when, when).stream().filter(x -> !x.getLoan().getId().equals(loanId)).count();
        if (taken >= CAPACITY) {
            throw ApiException.conflict("Intervalul ales s-a ocupat. Alege altă oră.");
        }
        for (ReturnAppointment old : appointments.findByLoanIdAndStatusIn(loanId, AppointmentStatus.ACTIVE)) {
            old.setStatus(AppointmentStatus.CANCELLED);
        }
        appointments.flush();
        ReturnAppointment a = new ReturnAppointment();
        a.setLoan(loan);
        a.setUser(loan.getUser());
        a.setLibrary(library);
        a.setScheduledAt(when);
        appointments.saveAndFlush(a);
        return AppointmentDto.from(appointments.findByUser(userId).stream()
                .filter(x -> x.getId().equals(a.getId())).findFirst().orElse(a));
    }

    /** „Te asteptam”: bibliotecarul confirma programarea (doar pe cele din biblioteca lui; scope = null pentru admin). */
    @Transactional
    public AppointmentDto confirm(Long id, Long scope) {
        ReturnAppointment a = pending(id, scope);
        a.setStatus(AppointmentStatus.CONFIRMED);
        a.setNote(null);
        a.setDecidedAt(LocalDateTime.now());
        return AppointmentDto.from(a);
    }

    @Transactional
    public AppointmentDto reject(Long id, String note, Long scope) {
        ReturnAppointment a = pending(id, scope);
        a.setStatus(AppointmentStatus.REJECTED);
        a.setNote(note == null || note.isBlank() ? null : note.trim());
        a.setDecidedAt(LocalDateTime.now());
        return AppointmentDto.from(a);
    }

    @Transactional(readOnly = true)
    public long pendingCount(Long scope) {
        return appointments.countByStatus(scope, AppointmentStatus.PENDING);
    }

    private ReturnAppointment pending(Long id, Long scope) {
        ReturnAppointment a = appointments.findById(id)
                .orElseThrow(() -> ApiException.notFound("Programarea nu există."));
        if (scope != null && !scope.equals(a.getLibrary().getId())) {
            throw ApiException.forbidden("Programarea aparține altei biblioteci.");
        }
        if (a.getStatus() != AppointmentStatus.PENDING) {
            throw ApiException.conflict("Programarea a fost deja procesată.");
        }
        return a;
    }

    /** Intervalele de ridicare a unei carti la o biblioteca (pentru cererile de imprumut), cu locurile ramase. */
    @Transactional(readOnly = true)
    public List<SlotDto> pickupSlots(Long libraryId, LocalDate date) {
        libraries.findById(libraryId).orElseThrow(() -> ApiException.notFound("Biblioteca nu există."));
        List<SlotDto> out = new ArrayList<>();
        if (!dayAllowed(date)) {
            return out;
        }
        Map<LocalDateTime, Integer> booked = new HashMap<>();
        for (var r : loanRequests.findByLibraryIdAndPickupAtBetweenAndStatusIn(libraryId, date.atStartOfDay(),
                date.plusDays(1).atStartOfDay(), List.of(RequestStatus.PENDING, RequestStatus.APPROVED))) {
            booked.merge(r.getPickupAt(), 1, Integer::sum);
        }
        LocalDateTime earliest = LocalDateTime.now().plusHours(1);
        for (LocalTime t = FIRST; !t.isAfter(LAST.plusMinutes(30)); t = t.plusMinutes(30)) {
            LocalDateTime at = date.atTime(t);
            int free = CAPACITY - booked.getOrDefault(at, 0);
            out.add(new SlotDto(t.toString(), Math.max(free, 0), free > 0 && at.isAfter(earliest)));
        }
        return out;
    }

    /** Verifica un interval de ridicare ales la o cerere de imprumut (zi, ora, loc liber). */
    public void checkPickup(Long libraryId, LocalDateTime at) {
        validateSlot(at);
        long taken = loanRequests.countByLibraryIdAndPickupAtAndStatusIn(libraryId, at,
                List.of(RequestStatus.PENDING, RequestStatus.APPROVED));
        if (taken >= CAPACITY) {
            throw ApiException.conflict("Intervalul ales pentru ridicare s-a ocupat. Alege altă oră.");
        }
    }

    @Transactional
    public void cancel(Long userId, Long appointmentId) {
        ReturnAppointment a = appointments.findById(appointmentId)
                .orElseThrow(() -> ApiException.notFound("Programarea nu există."));
        if (!a.getUser().getId().equals(userId)) {
            throw ApiException.forbidden("Nu poți anula programarea altcuiva.");
        }
        if (!AppointmentStatus.ACTIVE.contains(a.getStatus())) {
            throw ApiException.conflict("Programarea nu mai poate fi anulată.");
        }
        a.setStatus(AppointmentStatus.CANCELLED);
    }

    // ---------------- reguli ----------------

    private Loan ownActiveLoan(Long userId, Long loanId) {
        Loan loan = loans.findById(loanId).orElseThrow(() -> ApiException.notFound("Împrumutul nu există."));
        if (!loan.getUser().getId().equals(userId)) {
            throw ApiException.forbidden("Acesta nu este împrumutul tău.");
        }
        if (loan.getReturnDate() != null) {
            throw ApiException.conflict("Cartea a fost deja returnată.");
        }
        return loan;
    }

    private Library libraryOf(Loan loan) {
        if (loan.getLibrary() == null) {
            throw ApiException.conflict("Împrumutul nu are o bibliotecă asociată. Returnează cartea direct la bibliotecă.");
        }
        return loan.getLibrary();
    }

    private static boolean dayAllowed(LocalDate d) {
        LocalDate today = LocalDate.now();
        return !d.isBefore(today) && !d.isAfter(today.plusDays(HORIZON_DAYS)) && d.getDayOfWeek() != DayOfWeek.SUNDAY;
    }

    private void validateSlot(LocalDateTime when) {
        LocalTime t = when.toLocalTime();
        boolean aligned = t.getMinute() % 30 == 0 && !t.isBefore(FIRST) && !t.isAfter(LAST.plusMinutes(30));
        if (!dayAllowed(when.toLocalDate()) || !aligned) {
            throw ApiException.badRequest("Alege o zi de luni până sâmbătă, în următoarele 3 săptămâni, între 09:00 și 17:30.");
        }
        if (!when.isAfter(LocalDateTime.now().plusHours(1))) {
            throw ApiException.badRequest("Programarea trebuie făcută cu cel puțin o oră înainte.");
        }
    }
}
