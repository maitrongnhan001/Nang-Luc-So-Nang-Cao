package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.Teacher;

import java.util.List;

public interface TeacherRepository extends JpaRepository<Teacher, Long> {

    boolean existsByFullNameIgnoreCase(String fullName);

    @Query("""
            SELECT t FROM Teacher t
            WHERE (:deptId IS NULL OR t.deptId = :deptId)
              AND (:q IS NULL OR :q = ''
                   OR LOWER(t.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(COALESCE(t.email, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(COALESCE(t.degree, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY t.fullName ASC
            """)
    List<Teacher> search(@Param("q") String q, @Param("deptId") Integer deptId);
}
