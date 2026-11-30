package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.ReviewRepository;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Partea GLOBALA a recomandarilor (cine ce a imprumutat, notele medii pe carte). E aceeasi pentru toti membrii
 * si costa cat tot istoricul de imprumuturi, deci se calculeaza o data la 2 minute si se tine in cache (Caffeine),
 * nu la fiecare cerere. Contine doar date simple (id-uri si numere), niciodata entitati JPA.
 * Metoda e intr-un bean separat ca @Cacheable sa functioneze (apelul din aceeasi clasa ocoleste proxy-ul).
 */
@Component
@RequiredArgsConstructor
public class RecommendationData {

    public record Snapshot(Map<Long, Set<Long>> borrowedBy, Map<Long, Double> avgRating, Map<Long, Long> ratingCount) {
    }

    private final LoanRepository loans;
    private final ReviewRepository reviews;

    @Cacheable("recommendationData")
    @Transactional(readOnly = true)
    public Snapshot load() {
        Map<Long, Set<Long>> borrowedBy = new HashMap<>();
        for (Object[] row : loans.allUserBook()) {
            borrowedBy.computeIfAbsent((Long) row[0], k -> new HashSet<>()).add((Long) row[1]);
        }
        Map<Long, Double> avgRating = new HashMap<>();
        Map<Long, Long> ratingCount = new HashMap<>();
        for (Object[] row : reviews.averages()) {
            avgRating.put((Long) row[0], ((Number) row[1]).doubleValue());
            ratingCount.put((Long) row[0], ((Number) row[2]).longValue());
        }
        return new Snapshot(borrowedBy, avgRating, ratingCount);
    }
}
