package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.SheetDto;
import ro.bibliotech.dto.SheetRequest;
import ro.bibliotech.entity.ReadingSheet;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.ReadingSheetRepository;
import ro.bibliotech.repository.UserRepository;

import java.util.List;
import java.util.Optional;

/**
 * Fisa de lectura (UC35): notite personale despre o carte. Orice membru autentificat isi poate tine fise pentru orice carte din catalog;
 * o singura fisa per carte, editabila. Fisele sunt private: se vad doar de proprietar.
 */
@Service
@RequiredArgsConstructor
public class SheetService {

    private final ReadingSheetRepository sheets;
    private final BookRepository books;
    private final UserRepository users;

    @Transactional(readOnly = true)
    public List<SheetDto> mine(Long userId) {
        return sheets.findByUser(userId).stream().map(SheetDto::from).toList();
    }

    @Transactional(readOnly = true)
    public Optional<SheetDto> forBook(Long userId, Long bookId) {
        return sheets.findByUserIdAndBookId(userId, bookId).map(SheetDto::from);
    }

    @Transactional
    public SheetDto save(Long userId, Long bookId, SheetRequest req) {
        String quote = clean(req.favouriteQuote());
        String notes = clean(req.notes());
        if (quote == null && notes == null) {
            throw ApiException.badRequest("Completează cel puțin citatul sau notițele.");
        }
        if (quote == null && req.quotePage() != null) {
            throw ApiException.badRequest("Pagina se poate nota doar împreună cu un citat.");
        }
        var book = books.findById(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        ReadingSheet s = sheets.findByUserIdAndBookId(userId, bookId).orElseGet(() -> {
            ReadingSheet n = new ReadingSheet();
            n.setUser(users.getReferenceById(userId));
            n.setBook(book);
            return n;
        });
        s.setFavouriteQuote(quote);
        s.setQuotePage(quote == null ? null : req.quotePage());
        s.setNotes(notes);
        return SheetDto.from(sheets.save(s));
    }

    @Transactional
    public void delete(Long userId, Long bookId) {
        ReadingSheet s = sheets.findByUserIdAndBookId(userId, bookId)
                .orElseThrow(() -> ApiException.notFound("Nu ai o fișă de lectură pentru această carte."));
        sheets.delete(s);
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
