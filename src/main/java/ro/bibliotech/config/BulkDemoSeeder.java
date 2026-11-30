package ro.bibliotech.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import ro.bibliotech.dto.ReviewRequest;
import ro.bibliotech.entity.*;
import ro.bibliotech.repository.*;
import ro.bibliotech.service.LibraryService;
import ro.bibliotech.service.ReviewService;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Multe date de demonstratie, ca dashboard-ul, recomandarile si analiza de sentiment sa arate ca intr-o biblioteca
 * adevarata: un catalog extins, ~50 de cititori cu comportamente diferite (entuziasti, critici, cititori rapizi si
 * tacuti, ocazionali, cei care intarzie), fiecare cu genurile lui preferate, imprumuturi pe ultimul an grupate in
 * „perioade de citit”, intarzieri cu penalizari, note si recenzii scrise. Generatorul e determinist (acelasi seed),
 * ruleaza o singura data si doar cat timp bibliotech.demo-bulk=true. Parola conturilor: Test1234!
 */
@Component
@Order(3) // catalogul extins vine primul: DemoDataSeeder are nevoie de cel putin 4 carti
@Slf4j
@RequiredArgsConstructor
@ConditionalOnProperty(name = "bibliotech.demo-bulk", havingValue = "true")
public class BulkDemoSeeder implements CommandLineRunner {

    private record B(String title, String author, String category, int year) {
    }

    private record Persona(String name, double bias, double commentRate, int minLoans, int maxLoans, double onTime) {
    }

    private record City(String name, String county, double lat, double lon) {
    }

    private static final int READERS = 50;

