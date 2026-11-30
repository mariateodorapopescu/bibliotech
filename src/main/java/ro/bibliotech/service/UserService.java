package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.dto.AdminUserCreate;
import ro.bibliotech.dto.AdminUserUpdate;
import ro.bibliotech.dto.AdminUserDto;
import ro.bibliotech.dto.PageResponse;
import ro.bibliotech.dto.LibrarianCreate;
import ro.bibliotech.dto.ProfileUpdateRequest;
import ro.bibliotech.dto.UserDto;
import ro.bibliotech.entity.FileKind;
import ro.bibliotech.entity.Role;
import ro.bibliotech.entity.StoredFile;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.LibraryRepository;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.repository.UserRepository;

import java.util.List;
import java.util.UUID;

/** Profilul utilizatorului (UC16, UC17) si gestionarea conturilor de catre administrator. */
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository users;
    private final LoanRepository loans;
    private final LibraryRepository libraries;
    private final PasswordEncoder encoder;
    private final FileService fileService;
    private final LibraryService libraryService;

    // ---------------- utilizatorul curent ----------------

    @Transactional(readOnly = true)
    public UserDto getProfile(Long id) {
        return UserDto.from(find(id));
    }

    @Transactional
    public UserDto updateProfile(Long id, ProfileUpdateRequest req) {
        User u = find(id);
        String email = req.email().trim().toLowerCase();
        if (!email.equalsIgnoreCase(u.getEmail()) && users.existsByEmail(email)) {
            throw ApiException.conflict("Există deja un cont cu acest email.");
        }
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setEmail(email);
        u.setPhone(req.phone().trim());
        applyAddress(u, req);
        return UserDto.from(u);
    }

    private static String clean(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    /**
     * Adresa pe campuri (strada, numar, localitate, judet). Cu coordonate => se realege biblioteca cea mai apropiata;
     * adresa schimbata fara coordonate => se sterg cele vechi; toate campurile goale => adresa se sterge.
     */
    private void applyAddress(User u, ProfileUpdateRequest req) {
        String street = clean(req.street());
        String number = clean(req.streetNumber());
        String city = clean(req.city());
        String county = clean(req.county());
        if (street == null && number == null && city == null && county == null) {
            u.clearAddress();
            return;
        }
        if (street == null || number == null || city == null || county == null) {
            throw ApiException.badRequest("Completează toate câmpurile adresei: strada, numărul, localitatea și județul.");
        }
        String before = u.getAddress();
        u.setStructuredAddress(street, number, city, county);
        if (req.latitude() != null && req.longitude() != null) {
            u.setLatitude(req.latitude());
            u.setLongitude(req.longitude());
            u.setHomeLibrary(libraryService.nearest(req.latitude(), req.longitude()));
        } else if (!java.util.Objects.equals(before, u.getAddress())) {
            u.setLatitude(null);
            u.setLongitude(null);
            u.setHomeLibrary(null);
        }
    }

    @Transactional
    public void changePassword(Long id, String currentPassword, String newPassword) {
        User u = find(id);
        if (!encoder.matches(currentPassword, u.getPassword())) {
            throw ApiException.badRequest("Parola curentă nu este corectă.");
        }
        u.setPassword(encoder.encode(newPassword));
    }

    /**
     * Stergerea contului = anonimizare: randul ramane (istoricul imprumuturilor se pastreaza),
     * dar datele personale si fisierele dispar. Nu se poate daca exista imprumuturi active.
     */
    @Transactional
    public void deleteAccount(Long id, String password) {
        User u = find(id);
        if (!encoder.matches(password, u.getPassword())) {
            throw ApiException.badRequest("Parola nu este corectă.");
        }
        if (loans.countByUserIdAndReturnDateIsNull(id) > 0) {
            throw ApiException.conflict("Ai împrumuturi active. Returnează cărțile înainte să îți ștergi contul.");
        }
        anonymize(u);
    }

    @Transactional
    public UserDto setAvatar(Long id, MultipartFile file) {
        User u = find(id);
        StoredFile old = u.getAvatar();
        u.setAvatar(fileService.storeImage(file, FileKind.AVATAR));
        users.saveAndFlush(u);
        fileService.delete(old);
        return UserDto.from(u);
    }

    @Transactional
    public UserDto setAccent(Long id, String color) {
        User u = find(id);
        u.setAccentColor(color == null || color.isBlank() ? null : color.toLowerCase());
        users.saveAndFlush(u);
        return UserDto.from(u);
    }

    @Transactional
    public UserDto setBanner(Long id, MultipartFile file) {
        User u = find(id);
        StoredFile old = u.getBanner();
        u.setBanner(fileService.storeImage(file, FileKind.BANNER));
        users.saveAndFlush(u);
        fileService.delete(old);
        return UserDto.from(u);
    }

    // ---------------- administrator ----------------

    /**
     * status = INACTIVE / ACTIVE / DELETED, paginat si cu cautare (q). Bibliotecarul vede doar membrii;
     * administratorul vede si bibliotecarii.
     */
    @Transactional(readOnly = true)
    public PageResponse<AdminUserDto> listByStatus(UserStatus status, Role actorRole, String q, int page, int size) {
        List<Role> roles = actorRole == Role.ADMIN ? List.of(Role.USER, Role.LIBRARIAN) : List.of(Role.USER);
        String term = q == null ? "" : q.trim().toLowerCase().replace("%", "").replace("_", "");
        var pageable = org.springframework.data.domain.PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return PageResponse.of(users.searchForAdmin(status, roles, "%" + term + "%", pageable).map(AdminUserDto::from));
    }

    /**
     * Cont creat de administrator, la sediul bibliotecii (identitatea se verifica pe loc): rolul USER,
     * status ACTIVE si emailul considerat confirmat. Parola o stabileste administratorul si poate fi schimbata din profil.
     */
    @Transactional
    public AdminUserDto create(AdminUserCreate req) {
        String username = req.username().trim();
        String email = req.email().trim().toLowerCase();
        if (users.existsByUsername(username)) {
            throw ApiException.conflict("Username-ul este deja folosit.");
        }
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("Există deja un cont cu acest email.");
        }
        User u = new User();
        u.setUsername(username);
        u.setPassword(encoder.encode(req.password()));
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setEmail(email);
        u.setPhone(req.phone().trim());
        u.setRole(Role.USER);
        u.setStatus(UserStatus.ACTIVE);
        u.setEmailVerified(true);
        return AdminUserDto.from(users.saveAndFlush(u));
    }

    /** Resetare de catre administrator: parola temporara aleatoare, aratata o singura data administratorului. */
    @Transactional
    public String resetPassword(Long id, Role actorRole) {
        User u = find(id);
        if (actorRole != Role.ADMIN && u.getRole() != Role.USER) {
            throw ApiException.forbidden("Poți reseta doar parola membrilor.");
        }
        if (u.getStatus() == UserStatus.DELETED) {
            throw ApiException.conflict("Contul a fost șters.");
        }
        String alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
        java.security.SecureRandom random = new java.security.SecureRandom();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 12; i++) {
            sb.append(alphabet.charAt(random.nextInt(alphabet.length())));
        }
        String temp = sb.toString();
        u.setPassword(encoder.encode(temp));
        u.setVerificationCode(null);
        u.setVerificationExpiresAt(null);
        return temp;
    }

    /** Cont de bibliotecar, legat de o biblioteca: activ imediat, cu emailul considerat confirmat. */
    @Transactional
    public AdminUserDto createLibrarian(LibrarianCreate req) {
        String username = req.username().trim();
        String email = req.email().trim().toLowerCase();
        if (users.existsByUsername(username)) {
            throw ApiException.conflict("Username-ul este deja folosit.");
        }
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("Există deja un cont cu acest email.");
        }
        User u = new User();
        u.setUsername(username);
        u.setPassword(encoder.encode(req.password()));
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setEmail(email);
        u.setPhone(req.phone().trim());
        u.setRole(Role.LIBRARIAN);
        u.setStatus(UserStatus.ACTIVE);
        u.setEmailVerified(true);
        u.setLibrary(libraries.findById(req.libraryId()).orElseThrow(() -> ApiException.notFound("Biblioteca nu există.")));
        return AdminUserDto.from(users.saveAndFlush(u));
    }

    @Transactional(readOnly = true)
    public List<AdminUserDto> librarians() {
        return users.findByRoleOrderByLastNameAscFirstNameAsc(Role.LIBRARIAN).stream().map(AdminUserDto::from).toList();
    }

    @Transactional
    public AdminUserDto activate(Long id) {
        User u = find(id);
        if (u.getStatus() == UserStatus.DELETED) {
            throw ApiException.conflict("Contul a fost șters.");
        }
        if (!u.isEmailVerified()) {
            throw ApiException.conflict("Utilizatorul nu și-a confirmat încă emailul.");
        }
        u.setStatus(UserStatus.ACTIVE);
        return AdminUserDto.from(u);
    }

    /** Date personale si status (ACTIVE/INACTIVE), editate de administrator. Bibliotecarul poate edita doar membri. */
    @Transactional
    public AdminUserDto adminUpdate(Long id, AdminUserUpdate req, Role actorRole) {
        User u = find(id);
        checkStaffScope(u, actorRole);
        String email = req.email().trim().toLowerCase();
        if (!email.equalsIgnoreCase(u.getEmail()) && users.existsByEmail(email)) {
            throw ApiException.conflict("Există deja un cont cu acest email.");
        }
        if (req.status() != UserStatus.ACTIVE && req.status() != UserStatus.INACTIVE) {
            throw ApiException.badRequest("Statusul poate fi doar ACTIVE sau INACTIVE.");
        }
        if (req.status() == UserStatus.ACTIVE && !u.isEmailVerified()) {
            throw ApiException.conflict("Utilizatorul nu și-a confirmat încă emailul.");
        }
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setEmail(email);
        u.setPhone(req.phone().trim());
        u.setStatus(req.status());
        return AdminUserDto.from(u);
    }

    /** Stergere de catre administrator = anonimizare. Blocata daca are imprumuturi active sau daca e propriul cont / un administrator. */
    @Transactional
    public void adminDelete(Long id, Long actorId, Role actorRole) {
        User u = find(id);
        if (u.getId().equals(actorId)) {
            throw ApiException.conflict("Nu îți poți șterge propriul cont de aici.");
        }
        if (u.getRole() == Role.ADMIN) {
            throw ApiException.forbidden("Conturile de administrator nu se șterg.");
        }
        checkStaffScope(u, actorRole);
        if (loans.countByUserIdAndReturnDateIsNull(id) > 0) {
            throw ApiException.conflict("Utilizatorul are împrumuturi active; dezactivează-l sau așteaptă returnarea.");
        }
        anonymize(u);
    }

    private void checkStaffScope(User u, Role actorRole) {
        if (u.getStatus() == UserStatus.DELETED) {
            throw ApiException.conflict("Contul a fost șters.");
        }
        if (u.getRole() == Role.ADMIN) {
            throw ApiException.forbidden("Contul de administrator nu se modifică de aici.");
        }
        if (actorRole != Role.ADMIN && u.getRole() != Role.USER) {
            throw ApiException.forbidden("Poți gestiona doar membrii.");
        }
    }

    @Transactional(readOnly = true)
    public UUID idDocumentId(Long userId) {
        StoredFile f = find(userId).getIdDocument();
        if (f == null) {
            throw ApiException.notFound("Utilizatorul nu are act de identitate încărcat.");
        }
        return f.getId();
    }

    /** Anonimizeaza contul si sterge fisierele lui (folosit la stergerea de catre utilizator si de catre administrator). */
    private void anonymize(User u) {
        StoredFile idDoc = u.getIdDocument();
        StoredFile avatar = u.getAvatar();
        StoredFile banner = u.getBanner();

        u.setUsername("sters_" + u.getId());
        u.setEmail("sters_" + u.getId() + "@sters.invalid");
        u.setFirstName("Cont");
        u.setLastName("șters");
        u.setPhone("-");
        u.clearAddress();
        u.setPassword(encoder.encode(UUID.randomUUID().toString()));
        u.setStatus(UserStatus.DELETED);
        u.setEmailVerified(false);
        u.setVerificationCode(null);
        u.setVerificationExpiresAt(null);
        u.setIdDocument(null);
        u.setAvatar(null);
        u.setBanner(null);
        users.saveAndFlush(u);

        fileService.delete(idDoc);
        fileService.delete(avatar);
        fileService.delete(banner);
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("Utilizatorul nu există."));
    }
}
