package ro.bibliotech.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** Continutul unui fisier, 1:1 cu StoredFile (acelasi id). Se citeste doar la descarcare. */
@Entity
@Table(name = "file_contents")
@Getter
@Setter
public class FileContent {

    @Id
    @Column(name = "file_id")
    private UUID fileId;

    @Lob
    @Column(name = "data", nullable = false, columnDefinition = "LONGBLOB")
    private byte[] data;

    public FileContent() {
    }

    public FileContent(UUID fileId, byte[] data) {
        this.fileId = fileId;
        this.data = data;
    }
}
