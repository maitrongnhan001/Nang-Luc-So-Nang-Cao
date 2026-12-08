package vn.edu.ctu.distributed;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.SubjectVersionRepository;
import vn.edu.ctu.distributed.service.ContractService;
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseGradesResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.GradeEntryResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.UpdateCourseWeightsRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class GradeServiceWeightRecalcTest {

    private CourseRepository courseRepository;
    private EnrollmentGradeRepository gradeRepository;
    private StringRedisTemplate masterRedis;
    private JdbcTemplate jdbcTemplate;
    private GradeService gradeService;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        courseRepository = mock(CourseRepository.class);
        gradeRepository = mock(EnrollmentGradeRepository.class);
        StudentRepository studentRepository = mock(StudentRepository.class);
        DepartmentRepository departmentRepository = mock(DepartmentRepository.class);
        SubjectVersionRepository subjectVersionRepository = mock(SubjectVersionRepository.class);
        StringRedisTemplate localRedis = mock(StringRedisTemplate.class);
        masterRedis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(masterRedis.opsForValue()).thenReturn(valueOps);
        when(localRedis.opsForValue()).thenReturn(valueOps);

        ClusterNodeProperties props = new ClusterNodeProperties();
        props.setNodeId(1);
        jdbcTemplate = mock(JdbcTemplate.class);
        ContractService contractService = mock(ContractService.class);
        EntityManager entityManager = mock(EntityManager.class);

        gradeService = new GradeService(
                courseRepository,
                gradeRepository,
                studentRepository,
                departmentRepository,
                subjectVersionRepository,
                localRedis,
                masterRedis,
                new ObjectMapper(),
                props,
                jdbcTemplate,
                contractService,
                entityManager
        );
    }

    @Test
    void updateCourseGradeWeights_recalculatesBothDraftAndSavedGrades() {
        Course course = new Course();
        course.setCourseId("CS501");
        course.setCourseName("AI Nang Cao");
        course.setCredits(3);
        course.setSemester("2026 - 2027 HK1");
        course.setLecturerName("TS. Nguyen Van An");
        course.setStatus("STARTED");
        course.setEnrolledCount(6);
        course.setStartDate(LocalDate.now().minusDays(5));
        course.setEndDate(LocalDate.now().plusMonths(3));
        course.setMidtermWeight(40);
        course.setFinalWeight(60);

        Student sDraft = new Student();
        sDraft.setStudentId("SV001");
        sDraft.setFullName("Nguyen Van A");

        Student sSaved = new Student();
        sSaved.setStudentId("SV002");
        sSaved.setFullName("Tran Thi B");

        Student sEmptyDraft = new Student();
        sEmptyDraft.setStudentId("SV003");
        sEmptyDraft.setFullName("Le Van C");

        EnrollmentGrade draftWithScore = new EnrollmentGrade();
        draftWithScore.setEnrollmentId(1L);
        draftWithScore.setCourse(course);
        draftWithScore.setStudent(sDraft);
        draftWithScore.setSemester(course.getSemester());
        draftWithScore.setMidtermScore(new BigDecimal("8.0"));
        draftWithScore.setFinalScore(new BigDecimal("6.0"));
        draftWithScore.setTotalScore(new BigDecimal("6.8"));
        draftWithScore.setLetterGrade("C+");
        draftWithScore.setAcademicRank("Trung bình Khá");
        draftWithScore.setGradeStatus("DRAFT");
        draftWithScore.setMidtermWeight(40);
        draftWithScore.setFinalWeight(60);

        EnrollmentGrade savedWithScore = new EnrollmentGrade();
        savedWithScore.setEnrollmentId(2L);
        savedWithScore.setCourse(course);
        savedWithScore.setStudent(sSaved);
        savedWithScore.setSemester(course.getSemester());
        savedWithScore.setMidtermScore(new BigDecimal("9.0"));
        savedWithScore.setFinalScore(new BigDecimal("7.0"));
        savedWithScore.setTotalScore(new BigDecimal("7.8"));
        savedWithScore.setLetterGrade("B+");
        savedWithScore.setAcademicRank("Khá");
        savedWithScore.setGradeStatus("SAVED");
        savedWithScore.setMidtermWeight(40);
        savedWithScore.setFinalWeight(60);

        EnrollmentGrade ungradedDraft = new EnrollmentGrade();
        ungradedDraft.setEnrollmentId(3L);
        ungradedDraft.setCourse(course);
        ungradedDraft.setStudent(sEmptyDraft);
        ungradedDraft.setSemester(course.getSemester());
        ungradedDraft.setGradeStatus("DRAFT");
        ungradedDraft.setMidtermWeight(40);
        ungradedDraft.setFinalWeight(60);

        when(courseRepository.findById("CS501")).thenReturn(Optional.of(course));
        when(courseRepository.saveAndFlush(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(gradeRepository.findByCourse_CourseIdOrderByStudent_StudentIdAsc("CS501"))
                .thenReturn(List.of(draftWithScore, savedWithScore, ungradedDraft));
        when(gradeRepository.save(any(EnrollmentGrade.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jdbcTemplate.query(
                eq("SELECT id_hoc_ky FROM hoc_ky WHERE ma_hoc_ky = ?"),
                any(RowMapper.class),
                eq("2026 - 2027 HK1")
        )).thenReturn(List.of(7));
        when(jdbcTemplate.queryForObject(
                eq("SELECT gpa FROM sinh_vien WHERE ma_sinh_vien = ?"),
                eq(BigDecimal.class),
                eq("SV002")
        )).thenReturn(new BigDecimal("3.20"));

        CourseGradesResponse response = gradeService
                .updateCourseGradeWeights("CS501", new UpdateCourseWeightsRequest(50, 50))
                .data();

        assertEquals(50, response.midtermWeight());
        assertEquals(50, response.finalWeight());

        GradeEntryResponse draftRes = response.items().get(0);
        assertEquals("DRAFT", draftRes.gradeStatus());
        assertEquals(new BigDecimal("7.0"), draftRes.totalScore());
        assertEquals("B", draftRes.letterGrade());
        assertEquals("Khá", draftRes.academicRank());
        assertEquals(50, draftRes.midtermWeight());
        assertEquals(50, draftRes.finalWeight());

        GradeEntryResponse savedRes = response.items().get(1);
        assertEquals("SAVED", savedRes.gradeStatus());
        assertEquals(new BigDecimal("8.0"), savedRes.totalScore());
        assertEquals("B+", savedRes.letterGrade());
        assertEquals("Giỏi", savedRes.academicRank());

        GradeEntryResponse emptyDraftRes = response.items().get(2);
        assertEquals("DRAFT", emptyDraftRes.gradeStatus());
        assertNull(emptyDraftRes.totalScore());
        assertEquals(50, emptyDraftRes.midtermWeight());

        // Only SAVED student recalculates overall GPA; DRAFT student only evicts transcript cache
        verify(jdbcTemplate, times(1)).update("CALL sp_calculate_student_gpa(?)", "SV002");
        verify(jdbcTemplate, never()).update("CALL sp_calculate_student_gpa(?)", "SV001");
        verify(masterRedis).delete("student:transcript:SV001");
    }
}
