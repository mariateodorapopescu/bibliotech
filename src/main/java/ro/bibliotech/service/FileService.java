package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.entity.FileKind;
import ro.bibliotech.entity.StoredFile;
import ro.bibliotech.repository.StoredFileRepository;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;

/**
 * Salvarea si citirea fisierelor. Metadatele stau in MySQL, continutul intr-un ContentStore (MySQL sau S3/MinIO).
 * Validarea (Strategy per tip de fisier) se face pe marime si pe primii octeti, nu pe extensie.
 * Imaginile se redimensioneaza pe server si se salveaza ca JPEG.
 */
@Service
@RequiredArgsConstructor
public class FileService {

    private static final long MB = 1024L * 1024L;

    private final StoredFileRepository files;
    private final ContentStore store;

    /** Regula de validare pentru un tip de fisier. */
    private record Rule(long maxBytes, Set<String> allowedTypes) {
    }

    private static Rule ruleFor(FileKind kind) {
        return switch (kind) {
            case ID_DOCUMENT -> new Rule(5 * MB, Set.of("application/pdf", "image/jpeg", "image/png"));
            case BOOK_PDF -> new Rule(30 * MB, Set.of("application/pdf"));
            default -> new Rule(10 * MB, Set.of("image/jpeg", "image/png")); // imagini, inainte de redimensionare
        };
    }

    /** Dimensiunea maxima (latime, inaltime) a imaginilor, in pixeli. */
    private static int[] maxSize(FileKind kind) {
        return switch (kind) {
            case AVATAR -> new int[]{256, 256};
            case BANNER -> new int[]{1200, 400};
            case BOOK_COVER -> new int[]{800, 1200};
            case BOOK_THUMBNAIL -> new int[]{200, 300};
            default -> throw new IllegalArgumentException("Nu este tip de imagine: " + kind);
        };
    }

    /** Salveaza un fisier neschimbat (act de identitate, PDF de carte). */
    @Transactional
    public StoredFile storeDocument(MultipartFile file, FileKind kind) {
        byte[] bytes = readAndValidate(file, kind);
        return save(kind, originalName(file), detectType(bytes), bytes, null, null);
    }

    /** Salveaza o imagine redimensionata (avatar, banner, coperta). */
    @Transactional
    public StoredFile storeImage(MultipartFile file, FileKind kind) {
        byte[] bytes = readAndValidate(file, kind);
        return saveResized(readImage(bytes), kind, originalName(file));
    }

    /** Din aceeasi poza se fac coperta mare si miniatura (doua fisiere). */
    @Transactional
    public StoredFile[] storeCoverAndThumbnail(MultipartFile file) {
        byte[] bytes = readAndValidate(file, FileKind.BOOK_COVER);
        BufferedImage img = readImage(bytes);
        String name = originalName(file);
        return new StoredFile[]{
                saveResized(img, FileKind.BOOK_COVER, name),
                saveResized(img, FileKind.BOOK_THUMBNAIL, name)
        };
    }

    /** Fisierul si continutul lui, pentru descarcare. */
    @Transactional(readOnly = true)
    public FileData load(UUID id) {
        StoredFile meta = files.findById(id).orElseThrow(() -> ApiException.notFound("Fișierul nu există."));
        byte[] data = store.get(id).orElseThrow(() -> ApiException.notFound("Fișierul nu există."));
        return new FileData(meta, data);
    }

    /** Sterge un fisier (continutul dispare prin ON DELETE CASCADE). Apeleaza dupa ce ai scos referintele. */
    @Transactional
    public void delete(StoredFile file) {
        if (file != null) {
            files.delete(file);
            store.delete(file.getId());
        }
    }

    public record FileData(StoredFile meta, byte[] data) {
    }

    // ---------------- interne ----------------

    private byte[] readAndValidate(MultipartFile file, FileKind kind) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Nu ai ales niciun fișier.");
        }
        Rule rule = ruleFor(kind);
        if (file.getSize() > rule.maxBytes()) {
            throw ApiException.badRequest("Fișierul depășește " + (rule.maxBytes() / MB) + " MB.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Fișierul nu a putut fi citit.");
        }
        String type = detectType(bytes);
        if (type == null || !rule.allowedTypes().contains(type)) {
            throw ApiException.badRequest("Tip de fișier nepermis. Sunt acceptate: " + describe(rule.allowedTypes()) + ".");
        }
        return bytes;
    }

    private static String describe(Set<String> types) {
        StringBuilder sb = new StringBuilder();
        if (types.contains("application/pdf")) sb.append("PDF, ");
        if (types.contains("image/jpeg")) sb.append("JPG, ");
        if (types.contains("image/png")) sb.append("PNG, ");
        return sb.substring(0, sb.length() - 2);
    }

    /** Recunoaste tipul dupa primii octeti ("magic bytes"). */
    private static String detectType(byte[] b) {
        if (b.length >= 4 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F') {
            return "application/pdf";
        }
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') {
            return "image/png";
        }
        return null;
    }

    private static String originalName(MultipartFile f) {
        String n = f.getOriginalFilename();
        if (n == null || n.isBlank()) {
            return "fisier";
        }
        n = n.replace("\\", "/");
        n = n.substring(n.lastIndexOf('/') + 1);
        return n.length() > 255 ? n.substring(n.length() - 255) : n;
    }

    private static BufferedImage readImage(byte[] bytes) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) {
                throw ApiException.badRequest("Imaginea nu poate fi citită.");
            }
            return img;
        } catch (IOException e) {
            throw ApiException.badRequest("Imaginea nu poate fi citită.");
        }
    }

    private StoredFile saveResized(BufferedImage src, FileKind kind, String name) {
        int[] max = maxSize(kind);
        double scale = Math.min(1.0, Math.min((double) max[0] / src.getWidth(), (double) max[1] / src.getHeight()));
        int w = Math.max(1, (int) Math.round(src.getWidth() * scale));
        int h = Math.max(1, (int) Math.round(src.getHeight() * scale));

        BufferedImage out = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        g.setColor(Color.WHITE); // fundal alb pentru PNG-urile transparente
        g.fillRect(0, 0, w, h);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(src, 0, 0, w, h, null);
        g.dispose();

        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        try {
            ImageIO.write(out, "jpg", bos);
        } catch (IOException e) {
            throw ApiException.badRequest("Imaginea nu a putut fi procesată.");
        }
        return save(kind, name, "image/jpeg", bos.toByteArray(), w, h);
    }

    private StoredFile save(FileKind kind, String name, String contentType, byte[] bytes, Integer w, Integer h) {
        StoredFile meta = new StoredFile();
        meta.setKind(kind);
        meta.setFileName(name);
        meta.setContentType(contentType);
        meta.setSize(bytes.length);
        meta.setSha256(sha256(bytes));
        meta.setWidth(w);
        meta.setHeight(h);
        meta = files.saveAndFlush(meta);
        store.put(meta.getId(), bytes, contentType);
        return meta;
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
