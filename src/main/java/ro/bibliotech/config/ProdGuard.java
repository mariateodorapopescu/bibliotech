package ro.bibliotech.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

/**
 * Oprește pornirea in productie (profilul "prod") daca setarile sunt nesigure, in loc sa porneasca "cumva".
 */
@Component
@Profile("prod")
public class ProdGuard {

    @Value("${bibliotech.admin.password:}")
    private String adminPassword;

    @Value("${server.servlet.session.cookie.secure:false}")
    private boolean secureCookie;

    @Value("${bibliotech.demo-data:false}")
    private boolean demoData;

    @Value("${bibliotech.demo-bulk:false}")
    private boolean demoBulk;

    @Value("${bibliotech.cors.allowed-origin:}")
    private String origin;

    @Value("${spring.datasource.username:}")
    private String dbUser;

    @Value("${spring.datasource.password:}")
    private String dbPassword;

    @Value("${bibliotech.schema-patch:false}")
    private boolean schemaPatch;

    @PostConstruct
    void check() {
        if (adminPassword == null || adminPassword.length() < 12) {
            throw new IllegalStateException("ADMIN_PASSWORD trebuie setata si sa aiba cel putin 12 caractere.");
        }
        if (!secureCookie) {
            throw new IllegalStateException("Cookie-ul de sesiune trebuie sa fie Secure in productie.");
        }
        if (demoData || demoBulk) {
            throw new IllegalStateException("Datele demo (conturi cu parola cunoscuta) trebuie oprite in productie.");
        }
        // aplicatia nu are voie sa se conecteze ca root: un cont propriu, cu drepturi doar pe schema bibliotech
        if (dbUser == null || dbUser.isBlank() || dbUser.equalsIgnoreCase("root")) {
            throw new IllegalStateException("DB_USER nu poate fi gol sau root: foloseste un utilizator dedicat aplicatiei.");
        }
        if (dbPassword == null || dbPassword.length() < 12 || dbPassword.equals("bibliotech-dev")) {
            throw new IllegalStateException("DB_PASSWORD trebuie setata (minim 12 caractere), nu parola de dezvoltare.");
        }
        if (schemaPatch) {
            throw new IllegalStateException("bibliotech.schema-patch trebuie sa fie false in productie: schema o gestioneaza Flyway.");
        }
        if (origin == null || !origin.startsWith("https://")) {
            throw new IllegalStateException("CORS_ORIGIN trebuie sa fie o adresa https://.");
        }
    }
}
