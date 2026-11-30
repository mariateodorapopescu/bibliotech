package ro.bibliotech.dto;

import ro.bibliotech.entity.Author;
import ro.bibliotech.entity.ReadingSheet;

import java.time.LocalDateTime;
import java.util.List;

/** O fisa de lectura, cu titlul, autorii si categoria cartii (pentru lista „fisele mele”). */
public record SheetDto(Long id, Long bookId, String bookTitle, List<String> authors, String categoryName,
                       String favouriteQuote, Integer quotePage, String notes,
                       LocalDateTime createdAt, LocalDateTime updatedAt) {
    public static SheetDto from(ReadingSheet s) {
        var b = s.getBook();
        return new SheetDto(s.getId(), b.getId(), b.getTitle(), b.getAuthors().stream().map(Author::getName).toList(),
                b.getCategory().getName(), s.getFavouriteQuote(), s.getQuotePage(), s.getNotes(),
                s.getCreatedAt(), s.getUpdatedAt());
    }
}
