package ro.bibliotech.dto;

import ro.bibliotech.entity.ReturnAppointment;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** O programare de returnare; overdue = imprumutul trecuse deja de scadenta la ora programarii. */
public record AppointmentDto(Long id, Long loanId, Long bookId, String bookTitle, Long userId, String username,
                             Long libraryId, String libraryName, LocalDateTime scheduledAt, String status,
                             LocalDate dueDate, boolean loanOverdue, boolean missed, String note) {

    public static AppointmentDto from(ReturnAppointment a) {
        var loan = a.getLoan();
        boolean missed = a.getStatus() == ro.bibliotech.entity.AppointmentStatus.CONFIRMED
                && a.getScheduledAt().isBefore(LocalDateTime.now().minusHours(1));
        return new AppointmentDto(a.getId(), loan.getId(), loan.getBook().getId(), loan.getBook().getTitle(),
                a.getUser().getId(), a.getUser().getUsername(), a.getLibrary().getId(), a.getLibrary().getName(),
                a.getScheduledAt(), a.getStatus().name(), loan.getDueDate(),
                loan.getReturnDate() == null && loan.getDueDate().isBefore(a.getScheduledAt().toLocalDate()), missed, a.getNote());
    }
}
