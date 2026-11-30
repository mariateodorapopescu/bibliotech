package ro.bibliotech.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

/** Aceleasi reguli ca indicatorul de putere din Angular (core/password-policy.ts); serverul nu se bazeaza pe browser. */
public class StrongPasswordValidator implements ConstraintValidator<StrongPassword, String> {

    static final List<String> COMMON = List.of("password", "parola", "qwerty", "123456", "abcdef", "iloveyou", "letmein",
            "welcome", "admin", "test1234", "bibliotech", "biblioteca", "azerty", "asdfgh");

    @Override
    public boolean isValid(String p, ConstraintValidatorContext ctx) {
        if (p == null) {
            return true; // lipsa o prinde @NotBlank
        }
        return isStrong(p);
    }

    public static boolean isStrong(String p) {
        if (p.length() < 10 || p.getBytes(StandardCharsets.UTF_8).length > 72) {
            return false;
        }
        boolean lower = false, upper = false, digit = false, symbol = false;
        for (int i = 0; i < p.length(); i++) {
            char c = p.charAt(i);
            if (Character.isLowerCase(c)) {
                lower = true;
            } else if (Character.isUpperCase(c)) {
                upper = true;
            } else if (Character.isDigit(c)) {
                digit = true;
            } else {
                symbol = true;
            }
        }
        if (!(lower && upper && digit && symbol)) {
            return false;
        }
        String low = p.toLowerCase(Locale.ROOT);
        return COMMON.stream().noneMatch(low::contains);
    }
}
