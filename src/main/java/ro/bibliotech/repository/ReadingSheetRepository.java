package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.ReadingSheet;

import java.util.List;
import java.util.Optional;

public interface ReadingSheetRepository extends JpaRepository<ReadingSheet, Long> {

    Optional<ReadingSheet> findByUserIdAndBookId(Long userId, Long bookId);

    /** Fisele unui membru, cele mai recent modificate primele; cartea si categoria se aduc din acelasi SELECT. */
    @Query("select s from ReadingSheet s join fetch s.book b join fetch b.category where s.user.id = :userId order by s.updatedAt desc")
    List<ReadingSheet> findByUser(@Param("userId") Long userId);
}
