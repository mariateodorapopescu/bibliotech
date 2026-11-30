package ro.bibliotech.config;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;

/**
 * Creeaza tabela loan_requests daca lipseste (ddl-auto este "none"), ca sa nu fie nevoie sa rulezi scriptul
 * manual pe o baza de date existenta. Scriptul db/bibliotech_lite.sql contine aceeasi definitie.
 *
 * DEZACTIVAT implicit: schema este gestionata de Flyway (src/main/resources/db/migration). Se porneste doar
 * explicit, cu bibliotech.schema-patch=true, pentru o baza veche, creata inainte de Flyway, care nu are toate coloanele.
 */
@Component
@ConditionalOnProperty(name = "bibliotech.schema-patch", havingValue = "true")
@Order(1) // inaintea DataInitializer, care are nevoie de tabelele noi
@RequiredArgsConstructor
public class SchemaPatch implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaPatch.class);

    private static final String LOAN_REQUESTS = """
            CREATE TABLE IF NOT EXISTS loan_requests (
                id          BIGINT       NOT NULL AUTO_INCREMENT,
                user_id     BIGINT       NOT NULL,
                book_id     BIGINT       NOT NULL,
                status      VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
                admin_note  VARCHAR(255) NULL,
                created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
                decided_at  DATETIME     NULL,
                pending_key VARCHAR(40)  NULL,
                PRIMARY KEY (id),
                CONSTRAINT uk_loan_requests_pending UNIQUE (pending_key),
                KEY idx_loan_requests_status (status, created_at),
                KEY idx_loan_requests_user (user_id, created_at),
                CONSTRAINT ck_loan_requests_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
                CONSTRAINT fk_loan_requests_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
                CONSTRAINT fk_loan_requests_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE
            ) ENGINE=InnoDB
            """;

    private static final String LIBRARIES = """
CREATE TABLE IF NOT EXISTS libraries (
    id            BIGINT        NOT NULL AUTO_INCREMENT,
    name          VARCHAR(120)  NOT NULL,
    city          VARCHAR(80)   NOT NULL,
    address       VARCHAR(200)  NOT NULL,
    latitude      DECIMAL(9,6)  NOT NULL,
    longitude     DECIMAL(9,6)  NOT NULL,
    phone         VARCHAR(30)   NULL,
    opening_hours VARCHAR(120)  NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_libraries_name UNIQUE (name),
    CONSTRAINT ck_libraries_lat CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT ck_libraries_lon CHECK (longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB
""";

    private static final String LIBRARY_BOOKS = """
CREATE TABLE IF NOT EXISTS library_books (
    id               BIGINT NOT NULL AUTO_INCREMENT,
    library_id       BIGINT NOT NULL,
    book_id          BIGINT NOT NULL,
    total_copies     INT    NOT NULL DEFAULT 0,
    available_copies INT    NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_library_books UNIQUE (library_id, book_id),
    KEY idx_library_books_book (book_id),
    CONSTRAINT ck_library_books CHECK (total_copies >= 0 AND available_copies >= 0 AND available_copies <= total_copies),
    CONSTRAINT fk_library_books_library FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE CASCADE,
    CONSTRAINT fk_library_books_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB
""";

    /** Date de demonstratie, rulate o singura data, cand tabela libraries este creata. */
    private static final String[] LIBRARY_SEED = {
            "INSERT INTO libraries (name, city, address, latitude, longitude, phone, opening_hours) VALUES ('BiblioTech București – Centru', 'București', 'Bd. Regina Elisabeta 30', 44.434400, 26.096400, '021 300 00 01', 'L–V 9:00–19:00, S 10:00–14:00'), ('BiblioTech București – Politehnica', 'București', 'Splaiul Independenței 313', 44.435500, 26.047500, '021 300 00 02', 'L–V 8:00–20:00'), ('BiblioTech Cluj-Napoca', 'Cluj-Napoca', 'Str. Memorandumului 21', 46.769400, 23.589900, '0264 300 003', 'L–V 9:00–18:00, S 9:00–13:00'), ('BiblioTech Iași', 'Iași', 'Bd. Ștefan cel Mare 12', 47.158500, 27.586700, '0232 300 004', 'L–V 9:00–18:00'), ('BiblioTech Timișoara', 'Timișoara', 'Piața Victoriei 2', 45.753700, 21.225800, '0256 300 005', 'L–V 9:00–18:00, S 10:00–14:00'), ('BiblioTech Brașov', 'Brașov', 'Str. Republicii 24', 45.641800, 25.589000, '0268 300 006', 'L–V 9:00–17:00')",
            "INSERT INTO library_books (library_id, book_id, total_copies, available_copies) SELECT 1, id, total_copies, available_copies FROM books",
            "INSERT INTO library_books (library_id, book_id, total_copies, available_copies) SELECT l.id, b.id, 1 + MOD(b.id + l.id, 3), 1 + MOD(b.id + l.id, 3) FROM libraries l JOIN books b WHERE l.id > 1 AND MOD(b.id + l.id, 4) <> 0",
            "UPDATE books b SET total_copies = (SELECT COALESCE(SUM(lb.total_copies), 0) FROM library_books lb WHERE lb.book_id = b.id), available_copies = (SELECT COALESCE(SUM(lb.available_copies), 0) FROM library_books lb WHERE lb.book_id = b.id)"
    };

    private static final String REVIEWS = """
CREATE TABLE IF NOT EXISTS reviews (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL,
    book_id         BIGINT       NOT NULL,
    rating          TINYINT      NOT NULL,
    comment         VARCHAR(2000) NULL,
    sentiment       DECIMAL(4,3) NULL,
    sentiment_label VARCHAR(10)  NULL,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_reviews_user_book UNIQUE (user_id, book_id),
    KEY idx_reviews_book (book_id, created_at),
    CONSTRAINT ck_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB
""";

    private static final String READING_PROGRESS = """
CREATE TABLE IF NOT EXISTS reading_progress (
    id          BIGINT   NOT NULL AUTO_INCREMENT,
    user_id     BIGINT   NOT NULL,
    book_id     BIGINT   NOT NULL,
    last_page   INT      NOT NULL,
    total_pages INT      NOT NULL,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_reading_progress UNIQUE (user_id, book_id),
    CONSTRAINT ck_reading_progress CHECK (last_page >= 1 AND total_pages >= 0 AND last_page <= GREATEST(total_pages, 1)),
    CONSTRAINT fk_reading_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_reading_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB
""";

    private static final String RETURN_APPOINTMENTS = """
CREATE TABLE IF NOT EXISTS return_appointments (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    loan_id      BIGINT      NOT NULL,
    user_id      BIGINT      NOT NULL,
    library_id   BIGINT      NOT NULL,
    scheduled_at DATETIME    NOT NULL,
    status       VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    note         VARCHAR(255) NULL,
    decided_at   DATETIME    NULL,
    created_at   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_appt_library_time (library_id, scheduled_at),
    KEY idx_appt_user (user_id),
    KEY idx_appt_loan (loan_id, status),
    CONSTRAINT ck_appt_status CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT fk_appt_loan    FOREIGN KEY (loan_id)    REFERENCES loans (id)     ON DELETE CASCADE,
    CONSTRAINT fk_appt_user    FOREIGN KEY (user_id)    REFERENCES users (id)     ON DELETE CASCADE,
    CONSTRAINT fk_appt_library FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE CASCADE
) ENGINE=InnoDB
""";

    private final DataSource dataSource;

    private static boolean tableExists(Connection c, String table) throws Exception {
        try (var ps = c.prepareStatement("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?")) {
            ps.setString(1, table);
            try (var rs = ps.executeQuery()) {
                rs.next();
                return rs.getInt(1) > 0;
            }
        }
    }


    /** MySQL nu are ADD COLUMN IF NOT EXISTS: verificam in information_schema. */
    private static boolean addColumnIfMissing(Connection c, Statement s, String table, String column, String definition) throws Exception {
        try (var ps = c.prepareStatement("""
                SELECT COUNT(*) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
                """)) {
            ps.setString(1, table);
            ps.setString(2, column);
            try (var rs = ps.executeQuery()) {
                rs.next();
                if (rs.getInt(1) == 0) {
                    s.execute("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition);
                    return true;
                }
                return false;
            }
        }
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        try (Connection c = dataSource.getConnection(); Statement s = c.createStatement()) {
            s.execute(LOAN_REQUESTS);
            log.info("Tabela loan_requests este pregatita.");
            addColumnIfMissing(c, s, "loans", "penalty_paid_at", "DATETIME NULL");
            addColumnIfMissing(c, s, "loans", "penalty_paid_amount", "DECIMAL(8,2) NULL");
            addColumnIfMissing(c, s, "loans", "payment_method", "VARCHAR(10) NULL");
            log.info("Coloanele de plata a penalizarii din loans sunt pregatite.");
            if (addColumnIfMissing(c, s, "categories", "banner_image_id", "BINARY(16) NULL")) {
                s.execute("ALTER TABLE categories ADD CONSTRAINT fk_categories_banner FOREIGN KEY (banner_image_id) "
                        + "REFERENCES stored_files (id) ON DELETE SET NULL");
            }
            log.info("Coloana banner_image_id din categories este pregatita.");
            patchLibraries(c, s);
            s.execute(REVIEWS);
            s.execute(READING_PROGRESS);
            s.execute(RETURN_APPOINTMENTS);
            patchAppointments(c, s);
            log.info("Tabelele reviews si reading_progress sunt pregatite.");
        }
    }

    /** Programarile: coloane noi si stari noi (PENDING/CONFIRMED/REJECTED) pe un tabel creat cu varianta veche. */
    private void patchAppointments(Connection c, Statement s) throws Exception {
        addColumnIfMissing(c, s, "return_appointments", "note", "VARCHAR(255) NULL");
        addColumnIfMissing(c, s, "return_appointments", "decided_at", "DATETIME NULL");
        addColumnIfMissing(c, s, "loan_requests", "pickup_at", "DATETIME NULL");
        try (var rs = s.executeQuery("SELECT CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS "
                + "WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'ck_appt_status'")) {
            if (rs.next() && !rs.getString(1).contains("CONFIRMED")) {
                rs.close();
                s.execute("ALTER TABLE return_appointments DROP CHECK ck_appt_status");
                s.execute("UPDATE return_appointments SET status = 'CONFIRMED' WHERE status = 'SCHEDULED'");
                s.execute("ALTER TABLE return_appointments ALTER COLUMN status SET DEFAULT 'PENDING'");
                s.execute("ALTER TABLE return_appointments ADD CONSTRAINT ck_appt_status CHECK "
                        + "(status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED'))");
            }
        }
        log.info("Programarile de returnare si ora de ridicare sunt pregatite.");
    }

    /** Reteaua de biblioteci: tabelele libraries si library_books, coloanele library_id si rolul LIBRARIAN. */
    private void patchLibraries(Connection c, Statement s) throws Exception {
        boolean firstTime = !tableExists(c, "libraries");
        addColumnIfMissing(c, s, "users", "accent_color", "VARCHAR(7) NULL");
        addColumnIfMissing(c, s, "users", "verification_attempts", "INT NOT NULL DEFAULT 0");
        addColumnIfMissing(c, s, "users", "address", "VARCHAR(255) NULL");
        addColumnIfMissing(c, s, "users", "street", "VARCHAR(150) NULL");
        addColumnIfMissing(c, s, "users", "street_number", "VARCHAR(20) NULL");
        addColumnIfMissing(c, s, "users", "city", "VARCHAR(80) NULL");
        addColumnIfMissing(c, s, "users", "county", "VARCHAR(60) NULL");
        addColumnIfMissing(c, s, "users", "latitude", "DECIMAL(9,6) NULL");
        addColumnIfMissing(c, s, "users", "longitude", "DECIMAL(9,6) NULL");
        s.execute(LIBRARIES);
        s.execute(LIBRARY_BOOKS);
        for (String[] col : new String[][]{
                {"users", "library_id", "fk_users_library"},
                {"loans", "library_id", "fk_loans_library"},
                {"loan_requests", "library_id", "fk_loan_requests_library"}}) {
            if (addColumnIfMissing(c, s, col[0], col[1], "BIGINT NULL")) {
                s.execute("ALTER TABLE " + col[0] + " ADD CONSTRAINT " + col[2]
                        + " FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE SET NULL");
            }
        }
        if (addColumnIfMissing(c, s, "users", "home_library_id", "BIGINT NULL")) {
            s.execute("ALTER TABLE users ADD CONSTRAINT fk_users_home_library "
                    + "FOREIGN KEY (home_library_id) REFERENCES libraries (id) ON DELETE SET NULL");
        }
        // constrangerea de rol trebuie sa accepte si LIBRARIAN
        try (var rs = s.executeQuery("SELECT CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS "
                + "WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'ck_users_role'")) {
            if (rs.next() && !rs.getString(1).contains("LIBRARIAN")) {
                rs.close();
                s.execute("ALTER TABLE users DROP CHECK ck_users_role");
                s.execute("ALTER TABLE users ADD CONSTRAINT ck_users_role CHECK (role IN ('USER', 'LIBRARIAN', 'ADMIN'))");
            }
        }
        if (firstTime) {
            for (String q : LIBRARY_SEED) {
                s.execute(q);
            }
            s.execute("UPDATE loans SET library_id = 1 WHERE library_id IS NULL");
            s.execute("UPDATE loan_requests SET library_id = 1 WHERE library_id IS NULL");
            log.info("Retea de biblioteci creata: 6 biblioteci de demonstratie cu stoc.");
        }
        log.info("Bibliotecile si stocul pe biblioteci sunt pregatite.");
    }
}
