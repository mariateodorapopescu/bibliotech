package ro.bibliotech.dto;

import java.util.List;

/** Statisticile de lectura ale unui membru, pentru dashboard. */
public record StatsDto(int totalLoans, int returned, int active, int overdueNow, int returnedOnTime, int returnedLate,
                       Integer onTimePercent, Double avgLoanDays, int totalPagesRead,
                       List<MonthStat> months, List<GenreStat> genres, SentimentSummary sentiment) {

    /** month = "2026-11"; borrowed = imprumutate in luna; read = returnate in luna; pages = paginile cartilor returnate. */
    public record MonthStat(String month, int borrowed, int read, int pages) {
    }

    public record GenreStat(String category, int loans, Double avgRating) {
    }

    /** Rezumatul analizei de sentiment pe recenziile membrului. */
    public record SentimentSummary(int reviewCount, int positive, int neutral, int negative, Double avgRating,
                                   List<String> insights) {
    }
}
