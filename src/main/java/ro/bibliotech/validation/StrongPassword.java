package ro.bibliotech.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/** Parola puternica: minim 10 caractere (cel mult 72, limita BCrypt), litera mica, litera mare, cifra, simbol, nu e o parola uzuala. */
@Documented
@Constraint(validatedBy = StrongPasswordValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface StrongPassword {
    String message() default "Parola nu este suficient de puternică: minimum 10 caractere, cu literă mică, literă mare, cifră și simbol.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
