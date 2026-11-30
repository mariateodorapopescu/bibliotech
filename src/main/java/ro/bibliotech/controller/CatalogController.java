package ro.bibliotech.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.BookDto;
import ro.bibliotech.dto.CategoryDto;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.service.BookService;
import ro.bibliotech.service.CategoryService;
import ro.bibliotech.service.FileService;
import ro.bibliotech.service.LibraryService;
import ro.bibliotech.dto.BookStockDto;
import ro.bibliotech.dto.LibraryDto;

import java.util.List;

/** Catalogul, vazut de orice utilizator autentificat. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

    private final BookService bookService;
    private final CategoryService categoryService;
    private final FileService fileService;
    private final LibraryService libraryService;

    @GetMapping("/books")
    public PageResponse<BookDto> search(@RequestParam(defaultValue = "") String query,
                                        @RequestParam(required = false) Long categoryId,
                                        @RequestParam(defaultValue = "false") boolean available,
                                        @RequestParam(defaultValue = "false") boolean pdf,
                                        @RequestParam(required = false) Integer yearFrom,
                                        @RequestParam(required = false) Integer yearTo,
                                        @RequestParam(defaultValue = "title") String sort,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "12") int size) {
        return bookService.search(query, categoryId, available, pdf, yearFrom, yearTo, sort, page, size);
    }

    @GetMapping("/books/{id}")
    public BookDto get(@PathVariable Long id) {
        return bookService.get(id);
    }

    /** PDF-ul cartii. Raspunsul accepta cereri partiale (Range), deci se poate citi pe bucati. */
    @GetMapping("/books/{id}/pdf")
    public ResponseEntity<Resource> pdf(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean download) {
        return FileController.toResponse(fileService.load(bookService.pdfFileId(id)), false, download);
    }

    /** Bibliotecile din retea (pentru harta). */
    @GetMapping("/libraries")
    public List<LibraryDto> libraries() {
        return libraryService.list();
    }

    /** Bibliotecile care au cartea si cate exemplare disponibile are fiecare. */
    @GetMapping("/books/{id}/libraries")
    public List<BookStockDto> bookLibraries(@PathVariable Long id) {
        return libraryService.stockOfBook(id);
    }

    @GetMapping("/categories")
    public List<CategoryDto> categories() {
        return categoryService.list();
    }

    @GetMapping("/categories/{id}")
    public CategoryDto category(@PathVariable Long id) {
        return categoryService.get(id);
    }
}
