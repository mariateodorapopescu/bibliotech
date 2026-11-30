package ro.bibliotech.dto;

import ro.bibliotech.entity.LibraryBook;

/**
 * Stocul unei carti intr-o biblioteca. Folosit in doua feluri: pe pagina cartii (lista bibliotecilor care o au)
 * si in ecranul de stoc al unei biblioteci (lista cartilor ei).
 */
public record BookStockDto(Long libraryId, String libraryName, String city, String address,
                           java.math.BigDecimal latitude, java.math.BigDecimal longitude, String openingHours,
                           Long bookId, String bookTitle, int totalCopies, int availableCopies) {

    public static BookStockDto from(LibraryBook lb) {
        var l = lb.getLibrary();
        var b = lb.getBook();
        return new BookStockDto(l.getId(), l.getName(), l.getCity(), l.getAddress(), l.getLatitude(), l.getLongitude(),
                l.getOpeningHours(), b.getId(), b.getTitle(), lb.getTotalCopies(), lb.getAvailableCopies());
    }
}
