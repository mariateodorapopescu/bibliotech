package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.StatsDto;
import ro.bibliotech.dto.StatsDto.GenreStat;
import ro.bibliotech.dto.StatsDto.MonthStat;
import ro.bibliotech.dto.StatsDto.SentimentSummary;
import ro.bibliotech.entity.Loan;
import ro.bibliotech.entity.Review;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.ReviewRepository;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Statistici de lectura pentru dashboardul unui membru + analiza de sentiment a recenziilor lui. */
@Service
@RequiredArgsConstructor
public class StatsService {

    private final LoanRepository loans;
    private final ReviewRepository reviews;
    private final SentimentService sentiment;
    private final ro.bibliotech.repository.ReadingProgressRepository progress;
    private final ro.bibliotech.repository.ReturnAppointmentRepository appointments;

    /** Evenimentele unei luni: imprumuturi, termene, returnari si zilele in care ai citit in PDF. */
    @Transactional(readOnly = true)
    public List<ro.bibliotech.dto.CalendarEventDto> calendar(Long userId, YearMonth month) {
        List<ro.bibliotech.dto.CalendarEventDto> out = new ArrayList<>();
        for (Loan l : loans.findByUser(userId)) {
            Long id = l.getBook().getId();
            String title = l.getBook().getTitle();
            Integer pages = l.getBook().getPages();
            if (YearMonth.from(l.getLoanDate()).equals(month)) {
                out.add(new ro.bibliotech.dto.CalendarEventDto(l.getLoanDate(), "LOAN", id, title, pages));
            }
            if (l.getReturnDate() == null && YearMonth.from(l.getDueDate()).equals(month)) {
                out.add(new ro.bibliotech.dto.CalendarEventDto(l.getDueDate(), "DUE", id, title, null));
            }
            if (l.getReturnDate() != null && YearMonth.from(l.getReturnDate()).equals(month)) {
                out.add(new ro.bibliotech.dto.CalendarEventDto(l.getReturnDate(), "RETURN", id, title, pages));
            }
        }
        for (var p : progress.findByUser(userId)) {
            LocalDate d = p.getUpdatedAt().toLocalDate();
            if (YearMonth.from(d).equals(month)) {
                out.add(new ro.bibliotech.dto.CalendarEventDto(d, "READ", p.getBook().getId(), p.getBook().getTitle(), p.getLastPage()));
            }
        }
        for (var a : appointments.findByUser(userId)) {
            LocalDate d = a.getScheduledAt().toLocalDate();
            if (ro.bibliotech.entity.AppointmentStatus.ACTIVE.contains(a.getStatus()) && YearMonth.from(d).equals(month)) {
                out.add(new ro.bibliotech.dto.CalendarEventDto(d, "APPOINTMENT", a.getLoan().getBook().getId(),
                        a.getLoan().getBook().getTitle(), null));
            }
        }
        out.sort(Comparator.comparing(ro.bibliotech.dto.CalendarEventDto::date));
        return out;
    }

