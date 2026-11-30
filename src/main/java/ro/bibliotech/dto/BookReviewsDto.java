package ro.bibliotech.dto;

import java.util.List;

/** Recenziile unei carti: media, distributia pe stele (index 0 = 1 stea), lista si ce poate face utilizatorul curent. */
public record BookReviewsDto(double average, int count, int[] distribution, List<ReviewDto> reviews,
                             boolean canReview, ReviewDto mine) {
}
