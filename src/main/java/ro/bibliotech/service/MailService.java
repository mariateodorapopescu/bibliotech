package ro.bibliotech.service;

import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

/**
 * Trimite emailuri HTML (cu varianta text ca rezerva). Cat timp bibliotech.mail.enabled=false,
 * doar scrie mesajul in consola (ca sa poti testa fara server SMTP).
 */
@Service
@Slf4j
public class MailService {

    private static final String BRAND = "#4f46e5";

    private final JavaMailSender sender;
    private final boolean enabled;
    private final String from;

    public MailService(JavaMailSender sender,
                       @Value("${bibliotech.mail.enabled:false}") boolean enabled,
                       @Value("${bibliotech.mail.from:bibliotech@example.com}") String from) {
        this.sender = sender;
        this.enabled = enabled;
        this.from = from;
    }

    /** Mesaj simplu, pus in acelasi sablon vizual. Intoarce true daca a plecat (sau a fost doar afisat in consola). */
    public boolean send(String to, String subject, String body) {
        String html = layout(subject, "<p style=\"margin:0;font-size:15px;line-height:1.6\">"
                + HtmlUtils.htmlEscape(body).replace("\n", "<br>") + "</p>");
        return sendHtml(to, subject, body, html);
    }

    /** Trimitere sincrona a unui email HTML cu varianta text. */
    public boolean sendHtml(String to, String subject, String plain, String html) {
        if (!enabled) {
            log.info("[EMAIL dezactivat] catre={} subiect={}\n{}", to, subject, plain);
            return true;
        }
        try {
            MimeMessage m = sender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(m, true, StandardCharsets.UTF_8.name());
            h.setFrom(from, "BiblioTech");
            h.setTo(to);
            h.setSubject(subject);
            h.setText(plain, html);
            sender.send(m);
            return true;
        } catch (Exception e) {
            log.warn("Emailul catre {} nu a putut fi trimis: {}", to, e.getMessage());
            return false;
        }
    }

    /** Codul de confirmare se trimite asincron, ca inregistrarea sa nu astepte dupa SMTP. */
    @Async
    public void sendVerificationCode(String to, String firstName, String code) {
        String name = HtmlUtils.htmlEscape(firstName);
        String subject = "BiblioTech - codul tău de confirmare";
        String content = p("Salut, <b>" + name + "</b>!")
                + p("Mulțumim că te-ai înregistrat. Introdu codul de mai jos în aplicație pentru a-ți confirma adresa de email:")
                + "<div style=\"margin:24px 0;text-align:center\"><span style=\"display:inline-block;padding:14px 28px;"
                + "background:#eef2ff;border:2px dashed " + BRAND + ";border-radius:12px;font-size:32px;font-weight:700;"
                + "letter-spacing:8px;color:" + BRAND + ";font-family:Consolas,monospace\">" + HtmlUtils.htmlEscape(code) + "</span></div>"
                + small("Codul este valabil 15 minute. După confirmare, un administrator îți va valida contul.");
        String plain = "Salut, " + firstName + "!\n\nCodul tău de confirmare este: " + code
                + "\nEste valabil 15 minute.\n\nDupă confirmare, un administrator îți va valida contul.";
        sendHtml(to, subject, plain, layout("Confirmă-ți adresa de email", content));
    }

