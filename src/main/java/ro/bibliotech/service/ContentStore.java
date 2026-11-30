package ro.bibliotech.service;

import java.util.Optional;
import java.util.UUID;

/**
 * Unde stau octetii unui fisier. Metadatele (nume, tip, sha256) raman mereu in MySQL (tabela stored_files);
 * doar CONTINUTUL se muta intre implementari: DbContentStore (MySQL, implicit) sau S3ContentStore (MinIO / Amazon S3).
 * Alegerea: bibliotech.storage.type=db|s3.
 */
public interface ContentStore {

    void put(UUID id, byte[] data, String contentType);

    Optional<byte[]> get(UUID id);

    void delete(UUID id);
}
