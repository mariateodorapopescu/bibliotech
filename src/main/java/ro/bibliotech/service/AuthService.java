package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.RegisterForm;
import ro.bibliotech.dto.UserDto;
import ro.bibliotech.entity.FileKind;
import ro.bibliotech.entity.StoredFile;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.UserRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;

/** Inregistrare, confirmarea emailului cu cod si mesajele de eroare la login. */
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final int CODE_MINUTES = 15;
    private static final int MAX_CODE_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final FileService fileService;
    private final MailService mail;
    private final LibraryService libraryService;

    @Transactional
    public void register(RegisterForm form) {
        String username = form.getUsername().trim();
        String email = form.getEmail().trim().toLowerCase();
        if (users.existsByUsername(username)) {
            throw ApiException.conflict("Username-ul este deja folosit.");
        }
        if (users.existsByEmail(email)) {
            // Nu dezvaluim ca emailul exista (altfel oricine ar putea verifica cine are cont): raspundem la fel ca la succes
            // si anuntam proprietarul adresei prin email. Nu se creeaza nimic.
            mail.send(email, "BiblioTech: ai deja un cont",
                    "Cineva a încercat să creeze un cont BiblioTech cu această adresă de email. Ai deja un cont: autentifică-te "
                            + "sau folosește „Ai uitat parola?”. Dacă nu ai fost tu, ignoră acest mesaj.");
            return;
        }
        StoredFile idDoc = fileService.storeDocument(form.getIdDocument(), FileKind.ID_DOCUMENT);

        User u = new User();
        u.setUsername(username);
        u.setPassword(encoder.encode(form.getPassword()));
        u.setFirstName(form.getFirstName().trim());
        u.setLastName(form.getLastName().trim());
        u.setEmail(email);
        u.setPhone(form.getPhone().trim());
        u.setStructuredAddress(form.getStreet().trim(), form.getStreetNumber().trim(), form.getCity().trim(),
                form.getCounty().trim());
        if (form.getLatitude() != null && form.getLongitude() != null) {
            u.setLatitude(form.getLatitude());
            u.setLongitude(form.getLongitude());
            u.setHomeLibrary(libraryService.nearest(form.getLatitude(), form.getLongitude()));
        }
        u.setIdDocument(idDoc);
        String code = newCode(u);
        users.save(u);
        mail.sendVerificationCode(u.getEmail(), u.getFirstName(), code);
    }

    // noRollbackFor: incercarea gresita trebuie sa ramana numarata chiar daca metoda arunca eroare
    @Transactional(noRollbackFor = ApiException.class)
    public void verifyEmail(String username, String code) {
        User u = users.findByLogin(username).orElseThrow(() -> ApiException.badRequest("Cod invalid."));
        if (u.isEmailVerified()) {
            throw ApiException.conflict("Emailul este deja confirmat.");
        }
        if (!codeMatches(u, code)) {
            throw ApiException.badRequest("Cod invalid sau prea multe încercări. Cere un cod nou.");
        }
        if (u.getVerificationExpiresAt() == null || u.getVerificationExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("Codul a expirat. Cere unul nou.");
        }
        u.setEmailVerified(true);
        u.setVerificationCode(null);
        u.setVerificationExpiresAt(null);
        u.setVerificationAttempts(0);
    }

    /** Raspunde la fel indiferent daca utilizatorul exista, ca sa nu se poata afla ce conturi exista. */
    @Transactional
    public void resendCode(String username) {
        users.findByLogin(username).ifPresent(u -> {
            if (!u.isEmailVerified() && u.getStatus() == UserStatus.INACTIVE) {
                String code = newCode(u);
                mail.sendVerificationCode(u.getEmail(), u.getFirstName(), code);
            }
        });
    }

    /**
     * Parola uitata, pasul 1: trimite un cod pe email. Raspunde la fel indiferent daca emailul exista.
     * Refoloseste campurile de cod ale utilizatorului (la un cont cu emailul confirmat nu mai servesc la confirmare).
     */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmail(email.trim().toLowerCase()).ifPresent(u -> {
            if (u.isEmailVerified() && u.getStatus() != UserStatus.DELETED) {
                String code = newCode(u);
                mail.sendResetCode(u.getEmail(), u.getFirstName(), code);
            }
        });
    }

    /** Parola uitata, pasul 2: codul primit pe email + parola noua. Codul se poate folosi o singura data. */
    @Transactional(noRollbackFor = ApiException.class)
    public void resetPassword(String email, String code, String newPassword) {
        User u = users.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> ApiException.badRequest("Cod invalid sau expirat."));
        if (!u.isEmailVerified() || u.getStatus() == UserStatus.DELETED
                || !codeMatches(u, code)
                || u.getVerificationExpiresAt() == null || u.getVerificationExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("Cod invalid sau expirat.");
        }
        u.setPassword(encoder.encode(newPassword));
        u.setVerificationCode(null);
        u.setVerificationExpiresAt(null);
        u.setVerificationAttempts(0);
    }

    /** Dupa un login refuzat pentru cont inactiv: explica de ce, dar doar daca parola e corecta. */
    @Transactional(readOnly = true)
    public ApiException explainDisabled(String username, String rawPassword) {
        User u = users.findByLogin(username).orElse(null);
        if (u == null || !encoder.matches(rawPassword, u.getPassword())) {
            return ApiException.unauthorized("Utilizator sau parolă greșite.");
        }
        if (u.getStatus() == UserStatus.INACTIVE && !u.isEmailVerified()) {
            return ApiException.forbidden("EMAIL_NOT_VERIFIED");
        }
        if (u.getStatus() == UserStatus.INACTIVE) {
            return ApiException.forbidden("Contul așteaptă validarea de către un administrator.");
        }
        return ApiException.unauthorized("Utilizator sau parolă greșite.");
    }

    @Transactional(readOnly = true)
    public UserDto currentUser(Long id) {
        return UserDto.from(users.findById(id).orElseThrow(() -> ApiException.unauthorized("Sesiune invalidă.")));
    }

    private String newCode(User u) {
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        u.setVerificationCode(code);
        u.setVerificationExpiresAt(LocalDateTime.now().plusMinutes(CODE_MINUTES));
        u.setVerificationAttempts(0);
        return code;
    }

    /**
     * Compara codul in timp constant (fara scurgeri de timp) si numara incercarile gresite.
     * Dupa MAX_CODE_ATTEMPTS greseli codul se sterge: un cod de 6 cifre nu se mai poate ghici prin incercari.
     */
    private boolean codeMatches(User u, String code) {
        if (u.getVerificationCode() == null || u.getVerificationAttempts() >= MAX_CODE_ATTEMPTS) {
            return false;
        }
        boolean ok = MessageDigest.isEqual(u.getVerificationCode().getBytes(StandardCharsets.UTF_8),
                code.trim().getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            u.setVerificationAttempts(u.getVerificationAttempts() + 1);
            if (u.getVerificationAttempts() >= MAX_CODE_ATTEMPTS) {
                u.setVerificationCode(null);
                u.setVerificationExpiresAt(null);
            }
        }
        return ok;
    }
}
