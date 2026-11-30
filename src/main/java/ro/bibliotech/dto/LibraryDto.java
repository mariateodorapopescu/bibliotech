package ro.bibliotech.dto;

import ro.bibliotech.entity.Library;

import java.math.BigDecimal;

/** O biblioteca din retea, pentru harta si liste. */
public record LibraryDto(Long id, String name, String city, String address, BigDecimal latitude, BigDecimal longitude,
                         String phone, String openingHours) {

    public static LibraryDto from(Library l) {
        return new LibraryDto(l.getId(), l.getName(), l.getCity(), l.getAddress(), l.getLatitude(), l.getLongitude(),
                l.getPhone(), l.getOpeningHours());
    }
}
