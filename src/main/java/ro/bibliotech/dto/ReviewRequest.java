package ro.bibliotech.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record ReviewRequest(
        @Min(value = 1, message = "Nota minimă este 1 stea") @Max(value = 5, message = "Nota maximă este 5 stele") int rating,
        @Size(max = 2000, message = "Comentariul poate avea cel mult 2000 de caractere") String comment) {
}