    private static final List<B> EXTRA = List.of(
            new B("Ion", "Liviu Rebreanu", "Literatură română", 1920),
            new B("Pădurea spânzuraților", "Liviu Rebreanu", "Literatură română", 1922),
            new B("Enigma Otiliei", "George Călinescu", "Literatură română", 1938),
            new B("Moromeții", "Marin Preda", "Literatură română", 1955),
            new B("Maitreyi", "Mircea Eliade", "Literatură română", 1933),
            new B("Baltagul", "Mihail Sadoveanu", "Literatură română", 1930),
            new B("Ultima noapte de dragoste, întâia noapte de război", "Camil Petrescu", "Literatură română", 1930),
            new B("Rusoaica", "Gib Mihăescu", "Literatură română", 1933),
            new B("Orbitor", "Mircea Cărtărescu", "Literatură română", 1996),
            new B("Nostalgia", "Mircea Cărtărescu", "Literatură română", 1989),

            new B("Dune", "Frank Herbert", "Science fiction", 1965),
            new B("Fundația", "Isaac Asimov", "Science fiction", 1951),
            new B("Neuromancer", "William Gibson", "Science fiction", 1984),
            new B("Hobbitul", "J.R.R. Tolkien", "Science fiction", 1937),
            new B("Stăpânul inelelor", "J.R.R. Tolkien", "Science fiction", 1954),
            new B("Urzeala tronurilor", "George R.R. Martin", "Science fiction", 1996),
            new B("Ghidul autostopistului galactic", "Douglas Adams", "Science fiction", 1979),
            new B("1984", "George Orwell", "Science fiction", 1949),
            new B("Fahrenheit 451", "Ray Bradbury", "Science fiction", 1953),
            new B("Mâna stângă a întunericului", "Ursula K. Le Guin", "Science fiction", 1969),
            new B("Solaris", "Stanisław Lem", "Science fiction", 1961),
            new B("Marțianul", "Andy Weir", "Science fiction", 2011),

            new B("Clean Code", "Robert C. Martin", "Informatică", 2008),
            new B("The Pragmatic Programmer", "Andrew Hunt", "Informatică", 1999),
            new B("Introduction to Algorithms", "Thomas H. Cormen", "Informatică", 1990),
            new B("Design Patterns", "Erich Gamma", "Informatică", 1994),
            new B("Structure and Interpretation of Computer Programs", "Harold Abelson", "Informatică", 1985),
            new B("Code Complete", "Steve McConnell", "Informatică", 1993),
            new B("Refactoring", "Martin Fowler", "Informatică", 1999),
            new B("Eloquent JavaScript", "Marijn Haverbeke", "Informatică", 2011),
            new B("Learning Python", "Mark Lutz", "Informatică", 1999),
            new B("Computer Networks", "Andrew S. Tanenbaum", "Informatică", 1981),
            new B("Operating System Concepts", "Abraham Silberschatz", "Informatică", 1983),
            new B("Designing Data-Intensive Applications", "Martin Kleppmann", "Informatică", 2017),

            new B("Sapiens", "Yuval Noah Harari", "Istorie", 2011),
            new B("Homo Deus", "Yuval Noah Harari", "Istorie", 2015),
            new B("Arme, microbi și oțel", "Jared Diamond", "Istorie", 1997),
            new B("SPQR", "Mary Beard", "Istorie", 2015),
            new B("O scurtă istorie a românilor povestită celor tineri", "Neagu Djuvara", "Istorie", 2002),
            new B("Războiul Rece", "John Lewis Gaddis", "Istorie", 2005),
            new B("Secolul scurt", "Eric Hobsbawm", "Istorie", 1994),
            new B("Guns of August", "Barbara Tuchman", "Istorie", 1962),

            new B("Gândire rapidă, gândire lentă", "Daniel Kahneman", "Psihologie", 2011),
            new B("Obiceiuri atomice", "James Clear", "Psihologie", 2018),
            new B("Omul în căutarea sensului", "Viktor Frankl", "Psihologie", 1946),
            new B("Arta subtilă a nepăsării", "Mark Manson", "Psihologie", 2016),
            new B("Inteligența emoțională", "Daniel Goleman", "Psihologie", 1995),
            new B("Influența", "Robert Cialdini", "Psihologie", 1984),
            new B("Mindset", "Carol Dweck", "Psihologie", 2006),
            new B("Atașamentul adultului", "Amir Levine", "Psihologie", 2010),

            new B("Crimă în Orient Express", "Agatha Christie", "Thriller și polițist", 1934),
            new B("Zece negri mititei", "Agatha Christie", "Thriller și polițist", 1939),
            new B("Fata din tren", "Paula Hawkins", "Thriller și polițist", 2015),
            new B("Codul lui Da Vinci", "Dan Brown", "Thriller și polițist", 2003),
            new B("Bărbați care urăsc femeile", "Stieg Larsson", "Thriller și polițist", 2005),
            new B("Tăcerea mieilor", "Thomas Harris", "Thriller și polițist", 1988),
            new B("Dispărută", "Gillian Flynn", "Thriller și polițist", 2012),
            new B("Insula misterelor", "Dennis Lehane", "Thriller și polițist", 2003),

            new B("Mândrie și prejudecată", "Jane Austen", "Clasici și romance", 1813),
            new B("Jane Eyre", "Charlotte Brontë", "Clasici și romance", 1847),
            new B("Eu înainte de tine", "Jojo Moyes", "Clasici și romance", 2012),
            new B("Un om pe nume Ove", "Fredrik Backman", "Clasici și romance", 2012),
            new B("Dragoste în vremea holerei", "Gabriel García Márquez", "Clasici și romance", 1985),
            new B("Marele Gatsby", "F. Scott Fitzgerald", "Clasici și romance", 1925),
            new B("Anna Karenina", "Lev Tolstoi", "Clasici și romance", 1878),
            new B("Maestrul și Margareta", "Mihail Bulgakov", "Clasici și romance", 1967));

    private static final List<Persona> PERSONAS = List.of(
            new Persona("entuziast", 0.8, 0.70, 18, 34, 0.95),
            new Persona("critic", -0.9, 0.80, 8, 16, 0.85),
            new Persona("echilibrat", 0.0, 0.50, 10, 24, 0.85),
            new Persona("rapid si tacut", 0.3, 0.15, 26, 44, 0.90),
            new Persona("ocazional", 0.0, 0.30, 3, 9, 0.60),
            new Persona("intarziat", -0.2, 0.40, 8, 16, 0.35));
    /** Cate conturi din fiecare tip (in ordinea de mai sus), ca distributia sa nu fie uniforma. */
    private static final int[] PERSONA_WEIGHTS = {8, 6, 12, 6, 10, 6};