    /** Codul pentru resetarea parolei uitate (sincron: se apeleaza din tranzactie, dar nu blocheaza raspunsul prea mult). */
    @Async
    public void sendResetCode(String to, String firstName, String code) {
        String subject = "BiblioTech - resetarea parolei";
        String content = p("Salut, <b>" + HtmlUtils.htmlEscape(firstName) + "</b>!")
                + p("Am primit o cerere de resetare a parolei. Introdu codul de mai jos în aplicație, împreună cu parola nouă:")
                + "<div style=\"margin:24px 0;text-align:center\"><span style=\"display:inline-block;padding:14px 28px;"
                + "background:#eef2ff;border:2px dashed " + BRAND + ";border-radius:12px;font-size:32px;font-weight:700;"
                + "letter-spacing:8px;color:" + BRAND + ";font-family:Consolas,monospace\">" + HtmlUtils.htmlEscape(code) + "</span></div>"
                + small("Codul este valabil 15 minute și se poate folosi o singură dată. Dacă nu ai cerut tu resetarea, ignoră acest mesaj: parola ta rămâne neschimbată.");
        String plain = "Salut, " + firstName + "!\n\nCodul pentru resetarea parolei este: " + code
                + "\nEste valabil 15 minute. Dacă nu ai cerut tu resetarea, ignoră mesajul.";
        sendHtml(to, subject, plain, layout("Resetarea parolei", content));
    }

    /** Reamintire de returnare. Intoarce true daca mesajul a plecat. */
    public boolean sendReminder(String to, String firstName, String bookTitle, String dueDate, BigDecimal penaltyPerDay) {
        String subject = "BiblioTech - reamintire: returnează cartea";
        String content = p("Salut, <b>" + HtmlUtils.htmlEscape(firstName) + "</b>!")
                + p("Împrumutul tău expiră <b>mâine</b>. Te rugăm să returnezi cartea la bibliotecă:")
                + "<div style=\"margin:20px 0;padding:16px 20px;background:#f8fafc;border-left:4px solid " + BRAND + ";border-radius:8px\">"
                + "<div style=\"font-size:17px;font-weight:700;color:#0f172a\">" + HtmlUtils.htmlEscape(bookTitle) + "</div>"
                + "<div style=\"margin-top:6px;font-size:14px;color:#475569\">Termen de returnare: <b>" + dueDate + "</b></div></div>"
                + small("După această dată se aplică o penalizare de " + penaltyPerDay + " lei pe zi de întârziere, "
                + "care se achită la bibliotecă.");
        String plain = "Salut, " + firstName + "!\n\nCartea \"" + bookTitle + "\" trebuie returnată până mâine, " + dueDate
                + ".\nDupă această dată se aplică o penalizare de " + penaltyPerDay + " lei pe zi de întârziere.\n\nBiblioTech";
        return sendHtml(to, subject, plain, layout("Reamintire de returnare", content));
    }

    // ---------- sablon vizual (CSS inline, compatibil cu clientii de email) ----------

    private static String p(String html) {
        return "<p style=\"margin:0 0 14px;font-size:15px;line-height:1.6;color:#1e293b\">" + html + "</p>";
    }

    private static String small(String text) {
        return "<p style=\"margin:0;font-size:13px;line-height:1.6;color:#64748b\">" + HtmlUtils.htmlEscape(text) + "</p>";
    }

    private static String layout(String title, String content) {
        return "<!DOCTYPE html><html><body style=\"margin:0;padding:0;background:#f1f5f9;font-family:Segoe UI,Helvetica,Arial,sans-serif\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f1f5f9;padding:32px 12px\"><tr><td align=\"center\">"
                + "<table role=\"presentation\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;width:100%;background:#ffffff;"
                + "border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,.08)\">"
                + "<tr><td style=\"background:linear-gradient(135deg," + BRAND + ",#7c3aed);padding:28px 32px;color:#ffffff\">"
                + "<div style=\"font-size:13px;letter-spacing:2px;text-transform:uppercase;opacity:.85\">&#128214; BiblioTech</div>"
                + "<div style=\"margin-top:8px;font-size:22px;font-weight:700\">" + HtmlUtils.htmlEscape(title) + "</div></td></tr>"
                + "<tr><td style=\"padding:28px 32px\">" + content + "</td></tr>"
                + "<tr><td style=\"padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;text-align:center\">"
                + "Acest mesaj a fost trimis automat de BiblioTech. Te rugăm să nu răspunzi la el.</td></tr>"
                + "</table></td></tr></table></body></html>";
    }
}
