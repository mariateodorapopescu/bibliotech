package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.AppointmentStatus;
import ro.bibliotech.entity.ReturnAppointment;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReturnAppointmentRepository extends JpaRepository<ReturnAppointment, Long> {

    String FETCH = "select a from ReturnAppointment a join fetch a.loan l join fetch l.book join fetch a.user "
            + "join fetch a.library ";

    @Query(FETCH + "where a.user.id = :userId order by a.scheduledAt desc")
    List<ReturnAppointment> findByUser(@Param("userId") Long userId);

    /** Programarile bibliotecii (toate bibliotecile daca libraryId e null) incepand de la un moment, fara cele anulate. */
    @Query(FETCH + "where (:libraryId is null or a.library.id = :libraryId) and a.scheduledAt >= :from "
            + "and a.status <> :cancelled order by a.scheduledAt")
    List<ReturnAppointment> findForStaff(@Param("libraryId") Long libraryId, @Param("from") LocalDateTime from,
                                         @Param("cancelled") AppointmentStatus cancelled);

    @Query("select count(a) from ReturnAppointment a where (:libraryId is null or a.library.id = :libraryId) "
            + "and a.status = :status")
    long countByStatus(@Param("libraryId") Long libraryId, @Param("status") AppointmentStatus status);

    List<ReturnAppointment> findByLoanIdAndStatusIn(Long loanId, Collection<AppointmentStatus> statuses);

    List<ReturnAppointment> findByLibraryIdAndStatusInAndScheduledAtBetween(Long libraryId,
                                                                          Collection<AppointmentStatus> statuses,
                                                                          LocalDateTime from, LocalDateTime to);

    /** Cand bibliotecarul primeste cartea, programarea ei activa se inchide singura. */
    @Modifying(flushAutomatically = true)
    @Query("update ReturnAppointment a set a.status = :done where a.loan.id = :loanId and a.status in :active")
    int completeForLoan(@Param("loanId") Long loanId, @Param("active") Collection<AppointmentStatus> active,
                        @Param("done") AppointmentStatus done);
}