    private static final List<City> CITIES = List.of(
            new City("București", "București", 44.4268, 26.1025), new City("București", "București", 44.4268, 26.1025),
            new City("București", "București", 44.4268, 26.1025), new City("Cluj-Napoca", "Cluj", 46.7712, 23.6236),
            new City("Cluj-Napoca", "Cluj", 46.7712, 23.6236), new City("Iași", "Iași", 47.1585, 27.6014),
            new City("Iași", "Iași", 47.1585, 27.6014), new City("Timișoara", "Timiș", 45.7489, 21.2087),
            new City("Timișoara", "Timiș", 45.7489, 21.2087), new City("Brașov", "Brașov", 45.6427, 25.5887),
            new City("Constanța", "Constanța", 44.1598, 28.6348), new City("Craiova", "Dolj", 44.3302, 23.7949),
            new City("Sibiu", "Sibiu", 45.7983, 24.1256), new City("Oradea", "Bihor", 47.0465, 21.9189),
            new City("Galați", "Galați", 45.4353, 28.0080), new City("Ploiești", "Prahova", 44.9462, 26.0365),
            new City("Pitești", "Argeș", 44.8565, 24.8692), new City("Bacău", "Bacău", 46.5670, 26.9146),
            new City("Arad", "Arad", 46.1866, 21.3123), new City("Suceava", "Suceava", 47.6635, 26.2732),
            new City("Târgu Mureș", "Mureș", 46.5386, 24.5578));

    private static final String[] FIRST = {"Andrei", "Maria", "Elena", "Ioana", "Alexandru", "Cristina", "Mihaela",
            "Bogdan", "Daniel", "Gabriela", "Raluca", "Stefan", "Teodora", "Radu", "Diana", "Paul", "Alina", "Vlad",
            "Andreea", "Cosmin", "Larisa", "Matei", "Roxana", "Sorin", "Denisa", "Tudor", "Oana", "Cătălin", "Bianca",
            "Răzvan", "Simona", "Octavian", "Laura", "Adrian", "Corina", "Horia"};
    private static final String[] LAST = {"Popescu", "Ionescu", "Georgescu", "Dumitru", "Stan", "Constantin", "Munteanu",
            "Matei", "Rusu", "Stoica", "Dinu", "Marin", "Tudor", "Gheorghe", "Lazăr", "Moldovan", "Vasile", "Barbu",
            "Neagu", "Preda", "Oprea", "Sandu", "Cojocaru", "Diaconu", "Enache", "Nistor", "Pavel", "Ciobanu", "Toma",
            "Ene", "Badea", "Radu", "Florea", "Dragomir"};
    private static final String[] STREETS = {"Str. Libertății", "Bd. Unirii", "Str. Mihai Eminescu", "Calea Victoriei",
            "Str. Primăverii", "Str. Aleea Parcului", "Bd. Independenței", "Str. Florilor", "Str. Fabricii",
            "Str. Șoimilor", "Str. Teilor", "Bd. Republicii", "Str. Crinului", "Str. Gării", "Str. Școlii"};

    // ---- fraze pentru recenzii (limba romana; cuvinte pe care le recunoaste si analiza de sentiment) ----
    private static final String[] POS_GENERIC = {"Minunată, nu m-am putut opri din citit.", "Captivantă de la prima pagină.",
            "O recomand cu căldură!", "Excelentă, una dintre cele mai bune cărți citite anul acesta.",
            "Genială, am citit-o dintr-o suflare.", "Foarte frumoasă și emoționantă.", "Superbă, merită fiecare pagină.",
            "Fascinantă și plină de emoție.", "Una dintre preferatele mele."};
    private static final String[] POS_CHAR = {"Personajele sunt bine construite și memorabile.", "M-am atașat de personaje.",
            "Personajele sunt reale și convingătoare."};
    private static final String[] POS_END = {"Finalul a fost emoționant și surprinzător.", "Un final superb.",
            "Finalul m-a lăsat fără cuvinte, excelent."};
    private static final String[] POS_PLOT = {"Intriga este fascinantă și plină de răsturnări de situație.",
            "Povestea te ține captiv până la ultima pagină.", "Subiectul este original și bine dezvoltat."};
    private static final String[] POS_STYLE = {"Stilul de scriere este excelent, fluid și elegant.",
            "Autorul scrie superb, cu mult talent.", "Stil frumos și foarte bine scris."};
    private static final String[] POS_PACE = {"Ritmul este alert, nu te plictisești deloc.", "Ritm captivant, cu acțiune bună."};

