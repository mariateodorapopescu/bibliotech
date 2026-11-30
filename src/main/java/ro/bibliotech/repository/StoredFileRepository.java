package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.StoredFile;

import java.util.UUID;

public interface StoredFileRepository extends JpaRepository<StoredFile, UUID> {
}
