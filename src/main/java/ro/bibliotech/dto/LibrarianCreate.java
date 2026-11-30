package ro.bibliotech.dto;

import ro.bibliotech.validation.StrongPassword;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Contul unui bibliotecar, creat de administrator si legat de o biblioteca. */
public record LibrarianCreate(
        @NotBlank(message = "Username-ul este obligatoriu")
        @Size(min = 3, max = 50, message = "Username-ul trebuie să aibă între 3 și 50 de caractere")
        @Pattern(regexp = "[A-Za-z0-9._\\-]+", message = "Username-ul poate conține doar litere, cifre și . _ -") String username,
        @NotBlank(message = "Parola este obligatorie")
        @StrongPassword String password,
        @NotBlank(message = "Prenumele este obligatoriu") @Size(max = 80) String firstName,
        @NotBlank(message = "Numele este obligatoriu") @Size(max = 80) String lastName,
        @NotBlank(message = "Emailul este obligatoriu") @Email(message = "Email invalid") @Size(max = 120) String email,
        @NotBlank(message = "Telefonul este obligatoriu") @Pattern(regexp = "[0-9+ ()\\-]{6,20}", message = "Telefon invalid") String phone,
        @NotNull(message = "Alege biblioteca") Long libraryId) {
}
