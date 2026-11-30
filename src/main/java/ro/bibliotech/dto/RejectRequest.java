package ro.bibliotech.dto;

import jakarta.validation.constraints.Size;

/** Motivul optional al respingerii unei cereri. */
public record RejectRequest(@Size(max = 255, message = "Motivul poate avea cel mult 255 de caractere.") String note) {
}
