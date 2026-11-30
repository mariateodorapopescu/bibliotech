package ro.bibliotech.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import ro.bibliotech.entity.CoverType;

import java.util.List;

/** Datele unei carti, trimise de administrator la adaugare / editare. */
public record BookRequest(
        @NotBlank(message = "Titlul este obligatoriu") @Size(max = 200) String title,
        @Size(max = 17, message = "ISBN-ul are cel mult 17 caractere") String isbn,
        @NotEmpty(message = "Cartea trebuie să aibă cel puțin un autor") List<@NotBlank @Size(max = 150) String> authorNames,
        @Size(max = 150) String publisherName,
        @NotNull(message = "Categoria este obligatorie") Long categoryId,
        @Size(max = 150) String collectionName,
        @Size(max = 30) String edition,
        @Size(max = 150) String translator,
        @Positive(message = "Numărul de pagini trebuie să fie pozitiv") @Max(65535) Integer pages,
        @Size(max = 30) String format,
        CoverType coverType,
        @Min(value = 1400, message = "Anul trebuie să fie între 1400 și 2100") @Max(2100) Integer publicationYear,
        String description) {
}
