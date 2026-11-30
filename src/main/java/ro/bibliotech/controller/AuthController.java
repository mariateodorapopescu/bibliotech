package ro.bibliotech.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;
import ro.bibliotech.dto.*;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.security.RateLimiter;
import ro.bibliotech.service.ApiException;
import ro.bibliotech.service.AuthService;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);
    private static final Duration PUBLIC_WINDOW = Duration.ofMinutes(10);

    private final RateLimiter limiter;
    private final AuthService authService;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;

    /** Inregistrare: multipart/form-data cu campurile formularului si fisierul "idDocument". */
    @PostMapping(value = "/register", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> register(@Valid @ModelAttribute RegisterForm form, HttpServletRequest request) {
        throttle("register", request, 5);
        authService.register(form);
        return Map.of("message", "Cont creat. Ți-am trimis un cod de confirmare pe email.");
    }

    @PostMapping("/verify-email")
    public Map<String, String> verifyEmail(@Valid @RequestBody VerifyEmailRequest req, HttpServletRequest request) {
        throttle("verify", request, 10);
        authService.verifyEmail(req.username(), req.code());
        return Map.of("message", "Email confirmat. Contul tău așteaptă acum validarea de către un administrator.");
    }

    @PostMapping("/resend-code")
    public Map<String, String> resendCode(@Valid @RequestBody ResendCodeRequest req, HttpServletRequest request) {
        throttle("resend", request, 5);
        authService.resendCode(req.username());
        return Map.of("message", "Dacă există un cont care așteaptă confirmarea, ai primit un cod nou.");
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req, HttpServletRequest request) {
        throttle("forgot", request, 5);
        authService.forgotPassword(req.email());
        return Map.of("message", "Dacă există un cont cu acest email, ți-am trimis un cod pentru resetarea parolei.");
    }

    @PostMapping("/reset-password")
    public Map<String, String> resetPassword(@Valid @RequestBody ResetPasswordRequest req, HttpServletRequest request) {
        throttle("reset", request, 10);
        authService.resetPassword(req.email(), req.code(), req.newPassword());
        return Map.of("message", "Parola a fost schimbată. Te poți autentifica cu parola nouă.");
    }

    @PostMapping("/login")
    public UserDto login(@Valid @RequestBody LoginRequest req, HttpServletRequest request, HttpServletResponse response) {
        String username = req.username().trim();
        String ip = ip(request);
        // trei plase: perechea utilizator+IP (5), tot IP-ul (30) si utilizatorul de oriunde (20)
        String pairKey = "login:pair:" + username.toLowerCase() + "|" + ip;
        String ipKey = "login:ip:" + ip;
        String userKey = "login:user:" + username.toLowerCase();
        if (limiter.isLocked(pairKey, 5) || limiter.isLocked(ipKey, 30) || limiter.isLocked(userKey, 20)) {
            log.warn("Login blocat temporar: user={} ip={}", clean(username), ip);
            throw ApiException.tooManyRequests("Prea multe încercări de autentificare. Încearcă din nou peste câteva minute.");
        }
        Authentication auth;
        try {
            auth = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, req.password()));
        } catch (DisabledException e) {
            failed(pairKey, ipKey, userKey, username, ip);
            throw authService.explainDisabled(req.username(), req.password());
        } catch (AuthenticationException e) {
            failed(pairKey, ipKey, userKey, username, ip);
            throw ApiException.unauthorized("Utilizator sau parolă greșite.");
        }
        limiter.reset(pairKey);
        if (request.getSession(false) != null) {
            request.changeSessionId(); // protectie impotriva fixarii sesiunii
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response); // scrie utilizatorul in sesiune
        log.info("Login reusit: user={} ip={}", clean(username), ip);
        return authService.currentUser(((AppUserDetails) auth.getPrincipal()).getId());
    }

    private void failed(String pairKey, String ipKey, String userKey, String username, String ip) {
        limiter.fail(pairKey, LOGIN_WINDOW);
        limiter.fail(ipKey, LOGIN_WINDOW);
        limiter.fail(userKey, LOGIN_WINDOW);
        log.warn("Login esuat: user={} ip={}", clean(username), ip);
    }

    /** Cel mult max cereri la 10 minute de la aceeasi adresa IP, pentru un endpoint public. */
    private void throttle(String name, HttpServletRequest request, int max) {
        if (!limiter.allow("pub:" + name + ":" + ip(request), max, PUBLIC_WINDOW)) {
            throw ApiException.tooManyRequests("Prea multe cereri. Încearcă din nou peste câteva minute.");
        }
    }

    /** Adresa clientului; in spatele nginx, Tomcat o ia din X-Forwarded-For (server.forward-headers-strategy=native). */
    private static String ip(HttpServletRequest request) {
        return request.getRemoteAddr();
    }

    /** Fara rand nou in jurnal, ca un nume de utilizator rau intentionat sa nu poata falsifica linii de log. */
    private static String clean(String s) {
        return s.replaceAll("[\\r\\n\\t]", "_");
    }

    /** Utilizatorul curent (Angular il apeleaza la pornire ca sa afle daca exista sesiune). */
    @GetMapping("/me")
    public UserDto me(@AuthenticationPrincipal AppUserDetails me) {
        return authService.currentUser(me.getId());
    }
}
