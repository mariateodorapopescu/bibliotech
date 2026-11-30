package ro.bibliotech.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "Numele categoriei este obligatoriu") @Size(max = 80) String name,
        @Size(max = 255) String description) {
}
