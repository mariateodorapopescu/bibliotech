package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.ReadingProgress;

import java.util.Optional;

public interface ReadingProgressRepository extends JpaRepository<ReadingProgress, Long> {
    Optional<ReadingProgress> findByUserIdAndBookId(Long userId, Long bookId);

    @org.springframework.data.jpa.repository.Query("select p from ReadingProgress p join fetch p.book where p.user.id = :userId")
    java.util.List<ReadingProgress> findByUser(@org.springframework.data.repository.query.Param("userId") Long userId);
}