    private static final String[] NEG_GENERIC = {"Plictisitoare, nu m-a prins deloc.",
            "Dezamăgitoare, mă așteptam la mult mai mult.", "Nu merită timpul pierdut.",
            "Mi s-a părut obositoare și greoaie.", "Foarte slabă, nu o recomand.", "O pierdere de timp, din păcate."};
    private static final String[] NEG_CHAR = {"Personajele m-au enervat, sunt superficiale și greu de crezut.",
            "Personajele nu m-au convins deloc.", "Personaje enervante și neconvingătoare."};
    private static final String[] NEG_END = {"Finalul a fost dezamăgitor și previzibil.", "Un final slab, grăbit și previzibil.",
            "Finalul m-a dezamăgit total."};
    private static final String[] NEG_PLOT = {"Intriga este slabă și previzibilă.", "Povestea e confuză și lipsită de sens.",
            "Subiectul este banal și previzibil."};
    private static final String[] NEG_STYLE = {"Stilul de scriere e greoi și încâlcit.", "Scris obositor, cu fraze interminabile.",
            "Stil rece și greu de urmărit."};
    private static final String[] NEG_PACE = {"Ritmul este prea lent și monoton, m-am plictisit.",
            "Foarte lentă la început, aproape am abandonat-o.", "Ritm greoi, cu pagini întregi plictisitoare."};

    private static final String[] NEUTRAL = {"O carte ok, fără surprize.", "Mediocră, nici bună, nici rea.",
            "Citibilă, dar nu m-a impresionat.", "Are momente bune, dar și părți plictisitoare.",
            "Frumoasă la început, dar cam lentă spre final.", "Se citește repede, dar nu o să-mi rămână în minte."};

    private static final String[] TECH_POS = {"Explicații clare și exemple foarte utile.", "Foarte utilă, am învățat enorm din ea.",
            "O referință excelentă, o recomand oricui lucrează în domeniu.", "Bine structurată și captivantă pentru o carte tehnică."};
    private static final String[] TECH_NEG = {"Prea teoretică și greoaie, m-am plictisit.", "Exemplele sunt învechite și plictisitoare.",
            "Dezamăgitoare, explicațiile sunt confuze."};
    private static final String[] TECH_NEUTRAL = {"Utilă, dar densă și cam obositoare.", "Bună ca referință, dar greu de citit pe nerăsuflate."};

    private final UserRepository users;
    private final BookRepository books;
    private final CategoryRepository categories;
    private final AuthorRepository authors;
    private final LibraryRepository libraries;
    private final LibraryBookRepository stock;
    private final LoanRepository loans;
    private final ReviewService reviewService;
    private final LibraryService libraryService;
    private final PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        // ruleaza o singura data: la repornire, cititorii demo exista deja (altfel s-ar adauga alti 50 la fiecare pornire)
        if (users.countByEmailEndingWith("@demo.ro") >= READERS) {
            log.info("Date demo (volum mare): exista deja cititorii demo, sar peste.");
            return;
        }
        Random rnd = new Random(2026);
        List<Library> network = libraries.findAll();
        if (network.isEmpty()) {
            log.info("Date demo (volum mare): nu exista biblioteci, sar peste.");
            return;
        }
        int added = extendCatalog(rnd, network);

