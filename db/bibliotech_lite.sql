-- =====================================================================
-- BiblioTech - script bază de date, varianta strictă (MySQL 8.4, InnoDB, utf8mb4)
-- Rulare:  mysql -u root -p < bibliotech_lite.sql
--
-- Principii de proiectare
--  1. Normalizare: autori, edituri și categorii sunt tabele proprii;
--     cartea ↔ autor este N:M (book_authors).
--  2. Fișierele: metadatele (stored_files) sunt separate de conținut
--     (file_contents). Listele de cărți nu ating niciodată coloanele BLOB.
--  3. Integritate în baza de date: chei străine, UNIQUE, CHECK. Regula
--     „un singur împrumut activ per carte și utilizator" este garantată
--     de un index unic pe o coloană generată.
--  4. Indecși aleși după interogările reale (vezi secțiunea de la final).
--  5. Concurență: coloană `version` (optimistic locking JPA @Version) și
--     SELECT ... FOR UPDATE la alocarea exemplarelor.
--
-- Contul de administrator NU se inserează aici: îl creează
-- DataInitializer (CommandLineRunner) la prima pornire, cu parola hash-uită.
-- UUID-urile sunt BINARY(16) (java.util.UUID, implicit în Hibernate pe MySQL).
-- În aplicație folosește spring.jpa.hibernate.ddl-auto=validate (sau none),
-- ca Hibernate să nu modifice schema din acest script.
-- =====================================================================

DROP DATABASE IF EXISTS bibliotech;
CREATE DATABASE bibliotech
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;            -- căutări fără diferență de diacritice/majuscule
USE bibliotech;

-- ---------------------------------------------------------------------
-- stored_files: metadate despre fișiere (fără conținut)
-- kind: ID_DOCUMENT (act identitate), BOOK_PDF, BOOK_COVER, BOOK_THUMBNAIL,
--       AVATAR (poză profil), BANNER (banner profil)
-- ---------------------------------------------------------------------
CREATE TABLE stored_files (
    id           BINARY(16)        NOT NULL,                  -- UUID
    kind         VARCHAR(20)       NOT NULL,
    file_name    VARCHAR(255)      NOT NULL,
    content_type VARCHAR(100)      NOT NULL,
    size         INT UNSIGNED      NOT NULL,                  -- octeți
    sha256       CHAR(64)          NULL,                      -- depistare duplicate
    width        SMALLINT UNSIGNED NULL,                      -- doar imagini
    height       SMALLINT UNSIGNED NULL,
    uploaded_at  DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_files_sha256 (sha256),
    CONSTRAINT ck_files_kind CHECK (kind IN
        ('ID_DOCUMENT', 'BOOK_PDF', 'BOOK_COVER', 'BOOK_THUMBNAIL', 'AVATAR', 'BANNER')),
    CONSTRAINT ck_files_size CHECK (size BETWEEN 1 AND 31457280)   -- max 30 MB
) ENGINE=InnoDB;

