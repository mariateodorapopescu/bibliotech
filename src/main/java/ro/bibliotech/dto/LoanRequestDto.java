package ro.bibliotech.dto;

import ro.bibliotech.entity.LoanRequest;

import java.time.LocalDateTime;

/** O cerere de imprumut, asa cum o vad membrul si administratorul. */
public record LoanRequestDto(Long id, Long userId, String username, Long bookId, String bookTitle,
                             String status, String adminNote, LocalDateTime createdAt, LocalDateTime decidedAt,
                             Long libraryId, String libraryName, LocalDateTime pickupAt) {

    public static LoanRequestDto from(LoanRequest r) {
        return new LoanRequestDto(r.getId(), r.getUser().getId(), r.getUser().getUsername(),
                r.getBook().getId(), r.getBook().getTitle(), r.getStatus().name(),
                r.getAdminNote(), r.getCreatedAt(), r.getDecidedAt(),
                r.getLibrary() == null ? null : r.getLibrary().getId(),
                r.getLibrary() == null ? null : r.getLibrary().getName(), r.getPickupAt());
    }
}
