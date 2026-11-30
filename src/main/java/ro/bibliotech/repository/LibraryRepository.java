package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.Library;

import java.util.List;

public interface LibraryRepository extends JpaRepository<Library, Long> {

    List<Library> findAllByOrderByCityAscNameAsc();

    boolean existsByName(String name);
}
