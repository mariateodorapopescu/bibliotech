package ro.bibliotech.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProfileUpdateRequest(
        @NotBlank(message = "Prenumele este obligatoriu") @Size(max = 80) String firstName,
        @NotBlank(message = "Numele este obligatoriu") @Size(max = 80) String lastName,
        @NotBlank(message = "Emailul este obligatoriu") @Email(message = "Emailul nu este valid") @Size(max = 120) String email,
        @NotBlank(message = "Telefonul este obligatoriu")
        @Pattern(regexp = "^[0-9+ ()-]{6,20}$", message = "Telefonul nu este valid") String phone,
        @Size(max = 150) String street, @Size(max = 20) String streetNumber,
        @Size(max = 80) String city, @Size(max = 60) String county,
        BigDecimal latitude, BigDecimal longitude) {
}
