package ro.bibliotech.dto;

import java.time.LocalDate;

/** Corpul returnarii: data returnarii este optionala (implicit azi). */
public record ReturnRequest(LocalDate returnDate) {
}
