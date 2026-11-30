package ro.bibliotech.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.LoanRequestCreate;
import ro.bibliotech.dto.LoanRequestDto;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.dto.RejectRequest;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.LoanRequestService;

import java.util.List;
import java.util.Map;

/** Cererile de imprumut. Caile /api/admin/** sunt limitate la ADMIN in SecurityConfig. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class LoanRequestController {

    private final LoanRequestService service;

    // ---------- membru ----------

    @PostMapping("/loan-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public LoanRequestDto create(@AuthenticationPrincipal AppUserDetails me, @Valid @RequestBody LoanRequestCreate req) {
        return service.create(me.getId(), req.bookId(), req.libraryId(), req.pickupAt());
    }

    @GetMapping("/my-loan-requests")
    public List<LoanRequestDto> mine(@AuthenticationPrincipal AppUserDetails me) {
        return service.mine(me.getId());
    }

    // ---------- administrator ----------

    /** status = PENDING (implicit), APPROVED, REJECTED sau ALL. */
    @GetMapping("/admin/loan-requests")
    public PageResponse<LoanRequestDto> list(@AuthenticationPrincipal AppUserDetails me,
                                             @RequestParam(defaultValue = "PENDING") String status,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.list(status, page, size, me.scope());
    }

    @GetMapping("/admin/loan-requests/pending-count")
    public Map<String, Long> pendingCount(@AuthenticationPrincipal AppUserDetails me) {
        return Map.of("count", service.pendingCount(me.scope()));
    }

    @PostMapping("/admin/loan-requests/{id}/approve")
    public LoanRequestDto approve(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return service.approve(id, me.scope());
    }

    @PostMapping("/admin/loan-requests/{id}/reject")
    public LoanRequestDto reject(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                                 @Valid @RequestBody(required = false) RejectRequest req) {
        return service.reject(id, req == null ? null : req.note(), me.scope());
    }
}
