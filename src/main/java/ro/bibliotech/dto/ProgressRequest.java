package ro.bibliotech.dto;

import jakarta.validation.constraints.Min;

public record ProgressRequest(@Min(1) int lastPage, @Min(1) int totalPages) {
}
