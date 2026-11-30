-- Fisa de lectura: notitele personale ale unui membru despre o carte (citat preferat + impresii).
-- O singura fisa per (membru, carte), ca la recenzii; se sterge odata cu membrul sau cartea.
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
