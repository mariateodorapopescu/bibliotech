package ro.bibliotech.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Continutul unei fise de lectura. Cel putin citatul sau notitele trebuie completate (se verifica in serviciu). */
public record SheetRequest(@Size(max = 500) String favouriteQuote,
                           @Min(1) Integer quotePage,
                           @Size(max = 4000) String notes) {
}
