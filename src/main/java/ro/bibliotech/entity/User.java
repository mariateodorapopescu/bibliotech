package ro.bibliotech.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    /** Hash BCrypt, niciodata parola in clar. */
    @Column(nullable = false, length = 100)
    private String password;

    @Column(name = "first_name", nullable = false, length = 80)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 80)
    private String lastName;

    @Column(nullable = false, unique = true, length = 120)
    private String email;

    @Column(nullable = false, length = 20)
    private String phone;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private Role role = Role.USER;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private UserStatus status = UserStatus.INACTIVE;

    /** Biblioteca unui bibliotecar (NULL pentru membri si administrator). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "library_id")
    private Library library;

    /** Aceeasi coloana, doar pentru citire: id-ul se poate afla fara sa se incarce biblioteca. */
    @Column(name = "library_id", insertable = false, updatable = false)
    private Long libraryId;

    /** Adresa membrului; din coordonate se alege cea mai apropiata biblioteca. */
    @Column(length = 255)
    private String address;

    @Column(length = 150)
    private String street;

    @Column(name = "street_number", length = 20)
    private String streetNumber;

    @Column(length = 80)
    private String city;

    @Column(length = 60)
    private String county;

    @Column(precision = 9, scale = 6)
    private BigDecimal latitude;

    @Column(precision = 9, scale = 6)
    private BigDecimal longitude;

    /** Biblioteca cea mai apropiata de adresa membrului (NULL daca adresa nu a putut fi localizata). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "home_library_id")
    private Library homeLibrary;

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Column(name = "verification_code", length = 10)
    private String verificationCode;

    @Column(name = "verification_expires_at")
    private LocalDateTime verificationExpiresAt;

    /** Cate coduri gresite s-au dat pentru codul curent; dupa 5 codul se invalideaza. */
    @Column(name = "verification_attempts", nullable = false)
    private int verificationAttempts;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_document_id")
    private StoredFile idDocument;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "avatar_id")
    private StoredFile avatar;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "banner_id")
    private StoredFile banner;

    /** Culoarea de accent aleasa de utilizator (#rrggbb); null = culoarea implicita a temei. */
    @Column(name = "accent_color", length = 7)
    private String accentColor;

    /** Blocare optimista. */
    @Version
    private long version;

    // au DEFAULT in baza de date
    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    /** Seteaza adresa pe campuri si o compune pentru afisare: „Bd. X nr. 24, Localitate, Judet”. */
    public void setStructuredAddress(String street, String number, String city, String county) {
        this.street = street;
        this.streetNumber = number;
        this.city = city;
        this.county = county;
        StringBuilder sb = new StringBuilder(street).append(" nr. ").append(number).append(", ").append(city);
        if (!county.equalsIgnoreCase(city)) {
            sb.append(", ").append(county);
        }
        this.address = sb.toString();
    }

    public void clearAddress() {
        this.street = null;
        this.streetNumber = null;
        this.city = null;
        this.county = null;
        this.address = null;
        this.latitude = null;
        this.longitude = null;
        this.homeLibrary = null;
    }
}
