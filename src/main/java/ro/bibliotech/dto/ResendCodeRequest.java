package ro.bibliotech.dto;

import jakarta.validation.constraints.NotBlank;

public record ResendCodeRequest(@NotBlank(message = "Username-ul este obligatoriu") String username) {
}
