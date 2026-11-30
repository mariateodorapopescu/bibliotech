package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.BookStockDto;
import ro.bibliotech.dto.LibraryDto;
import ro.bibliotech.dto.LibraryRequest;
import ro.bibliotech.entity.Book;
import ro.bibliotech.entity.Library;
import ro.bibliotech.entity.LibraryBook;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.LibraryBookRepository;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.LoanRequestRepository;
import ro.bibliotech.repository.UserRepository;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

/** Bibliotecile din retea si stocul de carti al fiecareia. */
@Service
@RequiredArgsConstructor
public class LibraryService {

    private final LibraryRepository libraries;
    private final LibraryBookRepository stock;
    private final BookRepository books;
    private final LoanRepository loans;
    private final LoanRequestRepository requests;
    private final UserRepository users;

    // ---------------- biblioteci ----------------

    @Transactional(readOnly = true)
    public List<LibraryDto> list() {
        return libraries.findAllByOrderByCityAscNameAsc().stream().map(LibraryDto::from).toList();
    }

    @Transactional
    public LibraryDto create(LibraryRequest req) {
        String name = req.name().trim();
        if (libraries.existsByName(name)) {
            throw ApiException.conflict("Există deja o bibliotecă cu acest nume.");
        }
        Library l = new Library();
        apply(l, req);
        LibraryDto dto = LibraryDto.from(libraries.save(l));
        refreshHomeLibraries();
        return dto;
    }

    @Transactional
    public LibraryDto update(Long id, LibraryRequest req) {
        Library l = find(id);
        String name = req.name().trim();
        if (!name.equalsIgnoreCase(l.getName()) && libraries.existsByName(name)) {
            throw ApiException.conflict("Există deja o bibliotecă cu acest nume.");
        }
        apply(l, req);
        libraries.flush();
        refreshHomeLibraries();
        return LibraryDto.from(l);
    }

    /** Se poate sterge doar o biblioteca fara istoric (imprumuturi, cereri) si fara bibliotecari. */
    @Transactional
    public void delete(Long id) {
        Library l = find(id);
        if (loans.existsByLibraryId(id) || requests.existsByLibraryId(id)) {
            throw ApiException.conflict("Biblioteca are istoric de împrumuturi sau cereri și nu poate fi ștearsă.");
        }
        if (users.existsByLibraryId(id)) {
            throw ApiException.conflict("Biblioteca are bibliotecari asociați. Mută-i sau șterge-i întâi.");
        }
        List<LibraryBook> rows = stock.findByLibrary(id);
        stock.deleteByLibrary(id);
        for (LibraryBook lb : rows) {
            recompute(lb.getBook());
        }
        libraries.delete(l);
        libraries.flush();
        users.clearHomeLibrary(id);
        refreshHomeLibraries();
    }

    /** Distanta in km pe suprafata Pamantului (formula Haversine). */
    public static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    /** Cea mai apropiata biblioteca de un punct; null daca reteaua e goala. */
    @Transactional(readOnly = true)
    public Library nearest(BigDecimal lat, BigDecimal lon) {
        if (lat == null || lon == null) {
            return null;
        }
        return nearestOf(libraries.findAll(), lat, lon);
    }

    private static Library nearestOf(List<Library> all, BigDecimal lat, BigDecimal lon) {
        return all.stream()
                .min(Comparator.comparingDouble(l -> distanceKm(lat.doubleValue(), lon.doubleValue(),
                        l.getLatitude().doubleValue(), l.getLongitude().doubleValue())))
                .orElse(null);
    }

    /** Dupa ce reteaua se schimba (biblioteca noua, mutata sau stearsa), membrii isi primesc din nou cea mai apropiata. */
    private void refreshHomeLibraries() {
        // doar membrii care au coordonate; bibliotecile se citesc o singura data, nu cate o interogare per membru
        List<Library> all = libraries.findAll();
        for (var u : users.findByLatitudeIsNotNullAndLongitudeIsNotNull()) {
            u.setHomeLibrary(nearestOf(all, u.getLatitude(), u.getLongitude()));
        }
    }

    Library find(Long id) {
        return libraries.findById(id).orElseThrow(() -> ApiException.notFound("Biblioteca nu există."));
    }

    private void apply(Library l, LibraryRequest req) {
        l.setName(req.name().trim());
        l.setCity(req.city().trim());
        l.setAddress(req.address().trim());
        l.setLatitude(req.latitude());
        l.setLongitude(req.longitude());
        l.setPhone(req.phone() == null || req.phone().isBlank() ? null : req.phone().trim());
        l.setOpeningHours(req.openingHours() == null || req.openingHours().isBlank() ? null : req.openingHours().trim());
    }

    // ---------------- stoc ----------------

    /** Bibliotecile care au cartea, cu exemplarele disponibile in fiecare. */
    @Transactional(readOnly = true)
    public List<BookStockDto> stockOfBook(Long bookId) {
        return stock.findByBook(bookId).stream().map(BookStockDto::from).toList();
    }

    @Transactional(readOnly = true)
    public List<BookStockDto> stockOfLibrary(Long libraryId, Long scope) {
        checkScope(libraryId, scope);
        find(libraryId);
        return stock.findByLibrary(libraryId).stream().map(BookStockDto::from).toList();
    }

    /**
     * Seteaza numarul total de exemplare al unei carti intr-o biblioteca. Nu poate scadea sub cele aflate la
     * imprumut. Totalul cartii din catalog se recalculeaza ca suma stocurilor.
     */
    @Transactional
    public BookStockDto setStock(Long libraryId, Long bookId, int total, Long scope) {
        checkScope(libraryId, scope);
        Library library = find(libraryId);
        Book book = books.findByIdForUpdate(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        LibraryBook lb = stock.findForUpdate(libraryId, bookId).orElse(null);
        if (lb == null) {
            lb = new LibraryBook();
            lb.setLibrary(library);
            lb.setBook(book);
        }
        int onLoan = lb.getTotalCopies() - lb.getAvailableCopies();
        if (total < onLoan) {
            throw ApiException.conflict("Nu poți scădea sub " + onLoan + " exemplare: atâtea sunt acum la împrumut.");
        }
        lb.setTotalCopies(total);
        lb.setAvailableCopies(total - onLoan);
        stock.saveAndFlush(lb);
        recompute(book);
        return BookStockDto.from(lb);
    }

    /** Totalul si disponibilul cartii din catalog = suma stocurilor din toate bibliotecile. */
    private void recompute(Book book) {
        book.setTotalCopies((int) stock.sumTotal(book.getId()));
        book.setAvailableCopies((int) stock.sumAvailable(book.getId()));
    }

    private void checkScope(Long libraryId, Long scope) {
        if (scope != null && !scope.equals(libraryId)) {
            throw ApiException.forbidden("Poți gestiona doar stocul bibliotecii tale.");
        }
    }
}
