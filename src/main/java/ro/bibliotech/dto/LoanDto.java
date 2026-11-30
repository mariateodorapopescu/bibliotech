package ro.bibliotech.dto;

import ro.bibliotech.entity.Loan;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Un imprumut, cu starea si penalizarea calculate:
 * penalizare = max(0, ziReferinta - dueDate) * tarif pe zi, unde ziReferinta = returnDate sau azi.
 */
public record LoanDto(Long id, Long userId, String username, Long bookId, String bookTitle,
                      LocalDate loanDate, LocalDate dueDate, LocalDate returnDate,
                      String status, long daysLate, BigDecimal penalty,
                      boolean penaltyPaid, String paymentMethod, LocalDateTime penaltyPaidAt,
                      Long libraryId, String libraryName) {

    public static LoanDto from(Loan l) {
        LocalDate today = LocalDate.now();
        LocalDate reference = l.getReturnDate() != null ? l.getReturnDate() : today;
        long late = Math.max(0, ChronoUnit.DAYS.between(l.getDueDate(), reference));
        String status = l.getReturnDate() != null ? "RETURNED"
                : l.getDueDate().isBefore(today) ? "OVERDUE" : "ACTIVE";
        BigDecimal penalty = l.getPenaltyPerDay().multiply(BigDecimal.valueOf(late));
        return new LoanDto(l.getId(), l.getUser().getId(), l.getUser().getUsername(),
                l.getBook().getId(), l.getBook().getTitle(),
                l.getLoanDate(), l.getDueDate(), l.getReturnDate(), status, late, penalty,
                l.getPenaltyPaidAt() != null, l.getPaymentMethod(), l.getPenaltyPaidAt(),
                l.getLibrary() == null ? null : l.getLibrary().getId(),
                l.getLibrary() == null ? null : l.getLibrary().getName());
    }
}
