package ro.bibliotech.dto;

import jakarta.validation.constraints.NotBlank;

/** Plata penalizarii la casa de marcat: metoda este CASH sau CARD. */
public record PayRequest(@NotBlank String method) {
}
