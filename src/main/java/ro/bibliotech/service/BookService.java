package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.dto.BookDto;
import ro.bibliotech.dto.BookRequest;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.entity.*;
import ro.bibliotech.repository.*;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

/** Catalogul de carti: cautare pentru utilizatori, CRUD pentru administrator. */
@Service
@RequiredArgsConstructor
public class BookService {

    private final BookRepository books;
    private final CategoryRepository categories;
    private final PublisherRepository publishers;
    private final AuthorRepository authors;
    private final LoanRepository loans;
    private final FileService fileService;

    @Transactional(readOnly = true)
    public PageResponse<BookDto> search(String q, Long categoryId, int page, int size) {
        return search(q, categoryId, false, false, null, null, "title", page, size);
    }

    /**
     * Cautare cu filtre (UC36). sort: title (implicit), title_desc, newest, oldest, available.
     * Daca anul „de la” depaseste anul „pana la”, intervalul se inverseaza.
     */
    @Transactional(readOnly = true)
    public PageResponse<BookDto> search(String q, Long categoryId, boolean onlyAvailable, boolean onlyPdf,
                                        Integer yearFrom, Integer yearTo, String sort, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        Sort order = switch (sort == null ? "title" : sort) {
            case "title_desc" -> Sort.by(Sort.Direction.DESC, "title");
            case "newest" -> Sort.by(Sort.Direction.DESC, "publicationYear").and(Sort.by("title"));
            case "oldest" -> Sort.by(Sort.Direction.ASC, "publicationYear").and(Sort.by("title"));
            case "available" -> Sort.by(Sort.Direction.DESC, "availableCopies").and(Sort.by("title"));
            default -> Sort.by("title");
        };
        Integer from = yearFrom, to = yearTo;
        if (from != null && to != null && from > to) {
            from = yearTo;
            to = yearFrom;
        }
        var pageable = PageRequest.of(Math.max(page, 0), safeSize, order);
        String text = q == null ? "" : q.trim();
        return PageResponse.of(books.search(text, categoryId, onlyAvailable, onlyPdf, from, to, pageable)
                .map(b -> BookDto.from(b, false)));
    }

    @Transactional(readOnly = true)
    public BookDto get(Long id) {
        return BookDto.from(find(id), true);
    }

    /** Id-ul fisierului PDF al cartii (pentru descarcare). */
    @Transactional(readOnly = true)
    public UUID pdfFileId(Long bookId) {
        StoredFile pdf = find(bookId).getPdfFile();
        if (pdf == null) {
            throw ApiException.notFound("Cartea nu are PDF.");
        }
        return pdf.getId();
    }

    @Transactional
    public BookDto create(BookRequest req) {
        Book b = new Book();
        apply(b, req);
        b.setTotalCopies(0); // stocul se adauga pe biblioteci (ecranul de stoc)
        b.setAvailableCopies(0);
        return BookDto.from(books.save(b), true);
    }

    @Transactional
    public BookDto update(Long id, BookRequest req) {
        Book b = books.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
        apply(b, req);
        return BookDto.from(b, true);
    }

    @Transactional
    public void delete(Long id) {
        Book b = find(id);
        if (loans.existsByBookId(id)) {
            throw ApiException.conflict("Cartea are istoric de împrumuturi și nu poate fi ștearsă.");
        }
        StoredFile pdf = b.getPdfFile();
        StoredFile cover = b.getCoverImage();
        StoredFile thumb = b.getThumbnail();
        books.delete(b);
        books.flush();
        fileService.delete(pdf);
        fileService.delete(cover);
        fileService.delete(thumb);
    }

    @Transactional
    public BookDto setPdf(Long id, MultipartFile file) {
        Book b = find(id);
        StoredFile old = b.getPdfFile();
        b.setPdfFile(fileService.storeDocument(file, FileKind.BOOK_PDF));
        books.saveAndFlush(b);
        fileService.delete(old);
        return BookDto.from(b, true);
    }

    @Transactional
    public BookDto setCover(Long id, MultipartFile file) {
        Book b = find(id);
        StoredFile oldCover = b.getCoverImage();
        StoredFile oldThumb = b.getThumbnail();
        StoredFile[] created = fileService.storeCoverAndThumbnail(file);
        b.setCoverImage(created[0]);
        b.setThumbnail(created[1]);
        books.saveAndFlush(b);
        fileService.delete(oldCover);
        fileService.delete(oldThumb);
        return BookDto.from(b, true);
    }

    @Transactional
    public BookDto removePdf(Long id) {
        Book b = find(id);
        StoredFile old = b.getPdfFile();
        b.setPdfFile(null);
        books.saveAndFlush(b);
        fileService.delete(old);
        return BookDto.from(b, true);
    }

    @Transactional
    public BookDto removeCover(Long id) {
        Book b = find(id);
        StoredFile oldCover = b.getCoverImage();
        StoredFile oldThumb = b.getThumbnail();
        b.setCoverImage(null);
        b.setThumbnail(null);
        books.saveAndFlush(b);
        fileService.delete(oldCover);
        fileService.delete(oldThumb);
        return BookDto.from(b, true);
    }

    // ---------------- interne ----------------

    private void apply(Book b, BookRequest req) {
        String isbn = blankToNull(req.isbn());
        if (isbn != null && !isbn.equals(b.getIsbn()) && books.existsByIsbn(isbn)) {
            throw ApiException.conflict("Există deja o carte cu acest ISBN.");
        }
        Category category = categories.findById(req.categoryId())
                .orElseThrow(() -> ApiException.badRequest("Categoria nu există."));

        b.setTitle(req.title().trim());
        b.setIsbn(isbn);
        b.setCategory(category);
        b.setCollectionName(blankToNull(req.collectionName()));
        b.setEdition(blankToNull(req.edition()));
        b.setTranslator(blankToNull(req.translator()));
        b.setPages(req.pages());
        b.setFormat(blankToNull(req.format()));
        b.setCoverType(req.coverType() == null ? CoverType.PAPERBACK : req.coverType());
        b.setPublicationYear(req.publicationYear());
        b.setDescription(blankToNull(req.description()));

        String publisherName = blankToNull(req.publisherName());
        b.setPublisher(publisherName == null ? null : publishers.findByName(publisherName).orElseGet(() -> {
            Publisher p = new Publisher();
            p.setName(publisherName);
            return publishers.save(p);
        }));

        Set<Author> list = new LinkedHashSet<>();
        for (String raw : req.authorNames()) {
            String name = raw.trim();
            list.add(authors.findByName(name).orElseGet(() -> {
                Author a = new Author();
                a.setName(name);
                return authors.save(a);
            }));
        }
        b.setAuthors(list);
    }

    private Book find(Long id) {
        return books.findById(id).orElseThrow(() -> ApiException.notFound("Cartea nu există."));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
