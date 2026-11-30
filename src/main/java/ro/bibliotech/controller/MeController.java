package ro.bibliotech.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.dto.*;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.LoanService;
import ro.bibliotech.service.UserService;

import java.util.List;
import java.util.Map;

/** Tot ce tine de utilizatorul autentificat: profil, parola, stergere cont, poze, imprumuturile lui. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class MeController {

    private final UserService userService;
    private final LoanService loanService;

    @GetMapping("/me")
    public UserDto profile(@AuthenticationPrincipal AppUserDetails me) {
        return userService.getProfile(me.getId());
    }

    @PutMapping("/me")
    public UserDto update(@AuthenticationPrincipal AppUserDetails me, @Valid @RequestBody ProfileUpdateRequest req) {
        return userService.updateProfile(me.getId(), req);
    }

    @PutMapping("/me/password")
    public Map<String, String> changePassword(@AuthenticationPrincipal AppUserDetails me,
                                              @Valid @RequestBody PasswordChangeRequest req) {
        userService.changePassword(me.getId(), req.currentPassword(), req.newPassword());
        return Map.of("message", "Parola a fost schimbată.");
    }

    /** Stergere (anonimizare) cont propriu; cere parola in corp. Apoi sesiunea se inchide. */
    @DeleteMapping("/me")
    public Map<String, String> delete(@AuthenticationPrincipal AppUserDetails me,
                                      @Valid @RequestBody DeleteAccountRequest req,
                                      HttpServletRequest request) {
        userService.deleteAccount(me.getId(), req.password());
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return Map.of("message", "Contul a fost șters.");
    }

    @PutMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto avatar(@AuthenticationPrincipal AppUserDetails me, @RequestParam("file") MultipartFile file) {
        return userService.setAvatar(me.getId(), file);
    }

    @PutMapping("/me/accent")
    public UserDto accent(@AuthenticationPrincipal AppUserDetails me, @Valid @RequestBody AccentRequest req) {
        return userService.setAccent(me.getId(), req.color());
    }

    @PutMapping(value = "/me/banner", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto banner(@AuthenticationPrincipal AppUserDetails me, @RequestParam("file") MultipartFile file) {
        return userService.setBanner(me.getId(), file);
    }

    @GetMapping("/my-loans")
    public List<LoanDto> myLoans(@AuthenticationPrincipal AppUserDetails me) {
        return loanService.myLoans(me.getId());
    }
}
