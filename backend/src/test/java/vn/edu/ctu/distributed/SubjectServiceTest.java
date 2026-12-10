package vn.edu.ctu.distributed;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.service.SubjectService;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class SubjectServiceTest {

    private CourseRepository courseRepository;
    private DepartmentRepository departmentRepository;
    private SubjectService subjectService;

    @BeforeEach
    void setUp() {
        courseRepository = mock(CourseRepository.class);
        departmentRepository = mock(DepartmentRepository.class);
        subjectService = new SubjectService(courseRepository, departmentRepository);
    }

    @Test
    void createSubject_persistsHocPhanRow() {
        Department dept = new Department();
        dept.setDeptId(1);
        dept.setDeptName("CNTT");
        when(departmentRepository.findById(1)).thenReturn(Optional.of(dept));
        when(courseRepository.existsById("CS403")).thenReturn(false);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        SubjectResponse created = subjectService.createSubject(new CreateSubjectRequest(
                "CS403", "Hệ phân tán", 3, 1, 40, 60, null
        ));

        assertEquals("CS403", created.subjectCode());
        assertEquals("CS403", created.courseCode());
        assertEquals("Hệ phân tán", created.subjectName());
        assertEquals(SubjectService.CATALOG_SEMESTER, "DANH_MUC");
        verify(courseRepository, times(1)).save(any(Course.class));
    }

    @Test
    void listActiveSubjects_readsFromHocPhan() {
        Department dept = new Department();
        dept.setDeptId(1);
        dept.setDeptName("CNTT");
        Course c = new Course();
        c.setCourseId("CS101");
        c.setCourseName("Lập trình");
        c.setCredits(3);
        c.setDepartment(dept);
        c.setSemester("HK1");
        when(courseRepository.searchCourses(eq(null), eq(null), eq(null))).thenReturn(List.of(c));

        var list = subjectService.listActiveSubjects(null, null);
        assertEquals(1, list.items().size());
        assertEquals("CS101", list.items().get(0).courseCode());
    }

    @Test
    void updateSubject_updatesHocPhan() {
        Department dept = new Department();
        dept.setDeptId(2);
        dept.setDeptName("Toán");
        Course existing = new Course();
        existing.setCourseId("CS403");
        existing.setCourseName("Old");
        existing.setCredits(3);
        existing.setSemester("HK1");
        when(courseRepository.findById("CS403")).thenReturn(Optional.of(existing));
        when(departmentRepository.findById(2)).thenReturn(Optional.of(dept));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        SubjectResponse updated = subjectService.updateSubject(
                "CS403",
                new UpdateSubjectRequest("New name", 2, 30, 70, null)
        );

        assertEquals("New name", updated.subjectName());
        assertEquals(2, updated.deptId());
        verify(courseRepository, times(1)).save(existing);
    }
}
