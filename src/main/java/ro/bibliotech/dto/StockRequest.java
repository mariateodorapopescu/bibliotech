package ro.bibliotech.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record StockRequest(
        @Min(value = 0, message = "Numărul de exemplare nu poate fi negativ")
        @Max(value = 10000, message = "Prea multe exemplare") int totalCopies) {
}
