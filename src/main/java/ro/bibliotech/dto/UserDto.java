package ro.bibliotech.dto;

import ro.bibliotech.entity.Library;
import ro.bibliotech.entity.User;
import ro.bibliotech.service.LibraryService;

import java.util.UUID;

/**
 * Datele utilizatorului trimise catre Angular (fara parola). {@code libraryName} este biblioteca unui bibliotecar;
 * {@code homeLibraryName} si {@code homeLibraryKm} sunt biblioteca cea mai apropiata de adresa unui membru.
 */
public record UserDto(Long id, String username, String firstName, String lastName, String email, String phone,
                      String role, String status, UUID avatarId, UUID bannerId, Long libraryId, String accentColor,
                      String libraryName, String address, String street, String streetNumber, String city,
                      String county, Double latitude, Double longitude, Long homeLibraryId,
                      String homeLibraryName, Double homeLibraryKm) {

    public static UserDto from(User u) {
        Library home = u.getHomeLibrary();
        Double km = home != null && u.getLatitude() != null && u.getLongitude() != null
                ? Math.round(LibraryService.distanceKm(u.getLatitude().doubleValue(), u.getLongitude().doubleValue(),
                home.getLatitude().doubleValue(), home.getLongitude().doubleValue()) * 10) / 10.0
                : null;
        return new UserDto(u.getId(), u.getUsername(), u.getFirstName(), u.getLastName(), u.getEmail(), u.getPhone(),
                u.getRole().name(), u.getStatus().name(),
                u.getAvatar() == null ? null : u.getAvatar().getId(),
                u.getBanner() == null ? null : u.getBanner().getId(), u.getLibraryId(), u.getAccentColor(),
                u.getLibrary() == null ? null : u.getLibrary().getName(), u.getAddress(), u.getStreet(),
                u.getStreetNumber(), u.getCity(), u.getCounty(),
                u.getLatitude() == null ? null : u.getLatitude().doubleValue(),
                u.getLongitude() == null ? null : u.getLongitude().doubleValue(),
                home == null ? null : home.getId(), home == null ? null : home.getName(), km);
    }
}
