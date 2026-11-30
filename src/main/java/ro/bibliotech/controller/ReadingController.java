package ro.bibliotech.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.*;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.*;

import java.util.List;

/** Recenzii, progresul de citire, statistici si recomandari pentru membrul autentificat. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ReadingController {

    private final ReviewService reviewService;
    private final ReadingService readingService;
    private final StatsService statsService;
    private final RecommendationService recommendationService;
    private final SheetService sheetService;

    @GetMapping("/books/{id}/reviews")
    public BookReviewsDto reviews(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return reviewService.forBook(id, me.getId(), me.getRole());
    }

    @PutMapping("/books/{id}/review")
    public ReviewDto saveReview(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                                @Valid @RequestBody ReviewRequest req) {
        return reviewService.save(me.getId(), me.getRole(), id, req);
    }

    @DeleteMapping("/books/{id}/review")
    public void deleteReview(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        reviewService.delete(me.getId(), id);
    }

    @GetMapping("/books/{id}/progress")
    public ProgressDto progress(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return readingService.get(me.getId(), id);
    }

    @PutMapping("/books/{id}/progress")
    public ProgressDto saveProgress(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                                    @Valid @RequestBody ProgressRequest req) {
        return readingService.save(me.getId(), id, req);
    }

    /** Fisele de lectura (UC35): notite personale, private, o singura fisa per carte. */
    @GetMapping("/me/sheets")
    public List<SheetDto> mySheets(@AuthenticationPrincipal AppUserDetails me) {
        return sheetService.mine(me.getId());
    }

    /** Fisa mea pentru o carte; 204 fara continut daca nu am scris-o inca. */
    @GetMapping("/books/{id}/sheet")
    public ResponseEntity<SheetDto> sheet(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return sheetService.forBook(me.getId(), id).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PutMapping("/books/{id}/sheet")
    public SheetDto saveSheet(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                              @Valid @RequestBody SheetRequest req) {
        return sheetService.save(me.getId(), id, req);
    }

    @DeleteMapping("/books/{id}/sheet")
    public void deleteSheet(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        sheetService.delete(me.getId(), id);
    }

    @GetMapping("/me/reviews")
    public List<ReviewDto> myReviews(@AuthenticationPrincipal AppUserDetails me) {
        return reviewService.mine(me.getId());
    }

    @GetMapping("/me/stats")
    public StatsDto stats(@AuthenticationPrincipal AppUserDetails me) {
        return statsService.stats(me.getId());
    }

    /** month = yyyy-MM (implicit luna curenta). */
    @GetMapping("/me/calendar")
    public List<CalendarEventDto> calendar(@AuthenticationPrincipal AppUserDetails me,
                                           @RequestParam(required = false) String month) {
        java.time.YearMonth ym;
        try {
            ym = month == null ? java.time.YearMonth.now() : java.time.YearMonth.parse(month);
        } catch (java.time.format.DateTimeParseException e) {
            throw ApiException.badRequest("Luna trebuie să fie în formatul aaaa-ll.");
        }
        return statsService.calendar(me.getId(), ym);
    }

    @GetMapping("/me/recommendations")
    public List<RecommendationDto> recommendations(@AuthenticationPrincipal AppUserDetails me) {
        return recommendationService.recommend(me.getId());
    }
}
