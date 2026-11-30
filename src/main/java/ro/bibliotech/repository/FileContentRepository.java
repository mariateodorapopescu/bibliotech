package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.FileContent;

import java.util.UUID;

public interface FileContentRepository extends JpaRepository<FileContent, UUID> {
}
