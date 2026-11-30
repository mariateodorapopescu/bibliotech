package ro.bibliotech.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.Loan;

import java.time.LocalDate;
import java.util.List;

public interface LoanRepository extends JpaRepository<Loan, Long> {

    /** Cate imprumuturi active are un utilizator (idx_loans_user_return). */
    long countByUserIdAndReturnDateIsNull(Long userId);

    boolean existsByUserIdAndBookIdAndReturnDateIsNull(Long userId, Long bookId);

    boolean existsByBookId(Long bookId);

    /** A imprumutat vreodata cartea (activ sau returnat)? Conditie pentru a lasa o recenzie. */
    boolean existsByUserIdAndBookId(Long userId, Long bookId);

    /** (userId, bookId) pentru toate imprumuturile: baza recomandarilor colaborative. */
    @Query("select l.user.id, l.book.id from Loan l")
    List<Object[]> allUserBook();

    boolean existsByUserId(Long userId);

    boolean existsByLibraryId(Long libraryId);

    @Query("select l from Loan l join fetch l.book left join fetch l.library where l.user.id = :userId order by l.loanDate desc, l.id desc")
    List<Loan> findByUser(@Param("userId") Long userId);

    /** libraryId = null: toate bibliotecile (administrator); altfel doar cea a bibliotecarului. */
    @Query(value = """
            select l from Loan l join fetch l.user join fetch l.book left join fetch l.library
            where (:libraryId is null or l.library.id = :libraryId) order by l.id desc
            """,
            countQuery = "select count(l) from Loan l where (:libraryId is null or l.library.id = :libraryId)")
    Page<Loan> findAllLoans(@Param("libraryId") Long libraryId, Pageable pageable);

    /** Active = nereturnate si neexpirate (idx_loans_return_due). */
    @Query(value = """
            select l from Loan l join fetch l.user join fetch l.book left join fetch l.library
            where l.returnDate is null and l.dueDate >= :today
              and (:libraryId is null or l.library.id = :libraryId) order by l.dueDate, l.id
            """,
            countQuery = """
            select count(l) from Loan l where l.returnDate is null and l.dueDate >= :today
              and (:libraryId is null or l.library.id = :libraryId)
            """)
    Page<Loan> findActive(@Param("today") LocalDate today, @Param("libraryId") Long libraryId, Pageable pageable);

    /** Intarziate = nereturnate cu scadenta depasita. */
    @Query(value = """
            select l from Loan l join fetch l.user join fetch l.book left join fetch l.library
            where l.returnDate is null and l.dueDate < :today
              and (:libraryId is null or l.library.id = :libraryId) order by l.dueDate, l.id
            """,
            countQuery = """
            select count(l) from Loan l where l.returnDate is null and l.dueDate < :today
              and (:libraryId is null or l.library.id = :libraryId)
            """)
    Page<Loan> findOverdue(@Param("today") LocalDate today, @Param("libraryId") Long libraryId, Pageable pageable);

    @Query(value = """
            select l from Loan l join fetch l.user join fetch l.book left join fetch l.library
            where l.returnDate is not null and (:libraryId is null or l.library.id = :libraryId)
            order by l.returnDate desc, l.id desc
            """,
            countQuery = """
            select count(l) from Loan l where l.returnDate is not null
              and (:libraryId is null or l.library.id = :libraryId)
            """)
    Page<Loan> findReturned(@Param("libraryId") Long libraryId, Pageable pageable);

    /** Pentru jobul de reamintiri: scadenta data, nereturnate, fara email trimis (idx_loans_reminder). */
    @Query("""
            select l from Loan l join fetch l.user join fetch l.book
            where l.dueDate = :due and l.returnDate is null and l.reminderSent = false
            """)
    List<Loan> findDueForReminder(@Param("due") LocalDate due);
}
