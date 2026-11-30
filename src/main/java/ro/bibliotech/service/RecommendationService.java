package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.BookDto;
import ro.bibliotech.dto.RecommendationDto;
import ro.bibliotech.entity.Author;
import ro.bibliotech.entity.Book;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.ReviewRepository;

import java.util.*;

/**
 * Sistem de recomandare hibrid, explicabil:
 * 1) pe continut: profilul membrului = categoriile si autorii cartilor imprumutate, ajustat de note
 *    (peste 3 stele creste afinitatea, sub 3 o scade);
 * 2) colaborativ: cititori cu imprumuturi comune (similaritate Jaccard) sugereaza cartile lor;
 * 3) calitate: media notelor date de toti cititorii.
 * Cartile deja imprumutate nu se recomanda. Fiecare recomandare vine cu motivul ei.
 */
@Service
@RequiredArgsConstructor
public class RecommendationService {

    private static final int LIMIT = 6;

    private final BookRepository books;
    private final LoanRepository loans;
    private final ReviewRepository reviews;
    private final RecommendationData data;

    @Transactional(readOnly = true)
    public List<RecommendationDto> recommend(Long userId) {
        List<Book> all = books.findAllForRecommendation();
        Map<Long, Book> byId = new HashMap<>();
        all.forEach(b -> byId.put(b.getId(), b));

        // date globale (din cache, valabile 2 minute): cine ce a imprumutat, note medii pe carte
        RecommendationData.Snapshot snap = data.load();
        Map<Long, Set<Long>> borrowedBy = snap.borrowedBy();
        Map<Long, Double> avgRating = snap.avgRating();
        Map<Long, Long> ratingCount = snap.ratingCount();

        // datele mele, mereu proaspete (sunt putine si indexate): imprumuturile si notele date de mine
        Set<Long> mine = new HashSet<>(borrowedBy.getOrDefault(userId, Set.of()));
        for (var l : loans.findByUser(userId)) {
            mine.add(l.getBook().getId());
        }
        Map<Long, Integer> myRatings = new HashMap<>();
        for (var r : reviews.findByUser(userId)) {
            myRatings.put(r.getBook().getId(), r.getRating());
        }

        // profilul pe continut
        Map<Long, Double> categoryAffinity = new HashMap<>();
        Map<Long, Double> authorAffinity = new HashMap<>();
        Map<Long, String> authorName = new HashMap<>();
        Map<Long, String> categoryName = new HashMap<>();
        for (Long bookId : mine) {
            Book b = byId.get(bookId);
            if (b == null) {
                continue;
            }
            // 1 punct pentru imprumut + (nota - 3) pentru recenzie
            double w = 1 + (myRatings.containsKey(bookId) ? myRatings.get(bookId) - 3 : 0);
            categoryAffinity.merge(b.getCategory().getId(), w, Double::sum);
            categoryName.put(b.getCategory().getId(), b.getCategory().getName());
            for (Author a : b.getAuthors()) {
                authorAffinity.merge(a.getId(), w, Double::sum);
                authorName.put(a.getId(), a.getName());
            }
        }
        double maxCat = categoryAffinity.values().stream().mapToDouble(Math::abs).max().orElse(1);
        double maxAuth = authorAffinity.values().stream().mapToDouble(Math::abs).max().orElse(1);

        // colaborativ: cititori similari
        Map<Long, Double> collaborative = new HashMap<>();
        for (var e : borrowedBy.entrySet()) {
            if (e.getKey().equals(userId) || mine.isEmpty()) {
                continue;
            }
            Set<Long> other = e.getValue();
            long common = other.stream().filter(mine::contains).count();
            if (common == 0) {
                continue;
            }
            double jaccard = (double) common / (mine.size() + other.size() - common);
            for (Long b : other) {
                if (!mine.contains(b)) {
                    collaborative.merge(b, jaccard, Double::sum);
                }
            }
        }
        double maxCollab = collaborative.values().stream().mapToDouble(d -> d).max().orElse(1);

        record Scored(Book book, double score, String reason) {
        }
        List<Scored> scored = new ArrayList<>();
        for (Book b : all) {
            if (mine.contains(b.getId()) || b.getAvailableCopies() <= 0) {
                continue;
            }
            double cat = categoryAffinity.getOrDefault(b.getCategory().getId(), 0.0) / maxCat;
            double auth = 0;
            String authorHit = null;
            for (Author a : b.getAuthors()) {
                double v = authorAffinity.getOrDefault(a.getId(), 0.0) / maxAuth;
                if (v > auth) {
                    auth = v;
                    authorHit = authorName.get(a.getId());
                }
            }
            double collab = collaborative.getOrDefault(b.getId(), 0.0) / maxCollab;
            double quality = ratingCount.getOrDefault(b.getId(), 0L) > 0 ? (avgRating.get(b.getId()) - 3) / 2 : 0;
            double score = 1.5 * cat + 2.0 * auth + 1.5 * collab + 0.8 * quality;

            String reason;
            if (auth > 0 && authorHit != null) {
                reason = "Ai mai citit de la " + authorHit + ".";
            } else if (cat > 0.3) {
                reason = "Îți plac cărțile din categoria „" + b.getCategory().getName() + "”.";
            } else if (collab > 0.3) {
                reason = "Cititori cu gusturi asemănătoare cu ale tale au ales-o.";
            } else if (quality > 0.3) {
                reason = "Este foarte bine cotată de cititori (" + String.format(Locale.ROOT, "%.1f", avgRating.get(b.getId())) + " ★).";
            } else {
                reason = "O descoperire nouă din catalog.";
            }
            scored.add(new Scored(b, score, reason));
        }
        scored.sort(Comparator.comparingDouble(Scored::score).reversed().thenComparing(s -> s.book().getTitle()));
        return scored.stream().limit(LIMIT)
                .map(s -> new RecommendationDto(BookDto.from(s.book(), false), s.reason(), Math.round(s.score() * 100) / 100.0))
                .toList();
    }
}
