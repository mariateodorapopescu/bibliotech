package ro.bibliotech.dto;

import jakarta.validation.constraints.NotNull;

/** Corpul cererii POST /api/loan-requests. */
public record LoanRequestCreate(@NotNull(message = "Alege o carte.") Long bookId,
                                @NotNull(message = "Alege biblioteca.") Long libraryId,
                                java.time.LocalDateTime pickupAt) {
}
