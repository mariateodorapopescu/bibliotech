package ro.bibliotech.dto;

import ro.bibliotech.validation.StrongPassword;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PasswordChangeRequest(
        @NotBlank(message = "Parola curentă este obligatorie") String currentPassword,
        @NotBlank(message = "Parola nouă este obligatorie")
        @StrongPassword String newPassword) {
}
