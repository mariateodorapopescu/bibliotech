package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.config.LoanProperties;
import ro.bibliotech.dto.LoanDto;
import ro.bibliotech.dto.LoanRequestDto;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.entity.Book;
import ro.bibliotech.entity.Library;
import ro.bibliotech.entity.LibraryBook;
import ro.bibliotech.entity.LoanRequest;
import ro.bibliotech.entity.RequestStatus;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.LibraryBookRepository;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.LoanRequestRepository;
import ro.bibliotech.repository.UserRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Cererile de imprumut: membrul cere, administratorul decide. Cererea NU rezerva exemplarul;
 * stocul scade abia la aprobare, prin LoanService.allocate (aceleasi reguli ca la alocarea directa).
 */
@Service
@RequiredArgsConstructor
public class LoanRequestService {

    private final LoanRequestRepository requests;
    private final LoanRepository loans;
    private final BookRepository books;
    private final UserRepository users;
    private final LibraryRepository libraries;
    private final LibraryBookRepository stock;
    private final LoanService loanService;
    private final LoanProperties props;
    private final AppointmentService appointmentService;

    @Transactional
    public LoanRequestDto create(Long userId, Long bookId, Long libraryId, java.time.LocalDateTime pickupAt) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Utilizatorul nu există."));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw ApiException.conflict("Contul tău nu este activ.");
        }
        Book book = books.findById(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        Library library = libraries.findById(libraryId).orElseThrow(() -> ApiException.notFound("Biblioteca nu există."));
        LibraryBook lb = stock.findByLibraryIdAndBookId(libraryId, bookId)
                .orElseThrow(() -> ApiException.conflict("Cartea nu se găsește în această bibliotecă."));
        if (lb.getAvailableCopies() <= 0) {
            throw ApiException.conflict("Nu mai sunt exemplare disponibile în această bibliotecă.");
        }
        if (loans.existsByUserIdAndBookIdAndReturnDateIsNull(userId, bookId)) {
            throw ApiException.conflict("Ai deja această carte împrumutată.");
        }
        if (requests.existsByUserIdAndBookIdAndStatus(userId, bookId, RequestStatus.PENDING)) {
            throw ApiException.conflict("Ai deja o cerere în așteptare pentru această carte.");
        }
        if (loans.countByUserIdAndReturnDateIsNull(userId) >= props.getMaxActive()) {
            throw ApiException.conflict("Ai deja " + props.getMaxActive() + " împrumuturi active.");
        }
        if (pickupAt != null) {
            appointmentService.checkPickup(libraryId, pickupAt.withSecond(0).withNano(0));
        }
        LoanRequest r = new LoanRequest();
        r.setPickupAt(pickupAt == null ? null : pickupAt.withSecond(0).withNano(0));
        r.setUser(user);
        r.setBook(book);
        r.setLibrary(library);
        r.setPendingKey(userId + "-" + bookId);
        return LoanRequestDto.from(requests.save(r));
    }

    @Transactional(readOnly = true)
    public List<LoanRequestDto> mine(Long userId) {
        return requests.findByUser(userId).stream().map(LoanRequestDto::from).toList();
    }

    /** status = PENDING (implicit), APPROVED, REJECTED sau ALL. */
    @Transactional(readOnly = true)
    public PageResponse<LoanRequestDto> list(String status, int page, int size, Long scope) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String s = status == null ? "PENDING" : status.trim().toUpperCase();
        var result = "ALL".equals(s)
                ? requests.findAllRequests(scope, pageable)
                : requests.findByStatus(parse(s, status), scope, pageable);
        return PageResponse.of(result.map(LoanRequestDto::from));
    }

    @Transactional(readOnly = true)
    public long pendingCount(Long scope) {
        return requests.countByStatusInLibrary(RequestStatus.PENDING, scope);
    }

    /** Aproba: creeaza imprumutul (cu toate verificarile) si inchide cererea, intr-o singura tranzactie. */
    @Transactional
    public LoanRequestDto approve(Long id, Long scope) {
        LoanRequest r = pendingRequest(id, scope);
        loanService.allocate(r.getUser().getId(), r.getBook().getId(), libraryOf(r), null, null);
        close(r, RequestStatus.APPROVED, null);
        return LoanRequestDto.from(r);
    }

    /**
     * Alocarea cu date alese (ecranul /admin/loans/new): singura cale prin care apare un imprumut, alaturi de approve.
     * Fara cerere in asteptare nu se poate aloca nimic.
     */
    @Transactional
    public LoanDto allocateFromRequest(Long id, LocalDate loanDate, LocalDate dueDate, Long scope) {
        LoanRequest r = pendingRequest(id, scope);
        LoanDto loan = loanService.allocate(r.getUser().getId(), r.getBook().getId(), libraryOf(r), loanDate, dueDate);
        close(r, RequestStatus.APPROVED, null);
        return loan;
    }

    @Transactional
    public LoanRequestDto reject(Long id, String note, Long scope) {
        LoanRequest r = pendingRequest(id, scope);
        String clean = note == null || note.isBlank() ? null : note.trim();
        close(r, RequestStatus.REJECTED, clean);
        return LoanRequestDto.from(r);
    }

    private Long libraryOf(LoanRequest r) {
        return r.getLibrary() == null ? null : r.getLibrary().getId();
    }

    /** Bibliotecarul decide doar cererile bibliotecii lui (scope = null pentru administrator). */
    private LoanRequest pendingRequest(Long id, Long scope) {
        LoanRequest r = requests.findById(id).orElseThrow(() -> ApiException.notFound("Cererea nu există."));
        if (scope != null && !scope.equals(libraryOf(r))) {
            throw ApiException.forbidden("Cererea aparține altei biblioteci.");
        }
        if (r.getStatus() != RequestStatus.PENDING) {
            throw ApiException.conflict("Cererea a fost deja procesată.");
        }
        return r;
    }

    private void close(LoanRequest r, RequestStatus status, String note) {
        r.setStatus(status);
        r.setAdminNote(note);
        r.setDecidedAt(LocalDateTime.now());
        r.setPendingKey(null); // elibereaza indexul UNIQUE: se poate cere din nou
    }

    private RequestStatus parse(String s, String original) {
        try {
            return RequestStatus.valueOf(s);
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Stare necunoscută: " + original);
        }
    }
}
