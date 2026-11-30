package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import ro.bibliotech.entity.FileContent;
import ro.bibliotech.repository.FileContentRepository;

import java.util.Optional;
import java.util.UUID;

/** Continutul ca BLOB in MySQL (tabela file_contents). Implicit, nu cere nimic in plus. */
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "bibliotech.storage.type", havingValue = "db", matchIfMissing = true)
public class DbContentStore implements ContentStore {

    private final FileContentRepository contents;

    @Override
    public void put(UUID id, byte[] data, String contentType) {
        contents.save(new FileContent(id, data));
    }

    @Override
    public Optional<byte[]> get(UUID id) {
        return contents.findById(id).map(FileContent::getData);
    }

    @Override
    public void delete(UUID id) {
        // randul din file_contents dispare singur: ON DELETE CASCADE de la stored_files
    }
}
