package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.AppUser;

import java.util.List;
import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    long countByRoleIgnoreCaseAndStatusIgnoreCase(String role, String status);

    @Query("""
            SELECT u FROM AppUser u
            WHERE (:status IS NULL OR :status = '' OR UPPER(u.status) = UPPER(:status))
              AND (:q IS NULL OR :q = ''
                   OR LOWER(u.username) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(COALESCE(u.email, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY u.id ASC
            """)
    List<AppUser> search(@Param("q") String q, @Param("status") String status);
}
