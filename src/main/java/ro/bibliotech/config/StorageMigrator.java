package ro.bibliotech.config;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import ro.bibliotech.entity.StoredFile;
import ro.bibliotech.repository.FileContentRepository;
import ro.bibliotech.repository.StoredFileRepository;
import ro.bibliotech.service.ContentStore;

import java.util.List;
import java.util.UUID;

/**
 * Copiaza continutul fisierelor existente din MySQL in S3. Porneste doar cu
 * bibliotech.storage.type=s3 si bibliotech.storage.migrate-on-start=true. Nu sterge nimic din MySQL
 * (copia ramane ca rezerva; o poti goala dupa ce verifici: DELETE FROM file_contents). Se poate rula de mai multe ori.
 */
@Component
@Order(2)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "bibliotech.storage.migrate-on-start", havingValue = "true")
public class StorageMigrator implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StorageMigrator.class);

    private final StoredFileRepository files;
    private final FileContentRepository contents;
    private final ContentStore store;

    @Override
    public void run(ApplicationArguments args) {
        List<StoredFile> all = files.findAll();
        int copied = 0;
        for (StoredFile f : all) {
            UUID id = f.getId();
            var row = contents.findById(id);
            if (row.isPresent()) {
                store.put(id, row.get().getData(), f.getContentType());
                copied++;
            }
        }
        log.info("Migrare fisiere in S3: {} din {} copiate.", copied, all.size());
    }
}
