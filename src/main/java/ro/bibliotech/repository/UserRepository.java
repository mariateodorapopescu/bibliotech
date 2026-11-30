package ro.bibliotech.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.bibliotech.entity.User;
import ro.bibliotech.entity.UserStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.bibliotech.entity.Role;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    /** Cate conturi au un anumit domeniu de email (folosit de seeder-ul de demonstratie ca sa ruleze o singura data). */
    long countByEmailEndingWith(String suffix);

    Optional<User> findByEmail(String email);

    /** Autentificare cu username SAU email (usernameul nu poate contine @, deci nu exista ambiguitate). */
    default Optional<User> findByLogin(String login) {
        String l = login == null ? "" : login.trim();
        return l.contains("@") ? findByEmail(l.toLowerCase()) : findByUsername(l);
    }

    /** Conturi in asteptare, cele mai vechi primele (index idx_users_status_created). */
    List<User> findByStatusOrderByCreatedAtAsc(UserStatus status);

    /** Membrii cu coordonate (pentru reatribuirea bibliotecii celei mai apropiate). */
    List<User> findByLatitudeIsNotNullAndLongitudeIsNotNull();

    /** Lista de administrare, paginata, cu cautare dupa nume, username sau email. pattern e deja in litere mici, ex. %ana%. */
    @Query("""
            select u from User u
            where u.status = :status and u.role in :roles
              and (lower(u.username) like :pattern or lower(u.email) like :pattern
                   or lower(u.firstName) like :pattern or lower(u.lastName) like :pattern)
            order by u.createdAt asc, u.id asc
            """)
    Page<User> searchForAdmin(@Param("status") UserStatus status, @Param("roles") Collection<Role> roles,
                              @Param("pattern") String pattern, Pageable pageable);

    boolean existsByLibraryId(Long libraryId);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("update User u set u.homeLibrary = null where u.homeLibrary.id = :id")
    void clearHomeLibrary(@org.springframework.data.repository.query.Param("id") Long id);

    List<User> findByRoleOrderByLastNameAscFirstNameAsc(ro.bibliotech.entity.Role role);
}
