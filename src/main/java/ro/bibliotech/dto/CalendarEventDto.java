package ro.bibliotech.dto;

import java.time.LocalDate;

/** Un eveniment din calendarul de lectura. type = LOAN (imprumutata), DUE (termen), RETURN (returnata), READ (ai citit in PDF), APPOINTMENT (programare de returnare). */
public record CalendarEventDto(LocalDate date, String type, Long bookId, String bookTitle, Integer pages) {
}
