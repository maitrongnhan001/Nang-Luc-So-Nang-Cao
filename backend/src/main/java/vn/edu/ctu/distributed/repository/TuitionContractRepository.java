package vn.edu.ctu.distributed.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.TuitionContract;

import java.util.List;

public interface TuitionContractRepository extends JpaRepository<TuitionContract, Long> {

    @Override
    @EntityGraph(attributePaths = {"student", "student.department"})
    List<TuitionContract> findAll(Sort sort);

    @Query("""
            SELECT c FROM TuitionContract c
            WHERE (:semester IS NULL OR :semester = '' OR c.semester LIKE CONCAT('%', :semester, '%'))
              AND (:deptId IS NULL OR c.student.department.deptId = :deptId)
              AND (:paymentStatus IS NULL OR :paymentStatus = '' OR c.paymentStatus = :paymentStatus)
              AND (:q IS NULL OR :q = ''
                   OR LOWER(c.contractCode) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.student.studentId) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.student.fullName) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<TuitionContract> searchContracts(
            @Param("semester") String semester,
            @Param("deptId") Integer deptId,
            @Param("paymentStatus") String paymentStatus,
            @Param("q") String q,
            Pageable pageable
    );

    @Override
    @EntityGraph(attributePaths = {"student", "student.department"})
    List<TuitionContract> findAll();

    java.util.Optional<TuitionContract> findByStudent_StudentIdAndSemester(String studentId, String semester);

    List<TuitionContract> findByStudent_StudentId(String studentId);
}