        List<Book> catalog = books.findAllForRecommendation().stream()
                .sorted(Comparator.comparing(Book::getId)).toList();
        if (catalog.size() < 20) {
            log.info("Date demo (volum mare): catalogul are doar {} carti, sar peste.", catalog.size());
            return;
        }
        // calitatea „adevarata” a fiecarei carti: de ea depind notele tuturor, deci recomandarile colaborative au semnal
        Map<Long, Double> quality = new HashMap<>();
        for (Book b : catalog) {
            quality.put(b.getId(), Math.max(-1.5, Math.min(1.5, rnd.nextGaussian() * 0.8)));
        }
        Map<Long, List<Book>> byCategory = new HashMap<>();
        for (Book b : catalog) {
            byCategory.computeIfAbsent(b.getCategory().getId(), k -> new ArrayList<>()).add(b);
        }
        List<Long> richCategories = byCategory.entrySet().stream().filter(e -> e.getValue().size() >= 3)
                .map(Map.Entry::getKey).sorted().toList();

        List<Persona> personaPool = new ArrayList<>();
        for (int i = 0; i < PERSONAS.size(); i++) {
            for (int k = 0; k < PERSONA_WEIGHTS[i]; k++) {
                personaPool.add(PERSONAS.get(i));
            }
        }
        Collections.shuffle(personaPool, rnd);

