package ro.bibliotech.dto;

import jakarta.validation.constraints.Pattern;

/** Culoarea de accent: #rrggbb, sau null / gol pentru culoarea implicita. */
public record AccentRequest(
        @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$", message = "Culoarea trebuie să fie în formatul #rrggbb") String color) {
}
