package ro.bibliotech.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public record AppointmentRequest(@NotNull(message = "Alege ziua și ora") LocalDateTime scheduledAt) {
}