        Set<String> usernames = new HashSet<>();
        int createdUsers = 0;
        int createdLoans = 0;
        int createdReviews = 0;
        for (int i = 0; i < READERS; i++) {
            String first = FIRST[rnd.nextInt(FIRST.length)];
            String last = LAST[rnd.nextInt(LAST.length)];
            String username = fold(first) + "." + fold(last);
            if (!usernames.add(username)) {
                username = username + (i + 1);
                usernames.add(username);
            }
            Persona persona = personaPool.get(i % personaPool.size());
            City city = CITIES.get(rnd.nextInt(CITIES.size()));
            double lat = city.lat() + (rnd.nextDouble() - 0.5) * 0.04;
            double lon = city.lon() + (rnd.nextDouble() - 0.5) * 0.04;
            String street = STREETS[rnd.nextInt(STREETS.length)];
            String number = String.valueOf(1 + rnd.nextInt(120));
            String phone = String.format(Locale.ROOT, "07%08d", rnd.nextInt(100_000_000));
            boolean pending = i % 17 == 16; // cativa conturi inca neactivate, pentru lista adminului
            List<Long> favorites = new ArrayList<>(richCategories);
            Collections.shuffle(favorites, rnd);
            favorites = new ArrayList<>(favorites.subList(0, Math.min(favorites.size(), 2 + rnd.nextInt(2))));
            int wanted = persona.minLoans() + rnd.nextInt(persona.maxLoans() - persona.minLoans() + 1);
            List<Integer> bursts = new ArrayList<>();
            for (int k = 0, n = 2 + rnd.nextInt(2); k < n; k++) {
                bursts.add(30 + rnd.nextInt(350));
            }
            String email = username + "@demo.ro";
            if (users.existsByUsername(username) || users.existsByEmail(email)) {
                continue;
            }

            User u = new User();
            u.setUsername(username);
            u.setPassword(encoder.encode("Test1234!"));
            u.setFirstName(first);
            u.setLastName(last);
            u.setEmail(email);
            u.setPhone(phone);
            u.setRole(Role.USER);
            u.setStatus(pending ? UserStatus.INACTIVE : UserStatus.ACTIVE);
            u.setEmailVerified(true);
            u.setStructuredAddress(street, number, city.name(), city.county());
            u.setLatitude(coord(lat));
            u.setLongitude(coord(lon));
            Library home = libraryService.nearest(u.getLatitude(), u.getLongitude());
            u.setHomeLibrary(home);
            u = users.save(u);
            createdUsers++;
            if (pending) {
                continue;
            }

            // pool-ul de carti preferate
            List<Book> favPool = new ArrayList<>();
            for (Long cid : favorites) {
                favPool.addAll(byCategory.getOrDefault(cid, List.of()));
            }
            if (favPool.isEmpty()) {
                favPool = catalog;
            }
            Set<Long> used = new HashSet<>();
            LocalDate today = LocalDate.now();
            int target = Math.min(wanted, catalog.size() * 6 / 10);
            for (int n = 0; n < target; n++) {
                Book book = null;
                for (int tries = 0; tries < 40 && book == null; tries++) {
                    List<Book> pool = rnd.nextDouble() < 0.7 ? favPool : catalog;
                    Book cand = pool.get(rnd.nextInt(pool.size()));
                    if (used.add(cand.getId())) {
                        book = cand;
                    }
                }
                if (book == null) {
                    break;
                }
                // data: 60% in „perioade de citit” (rafale), restul intamplator in ultimul an
                int offset = rnd.nextDouble() < 0.6
                        ? (int) Math.round(bursts.get(rnd.nextInt(bursts.size())) + rnd.nextGaussian() * 18)
                        : 3 + rnd.nextInt(400);
                offset = Math.max(3, Math.min(430, offset));
                LocalDate loanDate = today.minusDays(offset);
                boolean onTime = rnd.nextDouble() < persona.onTime();
                int held = onTime ? 4 + rnd.nextInt(11) : 15 + rnd.nextInt(14);
                LocalDate returned = loanDate.plusDays(held);
                if (returned.isAfter(today)) {
                    returned = today;
                }
                Loan loan = new Loan();
                loan.setUser(u);
                loan.setBook(book);
                loan.setLibrary(rnd.nextDouble() < 0.8 && home != null ? home : network.get(rnd.nextInt(network.size())));
                loan.setLoanDate(loanDate);
                loan.setDueDate(loanDate.plusDays(14));
                loan.setReturnDate(returned);
                long daysLate = Math.max(0, ChronoUnit.DAYS.between(loanDate.plusDays(14), returned));
                if (daysLate > 0 && rnd.nextDouble() < 0.7) {
                    loan.setPenaltyPaidAt(returned.atTime(10 + rnd.nextInt(8), rnd.nextInt(60)));
                    loan.setPenaltyPaidAmount(loan.getPenaltyPerDay().multiply(BigDecimal.valueOf(daysLate)));
                    loan.setPaymentMethod(rnd.nextBoolean() ? "CASH" : "CARD");
                }
                loans.save(loan);
                createdLoans++;

                // nu toate imprumuturile primesc nota (~70%), iar doar o parte au si comentariu
                if (rnd.nextDouble() < 0.70) {
                    boolean fav = favorites.contains(book.getCategory().getId());
                    double raw = 3 + persona.bias() + 1.1 * quality.get(book.getId()) + (fav ? 0.5 : -0.2)
                            + rnd.nextGaussian() * 0.6;
                    int rating = (int) Math.max(1, Math.min(5, Math.round(raw)));
                    String text = rnd.nextDouble() < persona.commentRate()
                            ? comment(rnd, rating, book.getCategory().getName().toLowerCase(Locale.ROOT).contains("informatic"))
                            : null;
                    reviewService.save(u.getId(), Role.USER, book.getId(), new ReviewRequest(rating, text));
                    createdReviews++;
                }
            }
        }
        log.info("Date demo (volum mare): {} carti adaugate, {} cititori, {} imprumuturi, {} recenzii. Parola conturilor: Test1234!",
                added, createdUsers, createdLoans, createdReviews);
    }

    /** Adauga in catalog cartile din lista de mai sus care lipsesc, cu stoc in majoritatea bibliotecilor. */
    private int extendCatalog(Random rnd, List<Library> network) {
        Map<String, Category> cats = new HashMap<>();
        for (Category c : categories.findAll()) {
            cats.put(c.getName().toLowerCase(Locale.ROOT), c);
        }
        Set<String> titles = new HashSet<>();
        for (Book b : books.findAll()) {
            titles.add(b.getTitle().toLowerCase(Locale.ROOT));
        }
        int added = 0;
        for (B spec : EXTRA) {
            if (titles.contains(spec.title().toLowerCase(Locale.ROOT))) {
                continue;
            }
            Category category = cats.get(spec.category().toLowerCase(Locale.ROOT));
            if (category == null) {
                Category n = new Category();
                n.setName(spec.category());
                n.setDescription("Categorie de demonstrație");
                category = categories.save(n);
                cats.put(spec.category().toLowerCase(Locale.ROOT), category);
            }
            Author author = authors.findByName(spec.author()).orElseGet(() -> {
                Author a = new Author();
                a.setName(spec.author());
                return authors.save(a);
            });
            // stoc: cate 1-4 exemplare in ~70% din biblioteci, minimum una
            Map<Library, Integer> copies = new LinkedHashMap<>();
            for (int k = 0; k < network.size(); k++) {
                if (k == 0 || rnd.nextDouble() < 0.7) {
                    copies.put(network.get(k), 1 + rnd.nextInt(4));
                }
            }
            int total = copies.values().stream().mapToInt(Integer::intValue).sum();
            Book book = new Book();
            book.setTitle(spec.title());
            book.setCategory(category);
            book.getAuthors().add(author);
            book.setPages(160 + rnd.nextInt(560));
            book.setPublicationYear(spec.year());
            book.setDescription("Carte din catalogul de demonstrație.");
            book.setTotalCopies(total);
            book.setAvailableCopies(total);
            book = books.save(book);
            for (Map.Entry<Library, Integer> e : copies.entrySet()) {
                LibraryBook lb = new LibraryBook();
                lb.setLibrary(e.getKey());
                lb.setBook(book);
                lb.setTotalCopies(e.getValue());
                lb.setAvailableCopies(e.getValue());
                stock.save(lb);
            }
            added++;
        }
        return added;
    }

    /** Recenzie in romana, cu polaritatea potrivita notei (si cu nuante: plusuri si minusuri in acelasi text). */
    private String comment(Random rnd, int rating, boolean tech) {
        List<String> parts = new ArrayList<>();
        switch (rating) {
            case 5 -> {
                parts.add(tech ? pick(rnd, TECH_POS) : pick(rnd, POS_GENERIC));
                parts.add(pickAspect(rnd, true));
                if (rnd.nextBoolean()) {
                    parts.add(pickAspect(rnd, true));
                }
            }
            case 4 -> {
                parts.add(tech ? pick(rnd, TECH_POS) : pickAspect(rnd, true));
                if (rnd.nextDouble() < 0.5) {
                    parts.add("Doar că " + lowerFirst(pick(rnd, NEG_PACE)));
                }
            }
            case 3 -> {
                parts.add(tech ? pick(rnd, TECH_NEUTRAL) : pick(rnd, NEUTRAL));
                if (rnd.nextBoolean()) {
                    parts.add(pickAspect(rnd, rnd.nextBoolean()));
                }
            }
            case 2 -> {
                parts.add(pickAspect(rnd, false));
                parts.add(tech ? pick(rnd, TECH_NEG) : pick(rnd, NEG_GENERIC));
                if (rnd.nextDouble() < 0.4) {
                    parts.add("Stilul e totuși ok.");
                }
            }
            default -> {
                parts.add(tech ? pick(rnd, TECH_NEG) : pick(rnd, NEG_GENERIC));
                parts.add(pickAspect(rnd, false));
            }
        }
        return String.join(" ", new LinkedHashSet<>(parts));
    }

    private String pickAspect(Random rnd, boolean positive) {
        String[][] pos = {POS_CHAR, POS_END, POS_PLOT, POS_STYLE, POS_PACE};
        String[][] neg = {NEG_CHAR, NEG_END, NEG_PLOT, NEG_STYLE, NEG_PACE};
        String[][] set = positive ? pos : neg;
        return pick(rnd, set[rnd.nextInt(set.length)]);
    }

    private static String pick(Random rnd, String[] options) {
        return options[rnd.nextInt(options.length)];
    }

    private static String lowerFirst(String s) {
        return s.isEmpty() ? s : Character.toLowerCase(s.charAt(0)) + s.substring(1);
    }

    private static BigDecimal coord(double v) {
        return new BigDecimal(String.format(Locale.ROOT, "%.6f", v));
    }

    private static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
