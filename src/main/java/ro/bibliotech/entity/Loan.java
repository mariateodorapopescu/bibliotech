package ro.bibliotech.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Coloana generata active_book_id (din baza de date) NU este mapata: o foloseste doar indexul
 * unic (user_id, active_book_id), care interzice doua imprumuturi active ale aceleiasi carti.
 */
@Entity
@Table(name = "loans")
@Getter
@Setter
public class Loan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    /** Biblioteca de unde s-a imprumutat cartea. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "library_id")
    private Library library;

    @Column(name = "loan_date", nullable = false)
    private LocalDate loanDate;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    /** NULL = inca neintoarsa. */
    @Column(name = "return_date")
    private LocalDate returnDate;

    /** Tariful pe zi, copiat la momentul imprumutului (snapshot). */
    @Column(name = "penalty_per_day", nullable = false, precision = 8, scale = 2)
    private BigDecimal penaltyPerDay = new BigDecimal("50.00");

    /** Plata penalizarii la casa de marcat (NULL = neachitata). */
    @Column(name = "penalty_paid_at")
    private LocalDateTime penaltyPaidAt;

    @Column(name = "penalty_paid_amount", precision = 8, scale = 2)
    private BigDecimal penaltyPaidAmount;

    /** CASH sau CARD. */
    @Column(name = "payment_method", length = 10)
    private String paymentMethod;

    @Column(name = "reminder_sent", nullable = false)
    private boolean reminderSent = false;

    @Column(name = "reminder_sent_at")
    private LocalDateTime reminderSentAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
