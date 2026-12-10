package vn.edu.ctu.distributed.repository;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.ctu.distributed.domain.Course;

import java.util.List;

public interface CourseRepository extends JpaRepository<Course, String> {

    @Override
    @EntityGraph(attributePaths = {"department", "subjectVersion", "offerings", "offerings.academicSemester"})
    List<Course> findAll(Sort sort);

    @Query("""
            SELECT c FROM Course c
            WHERE (:semester IS NULL OR :semester = '' OR c.semester LIKE CONCAT('%', :semester, '%'))
              AND (:deptId IS NULL OR c.department.deptId = :deptId)
              AND (:q IS NULL OR :q = ''
                   OR LOWER(c.courseId) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.courseName) LIKE LOWER(CONCAT('%', :q, '%'))
                   OR LOWER(c.lecturerName) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY c.courseId ASC
            """)
    List<Course> searchCourses(
            @Param("semester") String semester,
            @Param("deptId") Integer deptId,
            @Param("q") String q
    );
}
