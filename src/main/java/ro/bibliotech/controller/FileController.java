package ro.bibliotech.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ro.bibliotech.entity.FileKind;
import ro.bibliotech.entity.Role;
import ro.bibliotech.security.AppUserDetails;
import ro.bibliotech.service.ApiException;
import ro.bibliotech.service.FileService;
import ro.bibliotech.service.FileService.FileData;
import ro.bibliotech.service.UserService;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;

/** Descarcarea fisierelor (copertele, pozele, PDF-urile). Actele de identitate: doar administrator. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class FileController {

    private final FileService fileService;
    private final UserService userService;

    @GetMapping("/files/{id}")
    public ResponseEntity<Resource> file(@PathVariable UUID id, @AuthenticationPrincipal AppUserDetails me) {
        FileData data = fileService.load(id);
        if (data.meta().getKind() == FileKind.ID_DOCUMENT && me.getRole() != Role.ADMIN) {
            throw ApiException.forbidden("Nu ai acces la acest fișier.");
        }
        return toResponse(data, true);
    }

    /** Actul de identitate al unui utilizator, pentru validarea contului (doar administrator, vezi SecurityConfig). */
    @GetMapping("/admin/users/{id}/id-document")
    public ResponseEntity<Resource> idDocument(@PathVariable Long id) {
        return toResponse(fileService.load(userService.idDocumentId(id)), true);
    }

    /**
     * Raspuns cu ETag (sha256) si Cache-Control, ca browserul sa nu ceara de doua ori acelasi fisier.
     * Resource permite si cereri partiale (Range), folosite pentru PDF-uri mari.
     */
    static ResponseEntity<Resource> toResponse(FileData data, boolean cacheable) {
        return toResponse(data, cacheable, false);
    }

    static ResponseEntity<Resource> toResponse(FileData data, boolean cacheable, boolean attachment) {
        var meta = data.meta();
        ContentDisposition disposition = (attachment ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(meta.getFileName(), StandardCharsets.UTF_8).build();
        ResponseEntity.BodyBuilder b = ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(meta.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString());
        if (meta.getKind() == FileKind.ID_DOCUMENT) {
            b.cacheControl(CacheControl.noStore());
        } else if (cacheable && meta.getSha256() != null) {
            b.cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePrivate());
            b.eTag("\"" + meta.getSha256() + "\"");
        } else {
            b.cacheControl(CacheControl.noCache().cachePrivate());
        }
        return b.body(new ByteArrayResource(data.data()));
    }
}
