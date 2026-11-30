package ro.bibliotech.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import ro.bibliotech.entity.Role;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;

import java.util.Collection;
import java.util.List;

/** Utilizatorul autentificat, tinut in sesiune. Doar conturile ACTIVE pot face login. */
public class AppUserDetails implements UserDetails, java.io.Serializable {

    // sesiunea (Redis) serializeaza utilizatorul: toate campurile sunt tipuri simple, serializabile
    private static final long serialVersionUID = 1L;

    private final Long id;
    private final String username;
    private final String password;
    private final Role role;
    private final Long libraryId;
    private final boolean enabled;

    public AppUserDetails(User u) {
        this.id = u.getId();
        this.username = u.getUsername();
        this.password = u.getPassword();
        this.role = u.getRole();
        this.libraryId = u.getLibraryId();
        this.enabled = u.getStatus() == UserStatus.ACTIVE;
    }

    public Long getId() {
        return id;
    }

    /** Biblioteca bibliotecarului; NULL pentru administrator si membri. */
    public Long getLibraryId() {
        return libraryId;
    }

    /** Bibliotecarul vede doar biblioteca lui; administratorul le vede pe toate (null = fara filtru). */
    public Long scope() {
        return role == Role.LIBRARIAN ? libraryId : null;
    }

    public Role getRole() {
        return role;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
