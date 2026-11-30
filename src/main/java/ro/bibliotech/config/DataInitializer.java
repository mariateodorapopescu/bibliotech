package ro.bibliotech.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import ro.bibliotech.entity.Role;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.UserRepository;

/** La prima pornire creeaza contul de administrator (parola se salveaza hash-uita). */
@Component
@Order(2)
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository users;
    private final LibraryRepository libraries;
    private final PasswordEncoder encoder;
    private final String username;
    private final String password;
    private final String email;
    private final boolean demo;

    public DataInitializer(UserRepository users, LibraryRepository libraries, PasswordEncoder encoder,
                           @Value("${bibliotech.admin.username}") String username,
                           @Value("${bibliotech.admin.password}") String password,
                           @Value("${bibliotech.admin.email}") String email,
                           @Value("${bibliotech.demo-data:false}") boolean demo) {
        this.demo = demo;
        this.users = users;
        this.libraries = libraries;
        this.encoder = encoder;
        this.username = username;
        this.password = password;
        this.email = email;
    }

    @Override
    public void run(String... args) {
        createAdmin();
        // conturile de test au parola cunoscuta (Test1234!): se creeaza DOAR cu bibliotech.demo-data=true, niciodata in productie
        if (demo) {
            createTestLibrarian();
            createTestUsers();
        }
    }

    /** Bibliotecar de test pentru prima biblioteca (parola: Test1234!), doar pentru dezvoltare. */
    private void createTestLibrarian() {
        if (users.existsByUsername("bibliotecar") || users.existsByEmail("bibliotecar@bibliotech.ro")) {
            return;
        }
        libraries.findAllByOrderByCityAscNameAsc().stream().findFirst().ifPresent(lib -> {
            User u = new User();
            u.setUsername("bibliotecar");
            u.setPassword(encoder.encode("Test1234!"));
            u.setFirstName("Bibliotecar");
            u.setLastName("Test");
            u.setEmail("bibliotecar@bibliotech.ro");
            u.setPhone("0711111111");
            u.setRole(Role.LIBRARIAN);
            u.setStatus(UserStatus.ACTIVE);
            u.setEmailVerified(true);
            u.setLibrary(lib);
            users.save(u);
            log.info("Bibliotecar de test creat: bibliotecar ({})", lib.getName());
        });
    }

    /** Conturi de test, doar pentru dezvoltare. Parola lor: Test1234! */
    private void createTestUsers() {
        createTestUser("ana", "Ana", "Ionescu", "ana@test.ro", UserStatus.ACTIVE);
        createTestUser("mihai", "Mihai", "Popa", "mihai@test.ro", UserStatus.ACTIVE);
        // email confirmat, dar asteapta activarea de catre admin
        createTestUser("elena", "Elena", "Dumitrescu", "elena@test.ro", UserStatus.INACTIVE);
    }

    private void createTestUser(String name, String first, String last, String mail, UserStatus status) {
        if (users.existsByUsername(name) || users.existsByEmail(mail)) {
            return;
        }
        User u = new User();
        u.setUsername(name);
        u.setPassword(encoder.encode("Test1234!"));
        u.setFirstName(first);
        u.setLastName(last);
        u.setEmail(mail);
        u.setPhone("0712345678");
        u.setRole(Role.USER);
        u.setStatus(status);
        u.setEmailVerified(true);
        users.save(u);
        log.info("Cont de test creat: {} ({})", name, status);
    }

    private void createAdmin() {
        if (users.existsByUsername(username)) {
            return;
        }
        String rawPassword = password;
        if (rawPassword == null || rawPassword.isBlank()) {
            // fara parola configurata: se genereaza una aleatoare, afisata o singura data in jurnal
            byte[] bytes = new byte[12];
            new java.security.SecureRandom().nextBytes(bytes);
            rawPassword = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            log.warn("bibliotech.admin.password nu e setata. Parola generata pentru '{}': {} (schimb-o din profil)", username, rawPassword);
        }
        User admin = new User();
        admin.setUsername(username);
        admin.setPassword(encoder.encode(rawPassword));
        admin.setFirstName("Administrator");
        admin.setLastName("BiblioTech");
        admin.setEmail(email);
        admin.setPhone("0000000000");
        admin.setRole(Role.ADMIN);
        admin.setStatus(UserStatus.ACTIVE);
        admin.setEmailVerified(true);
        users.save(admin);
        log.info("Cont administrator creat: {}", username);
    }
}
