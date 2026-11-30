package ro.bibliotech.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import ro.bibliotech.dto.ProgressRequest;
import ro.bibliotech.dto.ReviewRequest;
import ro.bibliotech.entity.*;
import ro.bibliotech.repository.*;
import ro.bibliotech.service.LibraryService;
import ro.bibliotech.service.ReadingService;
import ro.bibliotech.service.ReviewService;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Date de demonstratie pentru dashboard, recomandari si analiza de sentiment: cativa cititori cu gusturi diferite,
 * imprumuturi returnate in ultimele luni si recenzii (stele + comentarii). Ruleaza o singura data pe utilizator si
 * doar cat timp bibliotech.demo-data=true. Parola conturilor: Test1234!
 */
@Component
@Order(4)
@Slf4j
@RequiredArgsConstructor
@ConditionalOnProperty(name = "bibliotech.demo-data", havingValue = "true")
public class DemoDataSeeder implements CommandLineRunner {

    /** carte (indice in catalog), nota, comentariu, acum cate zile s-a imprumutat, cate zile a tinut-o. */
    private record Entry(int book, int rating, String comment, int daysAgo, int heldDays) {
    }

    private final UserRepository users;
    private final BookRepository books;
    private final LoanRepository loans;
    private final LibraryRepository libraries;
    private final ReviewRepository reviews;
    private final ReviewService reviewService;
    private final ReadingService readingService;
    private final PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        List<Book> catalog = books.findAll().stream().sorted((a, b) -> a.getId().compareTo(b.getId())).toList();
        if (catalog.size() < 4) {
            log.info("Date demo: catalogul are prea putine carti ({}), sar peste.", catalog.size());
            return;
        }
        Library library = libraries.findAllByOrderByCityAscNameAsc().stream().findFirst().orElse(null);

        // Ana: critica, se plictiseste usor (pentru „majoritatea cartilor nu ti-au placut”)
        seed("ana", "Ana", "Ionescu", "ana@test.ro", catalog, library, List.of(
                new Entry(0, 2, "Mi s-a părut plictisitoare și prea lentă, nu m-a prins deloc. Personajele m-au enervat.", 135, 12),
                new Entry(1, 1, "Finalul a fost dezamăgitor și previzibil. Nu merită timpul pierdut.", 105, 20),
                new Entry(2, 2, "Intriga e slabă și personajele nu m-au convins. Stilul de scriere e totuși ok.", 80, 14),
                new Entry(3, 2, "Foarte plictisitoare, ritmul este prea lent și monoton.", 52, 10),
                new Entry(4, 4, "Surprinzător de bună, personaje bine construite!", 25, 9),
                new Entry(5, 3, null, 8, 5)));

        // Mihai: entuziast
        seed("mihai", "Mihai", "Popa", "mihai@test.ro", catalog, library, List.of(
                new Entry(0, 5, "Minunată! Nu m-am putut opri din citit, o recomand cu căldură.", 120, 9),
                new Entry(1, 5, "Captivantă de la prima pagină, stil excelent.", 95, 11),
                new Entry(2, 4, "O carte frumoasă, personaje memorabile și un final emoționant.", 70, 13),
                new Entry(3, 4, null, 45, 7),
                new Entry(5, 5, "Genială, un final superb.", 20, 6)));

        // Irina: gusturi mixte, se suprapune cu ceilalti
        seed("irina", "Irina", "Marinescu", "irina@test.ro", catalog, library, List.of(
                new Entry(0, 4, "Frumoasă, dar cam lentă la început.", 110, 15),
                new Entry(2, 5, "Excelentă, stilul de scriere m-a fermecat.", 85, 10),
                new Entry(4, 3, "Mediocră și previzibilă, personajele nu m-au convins.", 55, 16),
                new Entry(6, 5, "Fascinantă și plină de emoție.", 30, 8),
                new Entry(7, 4, "O poveste frumoasă, o recomand.", 12, 6)));

