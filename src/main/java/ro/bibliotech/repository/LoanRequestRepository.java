package ro.bibliotech.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.LoanRequest;
import ro.bibliotech.entity.RequestStatus;

import java.util.List;

public interface LoanRequestRepository extends JpaRepository<LoanRequest, Long> {

    boolean existsByUserIdAndBookIdAndStatus(Long userId, Long bookId, RequestStatus status);

    long countByLibraryIdAndPickupAtAndStatusIn(Long libraryId, java.time.LocalDateTime pickupAt,
                                                java.util.Collection<RequestStatus> statuses);

    java.util.List<LoanRequest> findByLibraryIdAndPickupAtBetweenAndStatusIn(Long libraryId, java.time.LocalDateTime from,
                                                                             java.time.LocalDateTime to,
                                                                             java.util.Collection<RequestStatus> statuses);

    long countByStatus(RequestStatus status);

    @Query("select count(r) from LoanRequest r where r.status = :status and (:libraryId is null or r.library.id = :libraryId)")
    long countByStatusInLibrary(@Param("status") RequestStatus status, @Param("libraryId") Long libraryId);

    boolean existsByLibraryId(Long libraryId);

    @Query("select r from LoanRequest r join fetch r.user join fetch r.book left join fetch r.library where r.user.id = :userId order by r.createdAt desc, r.id desc")
    List<LoanRequest> findByUser(@Param("userId") Long userId);

    @Query(value = """
            select r from LoanRequest r join fetch r.user join fetch r.book left join fetch r.library
            where r.status = :status and (:libraryId is null or r.library.id = :libraryId) order by r.createdAt, r.id
            """,
            countQuery = "select count(r) from LoanRequest r where r.status = :status and (:libraryId is null or r.library.id = :libraryId)")
    Page<LoanRequest> findByStatus(@Param("status") RequestStatus status, @Param("libraryId") Long libraryId, Pageable pageable);

    @Query(value = """
            select r from LoanRequest r join fetch r.user join fetch r.book left join fetch r.library
            where (:libraryId is null or r.library.id = :libraryId) order by r.createdAt desc, r.id desc
            """,
            countQuery = "select count(r) from LoanRequest r where (:libraryId is null or r.library.id = :libraryId)")
    Page<LoanRequest> findAllRequests(@Param("libraryId") Long libraryId, Pageable pageable);
}
