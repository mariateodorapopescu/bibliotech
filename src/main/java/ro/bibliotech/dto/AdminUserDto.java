package ro.bibliotech.dto;

import ro.bibliotech.entity.User;

import java.time.LocalDateTime;
import java.util.UUID;

/** Randul din lista de utilizatori a administratorului. */
public record AdminUserDto(Long id, String username, String firstName, String lastName, String email, String phone,
                           String role, String status, boolean emailVerified, UUID idDocumentId,
                           LocalDateTime createdAt, Long libraryId, String libraryName, String address,
                           String homeLibraryName) {

    public static AdminUserDto from(User u) {
        return new AdminUserDto(u.getId(), u.getUsername(), u.getFirstName(), u.getLastName(), u.getEmail(),
                u.getPhone(), u.getRole().name(), u.getStatus().name(), u.isEmailVerified(),
                u.getIdDocument() == null ? null : u.getIdDocument().getId(), u.getCreatedAt(),
                u.getLibraryId(), u.getLibrary() == null ? null : u.getLibrary().getName(), u.getAddress(),
                u.getHomeLibrary() == null ? null : u.getHomeLibrary().getName());
    }
}
