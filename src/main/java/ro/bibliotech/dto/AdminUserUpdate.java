package ro.bibliotech.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import ro.bibliotech.entity.UserStatus;

/** Editarea unui cont de catre administrator: date personale si status (ACTIVE sau INACTIVE). */
public record AdminUserUpdate(
        @NotBlank(message = "Prenumele este obligatoriu") @Size(max = 80) String firstName,
        @NotBlank(message = "Numele este obligatoriu") @Size(max = 80) String lastName,
        @NotBlank(message = "Emailul este obligatoriu")
        @Email(message = "Emailul nu este valid") @Size(max = 120) String email,
        @NotBlank(message = "Telefonul este obligatoriu")
        @Pattern(regexp = "^[0-9+ ()-]{6,20}$", message = "Telefonul nu este valid") String phone,
        @NotNull(message = "Statusul este obligatoriu") UserStatus status) {
}
