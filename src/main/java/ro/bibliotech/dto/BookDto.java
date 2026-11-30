package ro.bibliotech.dto;

import ro.bibliotech.entity.Author;
import ro.bibliotech.entity.Book;

import java.util.List;
import java.util.UUID;

/** Cartea trimisa catre Angular. In liste, description este null (se trimite doar la detalii). */
public record BookDto(Long id, String title, String isbn, List<String> authors, String publisher,
                      Long categoryId, String categoryName, String collectionName, String edition,
                      String translator, Integer pages, String format, String coverType, Integer publicationYear,
                      String description, int totalCopies, int availableCopies, boolean hasPdf,
                      UUID coverImageId, UUID thumbnailId) {

    public static BookDto from(Book b, boolean detail) {
        return new BookDto(b.getId(), b.getTitle(), b.getIsbn(),
                b.getAuthors().stream().map(Author::getName).sorted().toList(),
                b.getPublisher() == null ? null : b.getPublisher().getName(),
                b.getCategory().getId(), b.getCategory().getName(),
                b.getCollectionName(), b.getEdition(), b.getTranslator(), b.getPages(), b.getFormat(),
                b.getCoverType().name(), b.getPublicationYear(),
                detail ? b.getDescription() : null,
                b.getTotalCopies(), b.getAvailableCopies(), b.getPdfFile() != null,
                b.getCoverImage() == null ? null : b.getCoverImage().getId(),
                b.getThumbnail() == null ? null : b.getThumbnail().getId());
    }
}
