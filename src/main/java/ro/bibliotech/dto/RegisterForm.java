package ro.bibliotech.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import ro.bibliotech.validation.StrongPassword;
import lombok.Getter;
import lombok.Setter;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;

/** Formular de inregistrare (multipart/form-data), cu actul de identitate atasat. */
@Getter
@Setter
public class RegisterForm {

    @NotBlank(message = "Username-ul este obligatoriu")
    @Size(min = 3, max = 50, message = "Username-ul trebuie să aibă între 3 și 50 de caractere")
    @Pattern(regexp = "^[A-Za-z0-9._-]+$", message = "Username-ul poate conține doar litere, cifre, punct, minus și underscore")
    private String username;

    @NotBlank(message = "Parola este obligatorie")
    @StrongPassword
    private String password;

    @NotBlank(message = "Prenumele este obligatoriu")
    @Size(max = 80)
    private String firstName;

    @NotBlank(message = "Numele este obligatoriu")
    @Size(max = 80)
    private String lastName;

    @NotBlank(message = "Emailul este obligatoriu")
    @Email(message = "Emailul nu este valid")
    @Size(max = 120)
    private String email;

    @NotBlank(message = "Telefonul este obligatoriu")
    @Pattern(regexp = "^[0-9+ ()-]{6,20}$", message = "Telefonul nu este valid")
    private String phone;

    @NotBlank(message = "Strada este obligatorie")
    @Size(max = 150)
    private String street;

    @NotBlank(message = "Numărul este obligatoriu")
    @Size(max = 20)
    private String streetNumber;

    @NotBlank(message = "Localitatea este obligatorie")
    @Size(max = 80)
    private String city;

    @NotBlank(message = "Județul este obligatoriu")
    @Size(max = 60)
    private String county;

    /** Coordonatele adresei, gasite de aplicatie la inregistrare; pot lipsi daca adresa nu a fost gasita. */
    private BigDecimal latitude;
    private BigDecimal longitude;

    private MultipartFile idDocument;
}
