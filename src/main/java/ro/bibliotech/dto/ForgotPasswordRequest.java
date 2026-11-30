package ro.bibliotech.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ForgotPasswordRequest(
        @NotBlank(message = "Emailul este obligatoriu") @Email(message = "Email invalid") String email) {
}
