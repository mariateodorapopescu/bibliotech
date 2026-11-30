package ro.bibliotech.dto;

import ro.bibliotech.validation.StrongPassword;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank(message = "Emailul este obligatoriu") @Email(message = "Email invalid") String email,
        @NotBlank(message = "Codul este obligatoriu") String code,
        @NotBlank(message = "Parola nouă este obligatorie")
        @StrongPassword String newPassword) {
}
