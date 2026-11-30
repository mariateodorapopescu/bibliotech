package ro.bibliotech.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.AdminUserDto;
import ro.bibliotech.dto.BookStockDto;
import ro.bibliotech.dto.LibrarianCreate;
import ro.bibliotech.dto.LibraryDto;
import ro.bibliotech.dto.LibraryRequest;
import ro.bibliotech.dto.StockRequest;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.LibraryService;
import ro.bibliotech.service.UserService;

import java.util.List;

/**
 * Bibliotecile, bibliotecarii si stocul. Bibliotecile si bibliotecarii: doar ADMIN (SecurityConfig).
 * Stocul: ADMIN pentru orice biblioteca, LIBRARIAN doar pentru a lui.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class LibraryAdminController {

    private final LibraryService libraryService;
    private final UserService userService;

    // ---------- biblioteci (ADMIN) ----------

    @PostMapping("/libraries")
    @ResponseStatus(HttpStatus.CREATED)
    public LibraryDto create(@Valid @RequestBody LibraryRequest req) {
        return libraryService.create(req);
    }

    @PutMapping("/libraries/{id}")
    public LibraryDto update(@PathVariable Long id, @Valid @RequestBody LibraryRequest req) {
        return libraryService.update(id, req);
    }

    @DeleteMapping("/libraries/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        libraryService.delete(id);
    }

    // ---------- bibliotecari (ADMIN) ----------

    @GetMapping("/librarians")
    public List<AdminUserDto> librarians() {
        return userService.librarians();
    }

    @PostMapping("/librarians")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminUserDto createLibrarian(@Valid @RequestBody LibrarianCreate req) {
        return userService.createLibrarian(req);
    }

    // ---------- stoc (ADMIN sau bibliotecarul bibliotecii) ----------

    @GetMapping("/stock/{libraryId}")
    public List<BookStockDto> stock(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long libraryId) {
        return libraryService.stockOfLibrary(libraryId, me.scope());
    }

    @PutMapping("/stock/{libraryId}/{bookId}")
    public BookStockDto setStock(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long libraryId,
                                 @PathVariable Long bookId, @Valid @RequestBody StockRequest req) {
        return libraryService.setStock(libraryId, bookId, req.totalCopies(), me.scope());
    }
}
