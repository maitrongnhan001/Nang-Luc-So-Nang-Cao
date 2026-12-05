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
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectVersionHistoryResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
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
    void createSubject_createsVersion1WithCourseCodeEqualSubjectCode() {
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
                "Phiên bản đầu tiên"
        ));

        assertEquals("CS403", res.subjectCode());
        assertEquals("CS403", res.courseCode());
        assertEquals(1, res.version());
        assertTrue(res.active());
        assertEquals(3, res.credits());
    }

    @Test
    void updateSubject_createsNewImmutableVersionAndNonOverlappingCourseCode() {
        Subject subject = new Subject();
        subject.setSubjectCode("CS403");
        subject.setCurrentVersion(1);

        SubjectVersion v1 = new SubjectVersion();
        v1.setId(10L);
        v1.setSubject(subject);
        v1.setCourseCode("CS403");
        v1.setSubjectName("Cơ sở dữ liệu phân tán");
        v1.setCredits(3);
        v1.setDepartment(dept);
        v1.setMidtermWeight(40);
        v1.setFinalWeight(60);
        v1.setVersion(1);
        v1.setActive(true);
        v1.setCreatedAt(Instant.now());

        when(subjectRepository.findById("CS403")).thenReturn(Optional.of(subject));
        when(subjectVersionRepository.findBySubject_SubjectCodeAndActiveTrue("CS403"))
                .thenReturn(Optional.of(v1));
        when(subjectVersionRepository.existsByCourseCode("CS403_V2")).thenReturn(false);
        when(courseRepository.existsById("CS403_V2")).thenReturn(false);

        List<SubjectVersion> savedVersions = new ArrayList<>();
        when(subjectVersionRepository.save(any(SubjectVersion.class))).thenAnswer(inv -> {
            SubjectVersion sv = inv.getArgument(0);
            if (sv.getId() == null) {
                sv.setId(11L);
                sv.setCreatedAt(Instant.now());
            }
            savedVersions.add(sv);
            return sv;
        });
        when(subjectRepository.save(any(Subject.class))).thenAnswer(inv -> inv.getArgument(0));

        SubjectResponse v2Res = subjectService.updateSubject("CS403", new UpdateSubjectRequest(
                null,
                "Cơ sở dữ liệu phân tán (Mới)",
                4,
                1,
                30,
                70,
                "Tăng lên 4 tín chỉ"
        ));

        // Verify v1 was deactivated but its credits, name, and courseCode stayed untouched
        assertFalse(Boolean.TRUE.equals(v1.getActive()));
        assertEquals(3, v1.getCredits());
        assertEquals("CS403", v1.getCourseCode());
        assertEquals("Cơ sở dữ liệu phân tán", v1.getSubjectName());

        // Verify v2 is a brand-new version with non-overlapping ma_hoc_phan
        assertEquals(2, v2Res.version());
        assertTrue(v2Res.active());
        assertEquals("CS403_V2", v2Res.courseCode());
        assertNotEquals(v1.getCourseCode(), v2Res.courseCode());
        assertEquals(4, v2Res.credits());
        assertEquals(30, v2Res.midtermWeight());
        assertEquals(70, v2Res.finalWeight());
        assertEquals(2, subject.getCurrentVersion());
        assertEquals(2, savedVersions.size());
    }

    @Test
    void updateSubject_rejectsOverlappingCourseCodeInCoursesTable() {
        Subject subject = new Subject();
        subject.setSubjectCode("CS403");
        subject.setCurrentVersion(1);

        SubjectVersion v1 = new SubjectVersion();
        v1.setId(10L);
        v1.setSubject(subject);
        v1.setCourseCode("CS403");
        v1.setDepartment(dept);
        v1.setVersion(1);
        v1.setActive(true);

        when(subjectRepository.findById("CS403")).thenReturn(Optional.of(subject));
        when(subjectVersionRepository.findBySubject_SubjectCodeAndActiveTrue("CS403"))
                .thenReturn(Optional.of(v1));
        when(subjectVersionRepository.existsByCourseCode("CS403_NEW")).thenReturn(false);
        when(courseRepository.existsById("CS403_NEW")).thenReturn(true);

        assertThrows(BusinessRuleException.class, () ->
                subjectService.updateSubject("CS403", new UpdateSubjectRequest(
                        "CS403_NEW",
                        "Cơ sở dữ liệu phân tán",
                        4,
                        1,
                        40,
                        60,
                        null
                ))
        );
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

    @Test
    void getSubjectVersions_returnsVersionsNewestFirst() {
        Subject subject = new Subject();
        subject.setSubjectCode("CS403");
        subject.setCurrentVersion(2);

        SubjectVersion v2 = new SubjectVersion();
        v2.setId(11L);
        v2.setSubject(subject);
        v2.setCourseCode("CS403_V2");
        v2.setSubjectName("CSDL Phân tán");
        v2.setCredits(4);
        v2.setDepartment(dept);
        v2.setMidtermWeight(40);
        v2.setFinalWeight(60);
        v2.setVersion(2);
        v2.setActive(true);

        SubjectVersion v1 = new SubjectVersion();
        v1.setId(10L);
        v1.setSubject(subject);
        v1.setCourseCode("CS403");
        v1.setSubjectName("CSDL Phân tán");
        v1.setCredits(3);
        v1.setDepartment(dept);
        v1.setMidtermWeight(40);
        v1.setFinalWeight(60);
        v1.setVersion(1);
        v1.setActive(false);

        when(subjectRepository.findById("CS403")).thenReturn(Optional.of(subject));
        when(subjectVersionRepository.findBySubject_SubjectCodeOrderByVersionDesc("CS403"))
                .thenReturn(List.of(v2, v1));

        SubjectVersionHistoryResponse history = subjectService.getSubjectVersions("CS403");
        assertEquals("CS403", history.subjectCode());
        assertEquals(2, history.currentVersion());
        assertEquals(2, history.versions().size());
        assertEquals(2, history.versions().get(0).version());
        assertEquals("CS403_V2", history.versions().get(0).courseCode());
        assertEquals(1, history.versions().get(1).version());
        assertEquals("CS403", history.versions().get(1).courseCode());
    }
}
