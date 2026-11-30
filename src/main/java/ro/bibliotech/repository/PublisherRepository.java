package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.Publisher;

import java.util.Optional;

public interface PublisherRepository extends JpaRepository<Publisher, Long> {

    Optional<Publisher> findByName(String name);
}
