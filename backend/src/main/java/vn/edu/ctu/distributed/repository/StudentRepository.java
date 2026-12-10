package vn.edu.ctu.distributed.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.Student;

import java.util.List;

public interface StudentRepository extends JpaRepository<Student, String> {

    @Override
    @EntityGraph(attributePaths = {"department"})
    List<Student> findAll(Sort sort);

    @Query("""
            SELECT s FROM Student s
            WHERE (:deptId IS NULL OR s.department.deptId = :deptId)
              AND (:status IS NULL OR :status = '' OR s.academicStatus = :status)
              AND (:q IS NULL OR :q = ''
                   OR LOWER(s.studentId) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(s.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(s.department.deptName) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Student> searchStudents(
            @Param("deptId") Integer deptId,
            @Param("status") String status,
            @Param("q") String q,
            Pageable pageable
    );

    long countByAcademicStatus(String academicStatus);

    @Query("SELECT s FROM Student s WHERE s.gpa IS NOT NULL ORDER BY s.gpa DESC")
    List<Student> findAllByOrderByGpaDesc(Pageable pageable);

    @Query("SELECT s FROM Student s WHERE s.department.deptId = :deptId AND s.gpa IS NOT NULL ORDER BY s.gpa DESC")
    List<Student> findByDepartment_DeptIdOrderByGpaDesc(@Param("deptId") Integer deptId, Pageable pageable);

    @Query("SELECT COALESCE(AVG(s.gpa), 0.0) FROM Student s WHERE s.gpa IS NOT NULL")
    Double computeAverageGpa();
}
