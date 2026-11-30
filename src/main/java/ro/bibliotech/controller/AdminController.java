package ro.bibliotech.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.dto.*;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.BookService;
import ro.bibliotech.service.CategoryService;
import ro.bibliotech.service.LoanRequestService;
import ro.bibliotech.service.LoanService;
import ro.bibliotech.service.UserService;

import java.util.List;

/**
 * Operatiile personalului. Accesul pe /api/admin/** este pentru ADMIN si LIBRARIAN; categoriile, cartile, bibliotecile
 * si bibliotecarii sunt doar pentru ADMIN (vezi SecurityConfig). Bibliotecarul lucreaza doar cu biblioteca lui (scope).
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserService userService;
    private final CategoryService categoryService;
    private final BookService bookService;
    private final LoanService loanService;
    private final LoanRequestService loanRequestService;

    // ---------- utilizatori ----------

    /** Implicit conturile in asteptare (INACTIVE), cele mai vechi primele; paginat, cu cautare. */
    @GetMapping("/users")
    public PageResponse<AdminUserDto> users(@AuthenticationPrincipal AppUserDetails me,
                                            @RequestParam(defaultValue = "INACTIVE") UserStatus status,
                                            @RequestParam(defaultValue = "") String q,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "25") int size) {
        return userService.listByStatus(status, me.getRole(), q, page, size);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminUserDto createUser(@Valid @RequestBody AdminUserCreate req) {
        return userService.create(req);
    }

    @PutMapping("/users/{id}")
    public AdminUserDto updateUser(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                                   @Valid @RequestBody AdminUserUpdate req) {
        return userService.adminUpdate(id, req, me.getRole());
    }

    @DeleteMapping("/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteUser(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        userService.adminDelete(id, me.getId(), me.getRole());
    }

    /** Parola uitata si fara acces la email: administratorul genereaza una temporara si o comunica la ghiseu. */
    @PostMapping("/users/{id}/reset-password")
    public java.util.Map<String, String> resetPassword(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return java.util.Map.of("temporaryPassword", userService.resetPassword(id, me.getRole()));
    }

    @PostMapping("/users/{id}/activate")
    public AdminUserDto activate(@PathVariable Long id) {
        return userService.activate(id);
    }

    // ---------- categorii ----------

    @GetMapping("/categories")
    public List<CategoryDto> categories() {
        return categoryService.list();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryDto createCategory(@Valid @RequestBody CategoryRequest req) {
        return categoryService.create(req);
    }

    @PutMapping("/categories/{id}")
    public CategoryDto updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest req) {
        return categoryService.update(id, req);
    }

    @PutMapping(value = "/categories/{id}/banner", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CategoryDto uploadCategoryBanner(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return categoryService.setBanner(id, file);
    }

    @DeleteMapping("/categories/{id}/banner")
    public CategoryDto deleteCategoryBanner(@PathVariable Long id) {
        return categoryService.removeBanner(id);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        categoryService.delete(id);
    }

    // ---------- carti ----------

    @GetMapping("/books")
    public PageResponse<BookDto> books(@RequestParam(defaultValue = "") String query,
                                       @RequestParam(required = false) Long categoryId,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return bookService.search(query, categoryId, page, size);
    }

    @PostMapping("/books")
    @ResponseStatus(HttpStatus.CREATED)
    public BookDto createBook(@Valid @RequestBody BookRequest req) {
        return bookService.create(req);
    }

    @PutMapping("/books/{id}")
    public BookDto updateBook(@PathVariable Long id, @Valid @RequestBody BookRequest req) {
        return bookService.update(id, req);
    }

    @DeleteMapping("/books/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBook(@PathVariable Long id) {
        bookService.delete(id);
    }

    @PutMapping(value = "/books/{id}/pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public BookDto uploadPdf(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return bookService.setPdf(id, file);
    }

    /** Coperta: din aceeasi poza se genereaza si miniatura pentru lista. */
    @PutMapping(value = "/books/{id}/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public BookDto uploadCover(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return bookService.setCover(id, file);
    }

    @DeleteMapping("/books/{id}/pdf")
    public BookDto deletePdf(@PathVariable Long id) {
        return bookService.removePdf(id);
    }

    @DeleteMapping("/books/{id}/cover")
    public BookDto deleteCover(@PathVariable Long id) {
        return bookService.removeCover(id);
    }

    // ---------- imprumuturi ----------

    /** status = ALL (implicit), ACTIVE, OVERDUE sau RETURNED. */
    @GetMapping("/loans")
    public PageResponse<LoanDto> loans(@AuthenticationPrincipal AppUserDetails me,
                                       @RequestParam(defaultValue = "ALL") String status,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return loanService.list(status, page, size, me.scope());
    }

    @PostMapping("/loans")
    @ResponseStatus(HttpStatus.CREATED)
    public LoanDto allocate(@AuthenticationPrincipal AppUserDetails me, @Valid @RequestBody LoanRequest req) {
        return loanRequestService.allocateFromRequest(req.requestId(), req.loanDate(), req.dueDate(), me.scope());
    }

    @GetMapping("/loans/{id}")
    public LoanDto loan(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return loanService.get(id, me.scope());
    }

    @PostMapping("/loans/{id}/pay")
    public LoanDto payPenalty(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                              @Valid @RequestBody PayRequest req) {
        return loanService.payPenalty(id, req.method(), me.scope());
    }

    @PostMapping("/loans/{id}/return")
    public LoanDto giveBack(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                            @RequestBody(required = false) ReturnRequest req) {
        return loanService.giveBack(id, req == null ? null : req.returnDate(), me.scope());
    }
}
