package ro.bibliotech.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Datele unei biblioteci, trimise de administrator la adaugare / editare. */
public record LibraryRequest(
        @NotBlank(message = "Numele este obligatoriu") @Size(max = 120) String name,
        @NotBlank(message = "Orașul este obligatoriu") @Size(max = 80) String city,
        @NotBlank(message = "Adresa este obligatorie") @Size(max = 200) String address,
        @NotNull(message = "Latitudinea este obligatorie")
        @DecimalMin(value = "-90", message = "Latitudine între -90 și 90") @DecimalMax(value = "90", message = "Latitudine între -90 și 90") BigDecimal latitude,
        @NotNull(message = "Longitudinea este obligatorie")
        @DecimalMin(value = "-180", message = "Longitudine între -180 și 180") @DecimalMax(value = "180", message = "Longitudine între -180 și 180") BigDecimal longitude,
        @Size(max = 30) String phone,
        @Size(max = 120) String openingHours) {
}
