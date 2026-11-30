package ro.bibliotech.dto;

import ro.bibliotech.validation.StrongPassword;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Contul unui membru creat de administrator (aceleasi reguli ca la inregistrare, fara act si fara cod pe email). */
public record AdminUserCreate(
        @NotBlank(message = "Username-ul este obligatoriu")
        @Size(min = 3, max = 50, message = "Username-ul trebuie să aibă între 3 și 50 de caractere")
        @Pattern(regexp = "^[A-Za-z0-9._-]+$", message = "Username-ul poate conține doar litere, cifre, punct, minus și underscore")
        String username,

        @NotBlank(message = "Parola este obligatorie")
        @StrongPassword
        String password,

        @NotBlank(message = "Prenumele este obligatoriu") @Size(max = 80) String firstName,
        @NotBlank(message = "Numele este obligatoriu") @Size(max = 80) String lastName,

        @NotBlank(message = "Emailul este obligatoriu")
        @Email(message = "Emailul nu este valid") @Size(max = 120) String email,

        @NotBlank(message = "Telefonul este obligatoriu")
        @Pattern(regexp = "^[0-9+ ()-]{6,20}$", message = "Telefonul nu este valid") String phone) {
}