        // Vlad: cititor rapid, apreciaza aceleasi carti ca Mihai
        seed("vlad", "Vlad", "Radu", "vlad@test.ro", catalog, library, List.of(
                new Entry(1, 5, "Cea mai bună carte citită anul acesta, nu am putut s-o las din mână!", 100, 5),
                new Entry(3, 5, "Superbă, un ritm excelent.", 75, 7),
                new Entry(6, 4, null, 50, 9),
                new Entry(7, 2, "Greoaie și obositoare, un final dezamăgitor.", 24, 18)));

        // progres in PDF, ca sa apara si „ai citit” in calendar
        for (String u : List.of("ana", "mihai")) {
            users.findByUsername(u).ifPresent(user -> {
                try {
                    readingService.save(user.getId(), catalog.get(0).getId(), new ProgressRequest(34, 210));
                } catch (RuntimeException ignored) {
                    // cartea nu are pagini / PDF: nu e grav pentru demo
                }
            });
        }
        placeUsers();
        log.info("Date demo gata. Conturi: ana, mihai, irina, vlad (parola Test1234!).");
    }

    /** Da conturilor de test o adresa (in orase diferite), ca sa se vada biblioteca cea mai apropiata. */
    private void placeUsers() {
        record Place(String username, String street, String number, String city, String county, String lat, String lon) {
        }
        List<Library> network = libraries.findAll();
        if (network.isEmpty()) {
            return;
        }
        for (Place p : List.of(
                new Place("ana", "Str. Memorandumului", "5", "Cluj-Napoca", "Cluj", "46.769000", "23.590500"),
                new Place("mihai", "Str. Lăpușneanu", "10", "Iași", "Iași", "47.162000", "27.588000"),
                new Place("elena", "Calea Girocului", "20", "Timișoara", "Timiș", "45.742000", "21.235000"),
                new Place("irina", "Str. Lungă", "50", "Brașov", "Brașov", "45.652000", "25.612000"),
                new Place("vlad", "Calea Victoriei", "100", "București", "București", "44.440000", "26.097000"))) {
            users.findByUsername(p.username()).ifPresent(u -> {
                if (u.getStreet() != null) {
                    return;
                }
                java.math.BigDecimal lat = new java.math.BigDecimal(p.lat());
                java.math.BigDecimal lon = new java.math.BigDecimal(p.lon());
                u.setStructuredAddress(p.street(), p.number(), p.city(), p.county());
                u.setLatitude(lat);
                u.setLongitude(lon);
                network.stream().min(java.util.Comparator.comparingDouble(l -> LibraryService.distanceKm(
                        lat.doubleValue(), lon.doubleValue(), l.getLatitude().doubleValue(), l.getLongitude().doubleValue())))
                        .ifPresent(u::setHomeLibrary);
                users.save(u);
            });
        }
    }

    private void seed(String username, String first, String last, String email, List<Book> catalog, Library library,
                      List<Entry> entries) {
        User user = users.findByUsername(username).orElseGet(() -> {
            User u = new User();
            u.setUsername(username);
            u.setPassword(encoder.encode("Test1234!"));
            u.setFirstName(first);
            u.setLastName(last);
            u.setEmail(email);
            u.setPhone("0712345678");
            u.setRole(Role.USER);
            u.setStatus(UserStatus.ACTIVE);
            u.setEmailVerified(true);
            return users.save(u);
        });
        if (user.getRole() != Role.USER || !reviews.findByUser(user.getId()).isEmpty()) {
            return; // deja populat
        }
        Set<Long> used = new HashSet<>();
        LocalDate today = LocalDate.now();
        for (Entry e : entries) {
            Book book = catalog.get(e.book() % catalog.size());
            if (!used.add(book.getId())) {
                continue;
            }
            Loan loan = new Loan();
            loan.setUser(user);
            loan.setBook(book);
            loan.setLibrary(library);
            LocalDate loanDate = today.minusDays(e.daysAgo());
            loan.setLoanDate(loanDate);
            loan.setDueDate(loanDate.plusDays(14));
            LocalDate returned = loanDate.plusDays(e.heldDays());
            loan.setReturnDate(returned.isAfter(today) ? today : returned);
            loans.save(loan);
            reviewService.save(user.getId(), Role.USER, book.getId(), new ReviewRequest(e.rating(), e.comment()));
        }
        log.info("Date demo pentru {}: {} imprumuturi cu recenzii.", username, used.size());
    }
}
