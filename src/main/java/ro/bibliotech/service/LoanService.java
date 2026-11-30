package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.config.LoanProperties;
import ro.bibliotech.dto.LoanDto;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.entity.Book;
import ro.bibliotech.entity.Library;
import ro.bibliotech.entity.LibraryBook;
import ro.bibliotech.entity.Loan;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.LibraryBookRepository;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.ReturnAppointmentRepository;
import ro.bibliotech.repository.UserRepository;

import java.time.LocalDate;
import java.util.List;

/** Fatada pentru imprumuturi: aloca si returneaza cartile, aplicand toate regulile. */
@Service
@RequiredArgsConstructor
public class LoanService {

    private final LoanRepository loans;
    private final BookRepository books;
    private final UserRepository users;
    private final LibraryRepository libraries;
    private final LibraryBookRepository stock;
    private final LoanProperties props;
    private final ReturnAppointmentRepository appointments;

    @Transactional(readOnly = true)
    public List<LoanDto> myLoans(Long userId) {
        return loans.findByUser(userId).stream().map(l -> LoanDto.from(l)).toList();
    }

    /** status = ALL, ACTIVE, OVERDUE sau RETURNED. scope = biblioteca bibliotecarului (null pentru administrator). */
    @Transactional(readOnly = true)
    public PageResponse<LoanDto> list(String status, int page, int size, Long scope) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        LocalDate today = LocalDate.now();
        String s = status == null ? "ALL" : status.trim().toUpperCase();
        var result = switch (s) {
            case "ACTIVE" -> loans.findActive(today, scope, pageable);
            case "OVERDUE" -> loans.findOverdue(today, scope, pageable);
            case "RETURNED" -> loans.findReturned(scope, pageable);
            case "ALL" -> loans.findAllLoans(scope, pageable);
            default -> throw ApiException.badRequest("Stare necunoscută: " + status);
        };
        return PageResponse.of(result.map(l -> LoanDto.from(l)));
    }

    /**
     * Aloca o carte unui utilizator din stocul unei biblioteci. Randurile cartii si al stocului sunt blocate
     * (SELECT ... FOR UPDATE), ca doua alocari simultane sa nu poata lua ultimul exemplar amandoua.
     * loanDate si dueDate sunt optionale: implicit azi, respectiv azi + zilele din configurare.
     */
    @Transactional
    public LoanDto allocate(Long userId, Long bookId, Long libraryId, LocalDate loanDate, LocalDate dueDate) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Utilizatorul nu există."));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw ApiException.conflict("Contul utilizatorului nu este activ.");
        }
        if (libraryId == null) {
            throw ApiException.badRequest("Cererea nu are o bibliotecă aleasă.");
        }
        Library library = libraries.findById(libraryId).orElseThrow(() -> ApiException.notFound("Biblioteca nu există."));
        Book book = books.findByIdForUpdate(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        LibraryBook lb = stock.findForUpdate(libraryId, bookId)
                .orElseThrow(() -> ApiException.conflict("Cartea nu se găsește în această bibliotecă."));

        if (loans.countByUserIdAndReturnDateIsNull(userId) >= props.getMaxActive()) {
            throw ApiException.conflict("Utilizatorul are deja " + props.getMaxActive() + " împrumuturi active.");
        }
        if (loans.existsByUserIdAndBookIdAndReturnDateIsNull(userId, bookId)) {
            throw ApiException.conflict("Utilizatorul are deja această carte împrumutată.");
        }
        if (lb.getAvailableCopies() <= 0) {
            throw ApiException.conflict("Nu mai sunt exemplare disponibile în această bibliotecă.");
        }

        LocalDate start = loanDate != null ? loanDate : LocalDate.now();
        LocalDate due = dueDate != null ? dueDate : start.plusDays(props.getDays());
        if (due.isBefore(start)) {
            throw ApiException.badRequest("Data restituirii nu poate fi înaintea datei împrumutului.");
        }
        Loan loan = new Loan();
        loan.setUser(user);
        loan.setBook(book);
        loan.setLibrary(library);
        loan.setLoanDate(start);
        loan.setDueDate(due);
        loan.setPenaltyPerDay(props.getPenaltyPerDay()); // tariful se copiaza pe imprumut
        lb.setAvailableCopies(lb.getAvailableCopies() - 1);
        book.setAvailableCopies(Math.max(0, book.getAvailableCopies() - 1));
        return LoanDto.from(loans.save(loan));
    }

    @Transactional(readOnly = true)
    public LoanDto get(Long loanId, Long scope) {
        return LoanDto.from(find(loanId, scope));
    }

    /** Bibliotecarul poate lucra doar cu imprumuturile bibliotecii lui. */
    private Loan find(Long loanId, Long scope) {
        Loan loan = loans.findById(loanId).orElseThrow(() -> ApiException.notFound("Împrumutul nu există."));
        if (scope != null && (loan.getLibrary() == null || !scope.equals(loan.getLibrary().getId()))) {
            throw ApiException.forbidden("Împrumutul aparține altei biblioteci.");
        }
        return loan;
    }

    /** Incasarea penalizarii dupa returnare (simulare de casa de marcat: se inregistreaza suma si metoda). */
    @Transactional
    public LoanDto payPenalty(Long loanId, String method, Long scope) {
        Loan loan = find(loanId, scope);
        if (loan.getReturnDate() == null) {
            throw ApiException.conflict("Penalizarea se achită după returnarea cărții.");
        }
        if (loan.getPenaltyPaidAt() != null) {
            throw ApiException.conflict("Penalizarea a fost deja achitată.");
        }
        String m = method == null ? "" : method.trim().toUpperCase();
        if (!m.equals("CASH") && !m.equals("CARD")) {
            throw ApiException.badRequest("Metoda de plată trebuie să fie numerar sau card.");
        }
        long late = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(loan.getDueDate(), loan.getReturnDate()));
        java.math.BigDecimal amount = loan.getPenaltyPerDay().multiply(java.math.BigDecimal.valueOf(late));
        if (amount.signum() <= 0) {
            throw ApiException.badRequest("Nu există penalizare de achitat.");
        }
        loan.setPenaltyPaidAmount(amount);
        loan.setPaymentMethod(m);
        loan.setPenaltyPaidAt(java.time.LocalDateTime.now());
        return LoanDto.from(loan);
    }

    /** returnDate este optionala (implicit azi) si nu poate fi inaintea datei imprumutului. */
    @Transactional
    public LoanDto giveBack(Long loanId, LocalDate returnDate, Long scope) {
        Loan loan = find(loanId, scope);
        Book book = books.findByIdForUpdate(loan.getBook().getId())
                .orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        if (loan.getReturnDate() != null) {
            throw ApiException.conflict("Cartea a fost deja returnată.");
        }
        LocalDate returned = returnDate != null ? returnDate : LocalDate.now();
        if (returned.isBefore(loan.getLoanDate())) {
            throw ApiException.badRequest("Data returnării nu poate fi înaintea datei împrumutului.");
        }
        loan.setReturnDate(returned);
        appointments.completeForLoan(loanId, ro.bibliotech.entity.AppointmentStatus.ACTIVE,
                ro.bibliotech.entity.AppointmentStatus.COMPLETED);
        if (loan.getLibrary() != null) {
            stock.findForUpdate(loan.getLibrary().getId(), book.getId()).ifPresent(lb ->
                    lb.setAvailableCopies(Math.min(lb.getAvailableCopies() + 1, lb.getTotalCopies())));
        }
        book.setAvailableCopies(Math.min(book.getAvailableCopies() + 1, book.getTotalCopies()));
        return LoanDto.from(loan);
    }
}
