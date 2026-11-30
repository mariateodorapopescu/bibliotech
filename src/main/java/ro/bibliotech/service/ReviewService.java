package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.BookReviewsDto;
import ro.bibliotech.dto.ReviewDto;
import ro.bibliotech.dto.ReviewRequest;
import ro.bibliotech.entity.Review;
import ro.bibliotech.entity.Role;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.ReviewRepository;
import ro.bibliotech.repository.UserRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** Recenzii cu stele si comentarii. Doar un membru care a imprumutat cartea o poate evalua (o singura recenzie, editabila). */
@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviews;
    private final BookRepository books;
    private final UserRepository users;
    private final LoanRepository loans;
    private final SentimentService sentiment;

    @Transactional(readOnly = true)
    public BookReviewsDto forBook(Long bookId, Long userId, Role role) {
        if (!books.existsById(bookId)) {
            throw ApiException.notFound("Cartea nu există.");
        }
        List<Review> all = reviews.findByBook(bookId);
        int[] dist = new int[5];
        double sum = 0;
        for (Review r : all) {
            dist[r.getRating() - 1]++;
            sum += r.getRating();
        }
        double avg = all.isEmpty() ? 0 : Math.round(sum / all.size() * 10) / 10.0;
        ReviewDto mine = all.stream().filter(r -> r.getUser().getId().equals(userId)).findFirst()
                .map(r -> ReviewDto.from(r, true)).orElse(null);
        boolean can = role == Role.USER && loans.existsByUserIdAndBookId(userId, bookId);
        List<ReviewDto> list = all.stream().map(r -> ReviewDto.from(r, r.getUser().getId().equals(userId))).toList();
        return new BookReviewsDto(avg, all.size(), dist, list, can, mine);
    }

    @Transactional
    public ReviewDto save(Long userId, Role role, Long bookId, ReviewRequest req) {
        if (role != Role.USER) {
            throw ApiException.forbidden("Doar membrii pot lăsa recenzii.");
        }
        var book = books.findById(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        if (!loans.existsByUserIdAndBookId(userId, bookId)) {
            throw ApiException.forbidden("Poți evalua o carte doar după ce ai împrumutat-o.");
        }
        String comment = req.comment() == null || req.comment().isBlank() ? null : req.comment().trim();
        Review r = reviews.findByUserIdAndBookId(userId, bookId).orElseGet(() -> {
            Review n = new Review();
            n.setUser(users.getReferenceById(userId));
            n.setBook(book);
            return n;
        });
        r.setRating(req.rating());
        r.setComment(comment);
        double combined = sentiment.combined(req.rating(), comment);
        r.setSentiment(BigDecimal.valueOf(combined).setScale(3, RoundingMode.HALF_UP));
        r.setSentimentLabel(sentiment.label(combined));
        Review saved = reviews.saveAndFlush(r);
        return ReviewDto.from(reviews.findByUserIdAndBookId(userId, bookId).orElse(saved), true);
    }

    @Transactional
    public void delete(Long userId, Long bookId) {
        reviews.findByUserIdAndBookId(userId, bookId).ifPresent(reviews::delete);
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> mine(Long userId) {
        return reviews.findByUser(userId).stream().map(r -> ReviewDto.from(r, true)).toList();
    }
}
