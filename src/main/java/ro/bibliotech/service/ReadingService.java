package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.ProgressDto;
import ro.bibliotech.dto.ProgressRequest;
import ro.bibliotech.entity.ReadingProgress;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.ReadingProgressRepository;
import ro.bibliotech.repository.UserRepository;

/** Memoreaza pagina la care a ramas fiecare cititor in PDF. */
@Service
@RequiredArgsConstructor
public class ReadingService {

    private final ReadingProgressRepository progress;
    private final BookRepository books;
    private final UserRepository users;

    @Transactional(readOnly = true)
    public ProgressDto get(Long userId, Long bookId) {
        return progress.findByUserIdAndBookId(userId, bookId)
                .map(p -> new ProgressDto(p.getLastPage(), p.getTotalPages()))
                .orElse(new ProgressDto(1, 0));
    }

    @Transactional
    public ProgressDto save(Long userId, Long bookId, ProgressRequest req) {
        if (req.lastPage() > req.totalPages()) {
            throw ApiException.badRequest("Pagina curentă depășește numărul de pagini.");
        }
        var book = books.findById(bookId).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        ReadingProgress p = progress.findByUserIdAndBookId(userId, bookId).orElseGet(() -> {
            ReadingProgress n = new ReadingProgress();
            n.setUser(users.getReferenceById(userId));
            n.setBook(book);
            return n;
        });
        p.setLastPage(req.lastPage());
        p.setTotalPages(req.totalPages());
        progress.save(p);
        return new ProgressDto(p.getLastPage(), p.getTotalPages());
    }
}
