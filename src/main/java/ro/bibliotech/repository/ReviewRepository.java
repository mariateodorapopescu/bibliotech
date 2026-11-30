package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.Review;

import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    @Query("select r from Review r join fetch r.user where r.book.id = :bookId order by r.createdAt desc")
    List<Review> findByBook(@Param("bookId") Long bookId);

    @Query("select r from Review r join fetch r.book b where r.user.id = :userId order by r.updatedAt desc")
    List<Review> findByUser(@Param("userId") Long userId);

    Optional<Review> findByUserIdAndBookId(Long userId, Long bookId);

    /** (bookId, medie, numar) pentru toate cartile cu recenzii. */
    @Query("select r.book.id, avg(r.rating), count(r) from Review r group by r.book.id")
    List<Object[]> averages();

    /** (userId, bookId, nota) pentru recomandari. */
    @Query("select r.user.id, r.book.id, r.rating from Review r")
    List<Object[]> allRatings();
}