-- conținutul propriu-zis, într-un tabel separat (1:1 cu stored_files)
CREATE TABLE file_contents (
    file_id BINARY(16) NOT NULL,
    data    LONGBLOB   NOT NULL,
    PRIMARY KEY (file_id),
    CONSTRAINT fk_contents_file
        FOREIGN KEY (file_id) REFERENCES stored_files (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- users
-- status: INACTIVE (în așteptare), ACTIVE, DELETED (anonimizat)
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id                      BIGINT       NOT NULL AUTO_INCREMENT,
    username                VARCHAR(50)  NOT NULL,
    password                VARCHAR(100) NOT NULL,            -- hash BCrypt
    first_name              VARCHAR(80)  NOT NULL,
    last_name               VARCHAR(80)  NOT NULL,
    email                   VARCHAR(120) NOT NULL,
    phone                   VARCHAR(20)  NOT NULL,
    role                    VARCHAR(20)  NOT NULL DEFAULT 'USER',
    status                  VARCHAR(20)  NOT NULL DEFAULT 'INACTIVE',
    email_verified          BOOLEAN      NOT NULL DEFAULT FALSE,
    verification_code       VARCHAR(10)  NULL,
    verification_expires_at DATETIME     NULL,
    verification_attempts   INT          NOT NULL DEFAULT 0,
    id_document_id          BINARY(16)   NULL,
    avatar_id               BINARY(16)   NULL,                -- poză de profil
    banner_id               BINARY(16)   NULL,                -- banner de profil
    version                 BIGINT       NOT NULL DEFAULT 0,  -- optimistic locking
    created_at              DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                         ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_users_username    UNIQUE (username),
    CONSTRAINT uk_users_email       UNIQUE (email),
    CONSTRAINT uk_users_id_document UNIQUE (id_document_id),   -- un fișier = un utilizator
    CONSTRAINT uk_users_avatar      UNIQUE (avatar_id),
    CONSTRAINT uk_users_banner      UNIQUE (banner_id),
    KEY idx_users_status_created (status, created_at),         -- conturi în așteptare, cele mai vechi întâi
    KEY idx_users_name (last_name, first_name),                -- căutare/sortare în admin
    CONSTRAINT ck_users_role   CHECK (role   IN ('USER', 'ADMIN')),
    CONSTRAINT ck_users_status CHECK (status IN ('INACTIVE', 'ACTIVE', 'DELETED')),
    CONSTRAINT fk_users_id_document FOREIGN KEY (id_document_id)
        REFERENCES stored_files (id) ON DELETE RESTRICT,
    CONSTRAINT fk_users_avatar FOREIGN KEY (avatar_id)
        REFERENCES stored_files (id) ON DELETE SET NULL,
    CONSTRAINT fk_users_banner FOREIGN KEY (banner_id)
        REFERENCES stored_files (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- categories, publishers, authors
-- ---------------------------------------------------------------------
CREATE TABLE categories (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(80)  NOT NULL,
    description VARCHAR(255) NULL,
    banner_image_id BINARY(16) NULL,                -- bannerul paginii categoriei
    PRIMARY KEY (id),
    CONSTRAINT uk_categories_name UNIQUE (name),
    CONSTRAINT fk_categories_banner FOREIGN KEY (banner_image_id)
        REFERENCES stored_files (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE publishers (
    id   BIGINT       NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_publishers_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE authors (
    id   BIGINT       NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_authors_name UNIQUE (name),
    FULLTEXT KEY ft_authors_name (name)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- books
-- ---------------------------------------------------------------------
CREATE TABLE books (
    id               BIGINT        NOT NULL AUTO_INCREMENT,
    title            VARCHAR(200)  NOT NULL,
    isbn             VARCHAR(17)   NULL,
    publisher_id     BIGINT        NULL,
    collection_name  VARCHAR(150)  NULL,
    edition          VARCHAR(30)   NULL,
    translator       VARCHAR(150)  NULL,
    pages            SMALLINT UNSIGNED NULL,
    format           VARCHAR(30)   NULL,
    cover_type       VARCHAR(20)   NOT NULL DEFAULT 'PAPERBACK',
    publication_year SMALLINT      NULL,
    description      TEXT          NULL,
    total_copies     INT           NOT NULL DEFAULT 1,
    available_copies INT           NOT NULL DEFAULT 1,
    category_id      BIGINT        NOT NULL,
    pdf_file_id      BINARY(16)    NULL,
    cover_image_id   BINARY(16)    NULL,       -- copertă, dimensiune mare (pagina cărții)
    thumbnail_id     BINARY(16)    NULL,       -- miniatură mică (lista din catalog)
    version          BIGINT        NOT NULL DEFAULT 0,
    created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                   ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_books_isbn      UNIQUE (isbn),               -- NULL-urile se pot repeta
    CONSTRAINT uk_books_pdf       UNIQUE (pdf_file_id),
    CONSTRAINT uk_books_cover     UNIQUE (cover_image_id),
    CONSTRAINT uk_books_thumbnail UNIQUE (thumbnail_id),
    KEY idx_books_title          (title),                      -- ORDER BY title, LIKE 'abc%'
    KEY idx_books_category_title (category_id, title),         -- filtrare pe categorie + sortare
    KEY idx_books_publisher      (publisher_id),
    KEY idx_books_year           (publication_year),
    FULLTEXT KEY ft_books_search (title, description),         -- căutare pe cuvinte
    CONSTRAINT ck_books_cover  CHECK (cover_type IN ('PAPERBACK', 'HARDCOVER')),
    CONSTRAINT ck_books_pages  CHECK (pages IS NULL OR pages > 0),
    CONSTRAINT ck_books_year   CHECK (publication_year IS NULL
                                      OR publication_year BETWEEN 1400 AND 2100),
    CONSTRAINT ck_books_copies CHECK (total_copies >= 0
                                      AND available_copies >= 0
                                      AND available_copies <= total_copies),
    CONSTRAINT fk_books_category  FOREIGN KEY (category_id)
        REFERENCES categories (id) ON DELETE RESTRICT,
    CONSTRAINT fk_books_publisher FOREIGN KEY (publisher_id)
        REFERENCES publishers (id) ON DELETE SET NULL,
    CONSTRAINT fk_books_pdf       FOREIGN KEY (pdf_file_id)
        REFERENCES stored_files (id) ON DELETE SET NULL,
    CONSTRAINT fk_books_cover     FOREIGN KEY (cover_image_id)
        REFERENCES stored_files (id) ON DELETE SET NULL,
    CONSTRAINT fk_books_thumbnail FOREIGN KEY (thumbnail_id)
        REFERENCES stored_files (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- legătura N:M carte - autor (position = ordinea autorilor pe copertă)
CREATE TABLE book_authors (
    book_id   BIGINT   NOT NULL,
    author_id BIGINT   NOT NULL,
    position  TINYINT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (book_id, author_id),
    KEY idx_book_authors_author (author_id, book_id),          -- „cărțile unui autor"
    CONSTRAINT fk_ba_book   FOREIGN KEY (book_id)
        REFERENCES books (id) ON DELETE CASCADE,
    CONSTRAINT fk_ba_author FOREIGN KEY (author_id)
        REFERENCES authors (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- loans
-- active_book_id = book_id cât timp împrumutul nu e returnat, altfel NULL.
-- Indexul unic (user_id, active_book_id) interzice, la nivel de bază de
-- date, două împrumuturi active ale aceleiași cărți pentru același utilizator.
-- (În JPA: @Column(insertable = false, updatable = false) sau coloana se omite din entitate.)
-- ---------------------------------------------------------------------
CREATE TABLE loans (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    user_id         BIGINT        NOT NULL,
    book_id         BIGINT        NOT NULL,
    loan_date       DATE          NOT NULL,
    due_date        DATE          NOT NULL,
    return_date     DATE          NULL,                -- NULL = încă neîntoarsă
    penalty_per_day DECIMAL(8,2)  NOT NULL DEFAULT 50.00,
    penalty_paid_at     DATETIME      NULL,            -- NULL = penalizare neachitată
    penalty_paid_amount DECIMAL(8,2)  NULL,
    payment_method      VARCHAR(10)   NULL,            -- CASH / CARD
    reminder_sent   BOOLEAN       NOT NULL DEFAULT FALSE,
    reminder_sent_at DATETIME     NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    active_book_id  BIGINT GENERATED ALWAYS AS
                        (IF(return_date IS NULL, book_id, NULL)) STORED,
    PRIMARY KEY (id),
    CONSTRAINT uk_loans_active_book UNIQUE (user_id, active_book_id),
    KEY idx_loans_user_return (user_id, return_date),          -- „împrumuturile mele", număr active
    KEY idx_loans_book_return (book_id, return_date),          -- împrumuturi active ale unei cărți
    KEY idx_loans_return_due  (return_date, due_date),         -- ecranul „împrumuturi active / depășite"
    KEY idx_loans_reminder    (due_date, return_date, reminder_sent),  -- jobul de reamintiri
    CONSTRAINT ck_loans_dates   CHECK (due_date >= loan_date),
    CONSTRAINT ck_loans_return  CHECK (return_date IS NULL OR return_date >= loan_date),
    CONSTRAINT ck_loans_penalty CHECK (penalty_per_day >= 0),
    CONSTRAINT fk_loans_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_loans_book FOREIGN KEY (book_id)
        REFERENCES books (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Vedere pentru rapoarte: starea și penalizarea calculate de baza de date
-- ---------------------------------------------------------------------
-- loan_requests
-- Cererea de împrumut a unui membru, decisă de administrator. pending_key =
-- 'user_id-book_id' cât timp cererea e PENDING, altfel NULL; UNIQUE interzice
-- două cereri în așteptare ale aceluiași membru pentru aceeași carte.
-- ---------------------------------------------------------------------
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
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
CREATE VIEW v_loans_overview AS
SELECT  l.id,
        l.user_id,
        u.username,
        l.book_id,
        b.title,
        l.loan_date,
        l.due_date,
        l.return_date,
        CASE WHEN l.return_date IS NOT NULL THEN 'RETURNED'
             WHEN l.due_date < CURRENT_DATE  THEN 'OVERDUE'
             ELSE 'ACTIVE' END                                    AS status,
        GREATEST(DATEDIFF(COALESCE(l.return_date, CURRENT_DATE), l.due_date), 0) AS days_late,
        GREATEST(DATEDIFF(COALESCE(l.return_date, CURRENT_DATE), l.due_date), 0)
            * l.penalty_per_day                                   AS penalty
FROM loans l
JOIN users u ON u.id = l.user_id
JOIN books b ON b.id = l.book_id;

-- =====================================================================
-- Date de test (opțional) - șterge secțiunea dacă nu o vrei
-- =====================================================================
INSERT INTO categories (name, description) VALUES
    ('Literatură română', 'Romane, povestiri și poezie de autori români'),
    ('Informatică',       'Programare, baze de date, rețele'),
    ('Science fiction',   'SF și fantasy');

INSERT INTO publishers (name) VALUES ('Litera'), ('Prentice Hall'), ('Nemira');

INSERT INTO authors (name) VALUES
    ('George Călinescu'), ('Robert C. Martin'), ('Frank Herbert');

INSERT INTO books
    (title, isbn, publisher_id, pages, cover_type, publication_year,
     description, total_copies, available_copies, category_id)
VALUES
    ('Enigma Otiliei', '9786063300011', 1, 480, 'PAPERBACK', 2018,
     'Roman realist interbelic.', 3, 3, 1),
    ('Clean Code', '9780132350884', 2, 464, 'PAPERBACK', 2008,
     'Ghid de scriere a codului curat.', 2, 2, 2),
    ('Dune', '9786064300017', 3, 704, 'HARDCOVER', 2020,
     'Roman SF clasic.', 2, 2, 3);

INSERT INTO book_authors (book_id, author_id, position) VALUES (1, 1, 1), (2, 2, 1), (3, 3, 1);

-- =====================================================================
-- Interogări tipice și indexul care le servește
-- (verifică cu EXPLAIN dacă folosești indexul așteptat)
-- =====================================================================
-- 1. Catalog paginat, sortat după titlu, cu miniatură (fără BLOB-uri):
--      SELECT id, title, thumbnail_id, available_copies
--      FROM books ORDER BY title LIMIT 20 OFFSET 0;            -- idx_books_title
-- 2. Filtrare pe categorie:
--      ... WHERE category_id = ? ORDER BY title LIMIT 20;       -- idx_books_category_title
-- 3. Căutare pe cuvinte:
--      ... WHERE MATCH(title, description) AGAINST ('dune' IN NATURAL LANGUAGE MODE);   -- ft_books_search
-- 4. Cărțile unui autor:
--      SELECT book_id FROM book_authors WHERE author_id = ?;     -- idx_book_authors_author
-- 5. Împrumuturile active ale unui utilizator (și numărul lor, max 5):
--      ... WHERE user_id = ? AND return_date IS NULL;            -- idx_loans_user_return
-- 6. Ecranul administratorului, împrumuturi active (nereturnate):
--      ... WHERE return_date IS NULL ORDER BY due_date;          -- idx_loans_return_due
-- 7. Jobul de reamintiri (scadență mâine, neanunțate):
--      ... WHERE due_date = CURRENT_DATE + INTERVAL 1 DAY
--          AND return_date IS NULL AND reminder_sent = FALSE;    -- idx_loans_reminder
-- 8. Conturi în așteptare, cele mai vechi întâi:
--      ... WHERE status = 'INACTIVE' ORDER BY created_at;        -- idx_users_status_created
-- 9. Alocare împrumut (în tranzacție):
--      SELECT * FROM books WHERE id = ? FOR UPDATE;              -- cheia primară
--      -- apoi: INSERT în loans + UPDATE books SET available_copies = available_copies - 1
-- 10. Imaginea unei cărți, la cerere (ETag + Cache-Control în API):
--      SELECT data FROM file_contents WHERE file_id = ?;         -- cheia primară

-- =====================================================================
-- Rețeaua de biblioteci: libraries, stoc pe bibliotecă, rolul LIBRARIAN
-- (aceeași definiție ca în SchemaPatch, care o aplică automat pe o bază existentă)
-- =====================================================================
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
) ENGINE=InnoDB;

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
) ENGINE=InnoDB;

ALTER TABLE users ADD COLUMN library_id BIGINT NULL;
ALTER TABLE users ADD CONSTRAINT fk_users_library FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE SET NULL;
ALTER TABLE loans ADD COLUMN library_id BIGINT NULL;
ALTER TABLE loans ADD CONSTRAINT fk_loans_library FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE SET NULL;
ALTER TABLE loan_requests ADD COLUMN library_id BIGINT NULL;
ALTER TABLE loan_requests ADD CONSTRAINT fk_loan_requests_library FOREIGN KEY (library_id) REFERENCES libraries (id) ON DELETE SET NULL;
ALTER TABLE users DROP CHECK ck_users_role;
ALTER TABLE users ADD CONSTRAINT ck_users_role CHECK (role IN ('USER', 'LIBRARIAN', 'ADMIN'));

INSERT INTO libraries (name, city, address, latitude, longitude, phone, opening_hours) VALUES ('BiblioTech București – Centru', 'București', 'Bd. Regina Elisabeta 30', 44.434400, 26.096400, '021 300 00 01', 'L–V 9:00–19:00, S 10:00–14:00'), ('BiblioTech București – Politehnica', 'București', 'Splaiul Independenței 313', 44.435500, 26.047500, '021 300 00 02', 'L–V 8:00–20:00'), ('BiblioTech Cluj-Napoca', 'Cluj-Napoca', 'Str. Memorandumului 21', 46.769400, 23.589900, '0264 300 003', 'L–V 9:00–18:00, S 9:00–13:00'), ('BiblioTech Iași', 'Iași', 'Bd. Ștefan cel Mare 12', 47.158500, 27.586700, '0232 300 004', 'L–V 9:00–18:00'), ('BiblioTech Timișoara', 'Timișoara', 'Piața Victoriei 2', 45.753700, 21.225800, '0256 300 005', 'L–V 9:00–18:00, S 10:00–14:00'), ('BiblioTech Brașov', 'Brașov', 'Str. Republicii 24', 45.641800, 25.589000, '0268 300 006', 'L–V 9:00–17:00');
INSERT INTO library_books (library_id, book_id, total_copies, available_copies) SELECT 1, id, total_copies, available_copies FROM books;
INSERT INTO library_books (library_id, book_id, total_copies, available_copies) SELECT l.id, b.id, 1 + MOD(b.id + l.id, 3), 1 + MOD(b.id + l.id, 3) FROM libraries l JOIN books b WHERE l.id > 1 AND MOD(b.id + l.id, 4) <> 0;
UPDATE books b SET total_copies = (SELECT COALESCE(SUM(lb.total_copies), 0) FROM library_books lb WHERE lb.book_id = b.id), available_copies = (SELECT COALESCE(SUM(lb.available_copies), 0) FROM library_books lb WHERE lb.book_id = b.id);
UPDATE loans SET library_id = 1 WHERE library_id IS NULL;
UPDATE loan_requests SET library_id = 1 WHERE library_id IS NULL;

-- =====================================================================
-- Recenzii (1-5 stele + comentariu, cu scor de sentiment) și progres de citire în PDF
-- =====================================================================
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
) ENGINE=InnoDB;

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
) ENGINE=InnoDB;

-- culoarea de accent aleasa de utilizator
ALTER TABLE users ADD COLUMN accent_color VARCHAR(7) NULL;

-- Adresa membrilor si biblioteca cea mai apropiata
ALTER TABLE users ADD COLUMN address VARCHAR(255) NULL;
ALTER TABLE users ADD COLUMN street VARCHAR(150) NULL;
ALTER TABLE users ADD COLUMN street_number VARCHAR(20) NULL;
ALTER TABLE users ADD COLUMN city VARCHAR(80) NULL;
ALTER TABLE users ADD COLUMN county VARCHAR(60) NULL;
ALTER TABLE users ADD COLUMN latitude DECIMAL(9,6) NULL;
ALTER TABLE users ADD COLUMN longitude DECIMAL(9,6) NULL;
ALTER TABLE users ADD COLUMN home_library_id BIGINT NULL;
ALTER TABLE users ADD CONSTRAINT fk_users_home_library FOREIGN KEY (home_library_id) REFERENCES libraries (id) ON DELETE SET NULL;

-- Programari pentru returnarea cartilor
CREATE TABLE return_appointments (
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
) ENGINE=InnoDB;

-- Ziua si ora de ridicare alese la cererea de imprumut
ALTER TABLE loan_requests ADD COLUMN pickup_at DATETIME NULL;

-- Fisa de lectura (V2__fisa_de_lectura.sql): notite personale despre o carte
CREATE TABLE IF NOT EXISTS reading_sheets (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    user_id         BIGINT        NOT NULL,
    book_id         BIGINT        NOT NULL,
    favourite_quote VARCHAR(500)  NULL,
    quote_page      INT           NULL,
    notes           VARCHAR(4000) NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_reading_sheets UNIQUE (user_id, book_id),
    CONSTRAINT ck_reading_sheets_page CHECK (quote_page IS NULL OR quote_page >= 1),
    CONSTRAINT ck_reading_sheets_content CHECK (favourite_quote IS NOT NULL OR notes IS NOT NULL),
    CONSTRAINT fk_sheets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_sheets_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE
) ENGINE=InnoDB;