    @Transactional(readOnly = true)
    public StatsDto stats(Long userId) {
        List<Loan> all = loans.findByUser(userId);
        List<Review> myReviews = reviews.findByUser(userId);
        LocalDate today = LocalDate.now();

        int returned = 0, onTime = 0, late = 0, active = 0, overdue = 0, pages = 0;
        long daysSum = 0;
        for (Loan l : all) {
            if (l.getReturnDate() == null) {
                active++;
                if (l.getDueDate().isBefore(today)) {
                    overdue++;
                }
            } else {
                returned++;
                daysSum += Math.max(0, ChronoUnit.DAYS.between(l.getLoanDate(), l.getReturnDate()));
                if (l.getReturnDate().isAfter(l.getDueDate())) {
                    late++;
                } else {
                    onTime++;
                }
                pages += l.getBook().getPages() == null ? 0 : l.getBook().getPages();
            }
        }
        Integer onTimePct = returned == 0 ? null : (int) Math.round(100.0 * onTime / returned);
        Double avgDays = returned == 0 ? null : Math.round(10.0 * daysSum / returned) / 10.0;

        // ultimele 12 luni, inclusiv cea curenta
        YearMonth now = YearMonth.now();
        Map<YearMonth, int[]> months = new LinkedHashMap<>();
        for (int i = 11; i >= 0; i--) {
            months.put(now.minusMonths(i), new int[3]);
        }
        for (Loan l : all) {
            int[] b = months.get(YearMonth.from(l.getLoanDate()));
            if (b != null) {
                b[0]++;
            }
            if (l.getReturnDate() != null) {
                int[] r = months.get(YearMonth.from(l.getReturnDate()));
                if (r != null) {
                    r[1]++;
                    r[2] += l.getBook().getPages() == null ? 0 : l.getBook().getPages();
                }
            }
        }
        List<MonthStat> monthStats = months.entrySet().stream()
                .map(e -> new MonthStat(e.getKey().toString(), e.getValue()[0], e.getValue()[1], e.getValue()[2])).toList();

        // genuri: imprumuturi + nota medie data
        Map<String, Integer> genreLoans = new HashMap<>();
        for (Loan l : all) {
            genreLoans.merge(l.getBook().getCategory().getName(), 1, Integer::sum);
        }
        Map<String, List<Integer>> genreRatings = new HashMap<>();
        for (Review r : myReviews) {
            genreRatings.computeIfAbsent(r.getBook().getCategory().getName(), k -> new ArrayList<>()).add(r.getRating());
        }
        List<GenreStat> genres = genreLoans.entrySet().stream()
                .map(e -> new GenreStat(e.getKey(), e.getValue(), genreRatings.containsKey(e.getKey())
                        ? Math.round(10.0 * genreRatings.get(e.getKey()).stream().mapToInt(i -> i).average().orElse(0)) / 10.0 : null))
                .sorted(Comparator.comparingInt(GenreStat::loans).reversed().thenComparing(GenreStat::category))
                .toList();

        return new StatsDto(all.size(), returned, active, overdue, onTime, late, onTimePct, avgDays, pages,
                monthStats, genres, summarize(myReviews, genreRatings));
    }

