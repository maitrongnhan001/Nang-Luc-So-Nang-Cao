package vn.edu.ctu.distributed;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.Subject;
import vn.edu.ctu.distributed.domain.SubjectVersion;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.SubjectRepository;
import vn.edu.ctu.distributed.repository.SubjectVersionRepository;
import vn.edu.ctu.distributed.service.SubjectService;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SubjectServiceTest {

    private SubjectRepository subjectRepository;
    private SubjectVersionRepository subjectVersionRepository;
    private DepartmentRepository departmentRepository;
    private CourseRepository courseRepository;
    private SubjectService subjectService;
    private Department dept;

    @BeforeEach
    void setUp() {
        subjectRepository = mock(SubjectRepository.class);
        subjectVersionRepository = mock(SubjectVersionRepository.class);
        departmentRepository = mock(DepartmentRepository.class);
        courseRepository = mock(CourseRepository.class);

        subjectService = new SubjectService(
                subjectRepository,
                subjectVersionRepository,
                departmentRepository,
                courseRepository
        );

        dept = new Department();
        dept.setDeptId(1);
        dept.setDeptCode("CNTT");
        dept.setDeptName("Công nghệ Thông tin");
        when(departmentRepository.findById(1)).thenReturn(Optional.of(dept));
    }

    @Test
    void createSubject_createsSubjectWithInitialCreditsAndWeights() {
        when(subjectRepository.existsById("CS403")).thenReturn(false);
        when(subjectVersionRepository.existsByCourseCode("CS403")).thenReturn(false);
        when(courseRepository.existsById("CS403")).thenReturn(false);
        when(subjectRepository.save(any(Subject.class))).thenAnswer(inv -> inv.getArgument(0));
        when(subjectVersionRepository.save(any(SubjectVersion.class))).thenAnswer(inv -> {
            SubjectVersion v = inv.getArgument(0);
            v.setId(10L);
            v.setCreatedAt(Instant.now());
            return v;
        });

        SubjectResponse res = subjectService.createSubject(new CreateSubjectRequest(
                "cs403",
                "Cơ sở dữ liệu phân tán",
                3,
                1,
                40,
                60,
                "Mô tả ban đầu"
        ));

        assertEquals("CS403", res.subjectCode());
        assertEquals("CS403", res.courseCode());
        assertEquals(1, res.version());
        assertTrue(res.active());
        assertEquals(3, res.credits());
    }

    @Test
    void updateSubject_updatesInPlaceWithoutChangingCreditsOrCreatingNewVersion() {
        Department newDept = new Department();
        newDept.setDeptId(2);
        newDept.setDeptCode("KTPM");
        newDept.setDeptName("Kỹ thuật Phần mềm");
        when(departmentRepository.findById(2)).thenReturn(Optional.of(newDept));

        Subject subject = new Subject();
        subject.setSubjectCode("CS403");
        subject.setCurrentVersion(1);

        SubjectVersion existing = new SubjectVersion();
        existing.setId(10L);
        existing.setSubject(subject);
        existing.setCourseCode("CS403");
        existing.setSubjectName("Cơ sở dữ liệu phân tán");
        existing.setCredits(3);
        existing.setDepartment(dept);
        existing.setMidtermWeight(40);
        existing.setFinalWeight(60);
        existing.setVersion(1);
        existing.setActive(true);
        existing.setCreatedAt(Instant.now());

        when(subjectRepository.findById("CS403")).thenReturn(Optional.of(subject));
        when(subjectVersionRepository.findBySubject_SubjectCodeAndActiveTrue("CS403"))
                .thenReturn(Optional.of(existing));
        when(subjectVersionRepository.save(any(SubjectVersion.class))).thenAnswer(inv -> inv.getArgument(0));
        when(subjectRepository.save(any(Subject.class))).thenAnswer(inv -> inv.getArgument(0));

        SubjectResponse updated = subjectService.updateSubject("CS403", new UpdateSubjectRequest(
                "Cơ sở dữ liệu phân tán (Cập nhật)",
                2,
                30,
                70,
                "Mô tả mới"
        ));

        // Updates existing record in-place, preserving credits, courseCode, version, and active flag
        assertEquals(10L, updated.versionId());
        assertEquals(1, updated.version());
        assertTrue(updated.active());
        assertEquals("CS403", updated.courseCode());
        assertEquals(3, updated.credits());
        assertEquals("Cơ sở dữ liệu phân tán (Cập nhật)", updated.subjectName());
        assertEquals(2, updated.deptId());
        assertEquals("Kỹ thuật Phần mềm", updated.deptName());
        assertEquals(30, updated.midtermWeight());
        assertEquals(70, updated.finalWeight());
        assertEquals("Mô tả mới", updated.description());
        assertEquals(1, subject.getCurrentVersion());
        verify(subjectVersionRepository, times(1)).save(existing);
    }

    @Test
    void createSubject_rejectsInvalidWeights() {
        assertThrows(BusinessRuleException.class, () ->
                subjectService.createSubject(new CreateSubjectRequest(
                        "CS999",
                        "Test",
                        3,
                        1,
                        50,
                        60,
                        null
                ))
        );
    }
}
