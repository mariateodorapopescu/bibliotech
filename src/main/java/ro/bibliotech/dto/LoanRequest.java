package ro.bibliotech.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/**
 * Alocarea unui imprumut de catre administrator: se face DOAR pe baza unei cereri in asteptare a membrului.
 * Datele sunt optionale: implicit azi si azi + 14 zile.
 */
public record LoanRequest(
        @NotNull(message = "Cererea este obligatorie") Long requestId,
        LocalDate loanDate,
        LocalDate dueDate) {
}
