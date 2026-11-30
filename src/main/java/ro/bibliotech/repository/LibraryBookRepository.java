package ro.bibliotech.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.LibraryBook;

import java.util.List;
import java.util.Optional;

public interface LibraryBookRepository extends JpaRepository<LibraryBook, Long> {

    /** SELECT ... FOR UPDATE pe stocul unei carti dintr-o biblioteca (alocare / returnare / schimbare de stoc). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select lb from LibraryBook lb where lb.library.id = :libraryId and lb.book.id = :bookId")
    Optional<LibraryBook> findForUpdate(@Param("libraryId") Long libraryId, @Param("bookId") Long bookId);

    Optional<LibraryBook> findByLibraryIdAndBookId(Long libraryId, Long bookId);

    /** Bibliotecile care au cartea (cu cel putin un exemplar in stoc). */
    @Query("select lb from LibraryBook lb join fetch lb.library join fetch lb.book where lb.book.id = :bookId and lb.totalCopies > 0")
    List<LibraryBook> findByBook(@Param("bookId") Long bookId);

    @Query("select lb from LibraryBook lb join fetch lb.library join fetch lb.book b where lb.library.id = :libraryId order by b.title")
    List<LibraryBook> findByLibrary(@Param("libraryId") Long libraryId);

    @Query("select coalesce(sum(lb.totalCopies), 0) from LibraryBook lb where lb.book.id = :bookId")
    long sumTotal(@Param("bookId") Long bookId);

    @Query("select coalesce(sum(lb.availableCopies), 0) from LibraryBook lb where lb.book.id = :bookId")
    long sumAvailable(@Param("bookId") Long bookId);

    @Modifying
    @Query("delete from LibraryBook lb where lb.library.id = :libraryId")
    void deleteByLibrary(@Param("libraryId") Long libraryId);
}
