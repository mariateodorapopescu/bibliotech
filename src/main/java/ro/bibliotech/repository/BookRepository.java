package ro.bibliotech.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.Book;

import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long> {

    boolean existsByCategoryId(Long categoryId);

    /** Toate cartile, cu categoria si autorii, pentru sistemul de recomandare. */
    @Query("select distinct b from Book b join fetch b.category left join fetch b.authors")
    java.util.List<Book> findAllForRecommendation();

    long countByCategoryId(Long categoryId);

    boolean existsByIsbn(String isbn);

    /**
     * Cautare in catalog, paginata. Textul q se potriveste partial cu titlul, autorul, editura, colectia sau anul aparitiei; q = "" inseamna fara filtru de text; categoryId null = toate categoriile. Filtre optionale: doar cartile cu exemplare disponibile, doar cele cu PDF, interval de ani (inclusiv).
     * Categoria se aduce cu JOIN FETCH (evita N+1); autorii se incarca in loturi (@BatchSize).
     */
    @Query(value = """
            select distinct b from Book b
              join fetch b.category c
              left join b.authors a
              left join b.publisher p
            where (:categoryId is null or c.id = :categoryId)
              and (:onlyAvailable = false or b.availableCopies > 0)
              and (:onlyPdf = false or b.pdfFile is not null)
              and (:yearFrom is null or b.publicationYear >= :yearFrom)
              and (:yearTo is null or b.publicationYear <= :yearTo)
              and (:q = '' or lower(b.title) like lower(concat('%', :q, '%'))
                           or lower(a.name) like lower(concat('%', :q, '%'))
                           or lower(p.name) like lower(concat('%', :q, '%'))
                           or lower(b.collectionName) like lower(concat('%', :q, '%'))
                           or str(b.publicationYear) like concat('%', :q, '%'))
            """,
            countQuery = """
            select count(distinct b) from Book b
              left join b.authors a
              left join b.publisher p
            where (:categoryId is null or b.category.id = :categoryId)
              and (:onlyAvailable = false or b.availableCopies > 0)
              and (:onlyPdf = false or b.pdfFile is not null)
              and (:yearFrom is null or b.publicationYear >= :yearFrom)
              and (:yearTo is null or b.publicationYear <= :yearTo)
              and (:q = '' or lower(b.title) like lower(concat('%', :q, '%'))
                           or lower(a.name) like lower(concat('%', :q, '%'))
                           or lower(p.name) like lower(concat('%', :q, '%'))
                           or lower(b.collectionName) like lower(concat('%', :q, '%'))
                           or str(b.publicationYear) like concat('%', :q, '%'))
            """)
    Page<Book> search(@Param("q") String q, @Param("categoryId") Long categoryId,
                      @Param("onlyAvailable") boolean onlyAvailable, @Param("onlyPdf") boolean onlyPdf,
                      @Param("yearFrom") Integer yearFrom, @Param("yearTo") Integer yearTo, Pageable pageable);

    /** SELECT ... FOR UPDATE: blocheaza randul cartii cat dureaza tranzactia (alocare / returnare). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Book b where b.id = :id")
    Optional<Book> findByIdForUpdate(@Param("id") Long id);
}
