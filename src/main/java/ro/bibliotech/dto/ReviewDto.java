package ro.bibliotech.dto;

import ro.bibliotech.entity.Review;

import java.time.LocalDateTime;

/** O recenzie. reviewer = „Prenume N.”; bookTitle e util in lista „recenziile mele”. */
public record ReviewDto(Long id, Long bookId, String bookTitle, String reviewer, int rating, String comment,
                        String sentimentLabel, LocalDateTime createdAt, LocalDateTime updatedAt, boolean mine) {
    public static ReviewDto from(Review r, boolean mine) {
        String last = r.getUser().getLastName();
        String name = r.getUser().getFirstName() + (last == null || last.isBlank() ? "" : " " + last.charAt(0) + ".");
        return new ReviewDto(r.getId(), r.getBook().getId(), r.getBook().getTitle(), name, r.getRating(), r.getComment(),
                r.getSentimentLabel(), r.getCreatedAt(), r.getUpdatedAt(), mine);
    }
}
