package ro.bibliotech.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.AppointmentDto;
import ro.bibliotech.dto.AppointmentRequest;
import ro.bibliotech.dto.RejectRequest;
import ro.bibliotech.dto.SlotDto;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.AppointmentService;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Programari pentru returnarea cartilor. Caile /api/admin/** sunt pentru personal (ADMIN sau LIBRARIAN). */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService service;

    @GetMapping("/loans/{loanId}/slots")
    public List<SlotDto> slots(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long loanId,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.slots(me.getId(), loanId, date);
    }

    @PostMapping("/loans/{loanId}/appointment")
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentDto create(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long loanId,
                                 @Valid @RequestBody AppointmentRequest req) {
        return service.create(me.getId(), loanId, req.scheduledAt());
    }

    @GetMapping("/me/appointments")
    public List<AppointmentDto> mine(@AuthenticationPrincipal AppUserDetails me) {
        return service.mine(me.getId());
    }

    @DeleteMapping("/appointments/{id}")
    public Map<String, String> cancel(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        service.cancel(me.getId(), id);
        return Map.of("message", "Programarea a fost anulată.");
    }

    /** Intervalele de ridicare la o biblioteca (pentru cererea de imprumut). */
    @GetMapping("/libraries/{libraryId}/pickup-slots")
    public List<SlotDto> pickupSlots(@PathVariable Long libraryId,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.pickupSlots(libraryId, date);
    }

    @PostMapping("/admin/appointments/{id}/confirm")
    public AppointmentDto confirm(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id) {
        return service.confirm(id, me.scope());
    }

    @PostMapping("/admin/appointments/{id}/reject")
    public AppointmentDto reject(@AuthenticationPrincipal AppUserDetails me, @PathVariable Long id,
                                 @Valid @RequestBody RejectRequest req) {
        return service.reject(id, req.note(), me.scope());
    }

    @GetMapping("/admin/appointments/pending-count")
    public Map<String, Long> pendingCount(@AuthenticationPrincipal AppUserDetails me) {
        return Map.of("count", service.pendingCount(me.scope()));
    }

    @GetMapping("/admin/appointments")
    public List<AppointmentDto> staffList(@AuthenticationPrincipal AppUserDetails me) {
        return service.upcoming(me.scope());
    }
}
