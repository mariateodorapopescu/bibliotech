package ro.bibliotech.dto;

public record RecommendationDto(BookDto book, String reason, double score) {
}