    /** Transforma recenziile in cateva propozitii: „se pare ca majoritatea cartilor nu ti-au placut…”. */
    private SentimentSummary summarize(List<Review> rs, Map<String, List<Integer>> genreRatings) {
        int pos = 0, neu = 0, neg = 0;
        double ratingSum = 0;
        int bored = 0, annoyed = 0, gripped = 0, commented = 0;
        Map<SentimentService.Topic, Integer> topicNeg = new EnumMap<>(SentimentService.Topic.class);
        Map<SentimentService.Topic, Integer> topicPos = new EnumMap<>(SentimentService.Topic.class);
        for (Review r : rs) {
            ratingSum += r.getRating();
            switch (r.getSentimentLabel() == null ? "NEUTRAL" : r.getSentimentLabel()) {
                case "POSITIVE" -> pos++;
                case "NEGATIVE" -> neg++;
                default -> neu++;
            }
            if (r.getComment() != null) {
                commented++;
                var f = sentiment.findings(r.getComment());
                f.negative().forEach(t -> topicNeg.merge(t, 1, Integer::sum));
                f.positive().forEach(t -> topicPos.merge(t, 1, Integer::sum));
                if (f.bored()) {
                    bored++;
                }
                if (f.annoyedByCharacters()) {
                    annoyed++;
                }
                if (f.gripped()) {
                    gripped++;
                }
            }
        }
        int n = rs.size();
        Double avg = n == 0 ? null : Math.round(10.0 * ratingSum / n) / 10.0;
        List<String> lines = new ArrayList<>();
        if (n == 0) {
            lines.add("Încă nu ai lăsat nicio recenzie. După ce împrumuți o carte, spune-ne ce ai crezut despre ea și îți vom înțelege mai bine gusturile.");
            return new SentimentSummary(0, 0, 0, 0, null, lines);
        }
        if (n < 3) {
            lines.add("Ai lăsat doar " + n + (n == 1 ? " recenzie" : " recenzii")
                    + ". Cu cel puțin 3 recenzii putem spune mai multe despre gusturile tale.");
        } else if (neg * 2 >= n) {
            lines.add("Se pare că majoritatea cărților nu ți-au plăcut (" + neg + " din " + n + " recenzii sunt negative).");
        } else if (pos * 2 >= n) {
            lines.add("Se pare că ți-au plăcut majoritatea cărților citite (" + pos + " din " + n + " recenzii sunt pozitive).");
        } else {
            lines.add("Părerile tale despre cărți sunt împărțite: " + pos + " pozitive, " + neu + " neutre, " + neg + " negative.");
        }
        if (bored >= 2 || (commented >= 3 && bored * 2 >= commented)) {
            lines.add("Ți s-au părut plictisitoare mai multe cărți (" + bored + " recenzii).");
        } else if (bored == 1) {
            lines.add("O carte ți s-a părut plictisitoare.");
        }
        if (annoyed >= 1) {
            lines.add("Personajele te-au enervat în " + annoyed + (annoyed == 1 ? " recenzie." : " recenzii."));
        } else if (topicNeg.getOrDefault(SentimentService.Topic.CHARACTERS, 0) >= 1) {
            lines.add("Personajele nu te-au convins în "
                    + topicNeg.get(SentimentService.Topic.CHARACTERS) + " recenzii.");
        }
        if (topicNeg.getOrDefault(SentimentService.Topic.ENDING, 0) >= 1) {
            lines.add("Finalul te-a dezamăgit în " + topicNeg.get(SentimentService.Topic.ENDING) + " recenzii.");
        }
        if (topicNeg.getOrDefault(SentimentService.Topic.PLOT, 0) >= 1) {
            lines.add("Intriga ți s-a părut slabă în " + topicNeg.get(SentimentService.Topic.PLOT) + " recenzii.");
        }
        if (topicNeg.getOrDefault(SentimentService.Topic.PACE, 0) >= 1) {
            lines.add("Ritmul unor cărți ți s-a părut prea lent.");
        }
        if (topicPos.getOrDefault(SentimentService.Topic.STYLE, 0) >= 1) {
            lines.add("Apreciezi stilul de scriere al autorilor pe care i-ai citit.");
        }
        if (topicPos.getOrDefault(SentimentService.Topic.CHARACTERS, 0) >= 1) {
            lines.add("Personajele bine construite te atrag.");
        }
        if (gripped >= 1) {
            lines.add("Ai fost captivat de " + gripped + (gripped == 1 ? " carte" : " cărți") + " pe care nu ai vrut să le lași din mână.");
        }
        // genul preferat / cel mai putin apreciat, doar daca avem cel putin doua genuri evaluate
        if (genreRatings.size() >= 2) {
            var best = genreRatings.entrySet().stream().max(Comparator.comparingDouble(e -> avgOf(e.getValue()))).orElseThrow();
            var worst = genreRatings.entrySet().stream().min(Comparator.comparingDouble(e -> avgOf(e.getValue()))).orElseThrow();
            if (avgOf(best.getValue()) > avgOf(worst.getValue())) {
                lines.add("Cele mai bune note le dai la „" + best.getKey() + "” (medie " + fmt(avgOf(best.getValue()))
                        + "), cele mai mici la „" + worst.getKey() + "” (medie " + fmt(avgOf(worst.getValue())) + ").");
            }
        }
        return new SentimentSummary(n, pos, neu, neg, avg, lines);
    }

    private static double avgOf(List<Integer> l) {
        return l.stream().mapToInt(i -> i).average().orElse(0);
    }

    private static String fmt(double d) {
        return String.format(Locale.ROOT, "%.1f", d);
    }
}
