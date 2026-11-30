package ro.bibliotech.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Cerere de imprumut facuta de un membru si decisa de administrator.
 * pendingKey = "userId-bookId" cat timp cererea e PENDING, altfel NULL; indexul UNIQUE din baza de date
 * interzice doua cereri in asteptare ale aceluiasi membru pentru aceeasi carte.
 */
@Entity
@Table(name = "loan_requests")
@Getter
@Setter
public class LoanRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    /** Biblioteca la care membrul vrea sa ridice cartea. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "library_id")
    private Library library;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RequestStatus status = RequestStatus.PENDING;

    @Column(name = "admin_note", length = 255)
    private String adminNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    /** Ziua si ora la care membrul vrea sa ridice cartea (aleasa la cerere; optionala pentru cererile vechi). */
    @Column(name = "pickup_at")
    private LocalDateTime pickupAt;

    @Column(name = "pending_key", length = 40)
    private String pendingKey;
}
