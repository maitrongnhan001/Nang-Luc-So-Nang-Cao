package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;

import java.util.List;

public interface EnrollmentGradeRepository extends JpaRepository<EnrollmentGrade, Long> {

    @Override
    @EntityGraph(attributePaths = {
            "student", "student.department",
            "course", "course.department", "course.offerings", "course.offerings.academicSemester"
    })
    List<EnrollmentGrade> findAll();

    List<EnrollmentGrade> findByCourse_CourseIdOrderByStudent_StudentIdAsc(String courseId);

    List<EnrollmentGrade> findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(String studentId);
}
