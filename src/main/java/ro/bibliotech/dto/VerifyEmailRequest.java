package ro.bibliotech.dto;

import jakarta.validation.constraints.NotBlank;

public record VerifyEmailRequest(
        @NotBlank(message = "Username-ul este obligatoriu") String username,
        @NotBlank(message = "Codul este obligatoriu") String code) {
}
