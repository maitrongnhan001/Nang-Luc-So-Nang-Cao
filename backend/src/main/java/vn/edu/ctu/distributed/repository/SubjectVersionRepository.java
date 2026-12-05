package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.SubjectVersion;

import java.util.List;
import java.util.Optional;

public interface SubjectVersionRepository extends JpaRepository<SubjectVersion, Long> {

    @EntityGraph(attributePaths = {"subject", "department"})
    @Query("""
            SELECT v FROM SubjectVersion v
            WHERE v.active = true
              AND (:deptId IS NULL OR v.department.deptId = :deptId)
              AND (:q IS NULL OR :q = ''
                   OR LOWER(v.subject.subjectCode) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(v.courseCode) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(v.subjectName) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY v.subject.subjectCode ASC
            """)
    List<SubjectVersion> findActiveVersions(@Param("deptId") Integer deptId, @Param("q") String q);

    @EntityGraph(attributePaths = {"subject", "department"})
    List<SubjectVersion> findBySubject_SubjectCodeOrderByVersionDesc(String subjectCode);

    @EntityGraph(attributePaths = {"subject", "department"})
    Optional<SubjectVersion> findBySubject_SubjectCodeAndActiveTrue(String subjectCode);

    boolean existsByCourseCode(String courseCode);
}
