package vn.edu.ctu.distributed.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.ApiMeta;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class GradeService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(GradeService.class);

    private final CourseRepository courseRepository;
    private final EnrollmentGradeRepository gradeRepository;
    private final StudentRepository studentRepository;
    private final StringRedisTemplate localRedis;
    private final StringRedisTemplate masterRedis;
    private final ObjectMapper objectMapper;
    private final ClusterNodeProperties props;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public GradeService(
            CourseRepository courseRepository,
            EnrollmentGradeRepository gradeRepository,
            StudentRepository studentRepository,
            StringRedisTemplate localRedis,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            ObjectMapper objectMapper,
            ClusterNodeProperties props,
            org.springframework.jdbc.core.JdbcTemplate jdbcTemplate
    ) {

        this.courseRepository = courseRepository;
        this.gradeRepository = gradeRepository;
        this.studentRepository = studentRepository;
        this.localRedis = localRedis;
        this.masterRedis = masterRedis;
        this.objectMapper = objectMapper;
        this.props = props;
        this.jdbcTemplate = jdbcTemplate;
    }

    public record CachedResult<T>(T data, ApiMeta meta) {}

    @Transactional(readOnly = true)
    public CachedResult<CourseListResponse> listCourses(String semester, Integer deptId, String q) {
        long start = System.nanoTime();
        List<Course> courses = courseRepository.searchCourses(semester, deptId, q);
        List<CourseResponse> items = courses.stream()
                .map(c -> new CourseResponse(
                        c.getCourseId(),
                        c.getCourseName(),
                        c.getCredits(),
                        c.getSemester(),
                        c.getLecturerName(),
                        c.getDepartment() != null ? c.getDepartment().getDeptId() : null,
                        c.getDepartment() != null ? c.getDepartment().getDeptName() : null,
                        c.getEnrolledCount()
                ))
                .toList();
        return new CachedResult<>(
                new CourseListResponse(items),
                ApiMeta.of("YUGABYTE", start, props.getNodeId())
        );
    }

    @Transactional(readOnly = true)
    public CachedResult<CourseGradesResponse> getCourseGrades(String courseId) {
        long start = System.nanoTime();
        String cacheKey = "course:grades:" + courseId;

        try {
            String cachedJson = localRedis.opsForValue().get(cacheKey);
            if (cachedJson != null) {
                CourseGradesResponse dto = objectMapper.readValue(cachedJson, CourseGradesResponse.class);
                recordCacheHit(true);
                return new CachedResult<>(dto, ApiMeta.of("REDIS", start, props.getNodeId()));
            }
        } catch (Exception ignored) {
        }

        recordCacheHit(false);
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        List<GradeEntryResponse> entries = gradeRepository.findByCourse_CourseIdOrderByStudent_StudentIdAsc(courseId)
                .stream()
                .map(this::toEntryDto)
                .toList();

        CourseGradesResponse response = new CourseGradesResponse(
                course.getCourseId(),
                course.getCourseName(),
                course.getCredits(),
                course.getSemester(),
                course.getLecturerName(),
                entries
        );

        try {
            String json = objectMapper.writeValueAsString(response);
            masterRedis.opsForValue().set(cacheKey, json, Duration.ofMinutes(30));
        } catch (Exception ignored) {
        }

        return new CachedResult<>(response, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional(readOnly = true)
    public CachedResult<TranscriptResponse> getStudentTranscript(String studentId) {
        long start = System.nanoTime();
        String cacheKey = "student:transcript:" + studentId;

        try {
            String cachedJson = localRedis.opsForValue().get(cacheKey);
            if (cachedJson != null) {
                TranscriptResponse dto = objectMapper.readValue(cachedJson, TranscriptResponse.class);
                recordCacheHit(true);
                return new CachedResult<>(dto, ApiMeta.of("REDIS", start, props.getNodeId()));
            }
        } catch (Exception ignored) {
        }

        recordCacheHit(false);
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên: " + studentId,
                        "Student not found: " + studentId
                ));

        List<EnrollmentGrade> enrollments = gradeRepository
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId);

        Map<String, List<GradeEntryResponse>> bySemester = enrollments.stream()
                .map(this::toEntryDto)
                .collect(Collectors.groupingBy(
                        GradeEntryResponse::semester,
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        List<SemesterTranscriptItem> semesters = bySemester.entrySet().stream()
                .map(e -> new SemesterTranscriptItem(e.getKey(), e.getValue()))
                .toList();

        TranscriptResponse response = new TranscriptResponse(
                student.getStudentId(),
                student.getFullName(),
                student.getGpa(),
                semesters
        );

        try {
            String json = objectMapper.writeValueAsString(response);
            masterRedis.opsForValue().set(cacheKey, json, Duration.ofMinutes(30));
        } catch (Exception ignored) {
        }

        return new CachedResult<>(response, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional
    public CachedResult<UpdatedGradeResponse> updateGrade(Long enrollmentId, UpdateGradeRequest req) {
        long start = System.nanoTime();
        EnrollmentGrade grade = gradeRepository.findById(enrollmentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy điểm số với mã: " + enrollmentId,
                        "Enrollment grade not found: " + enrollmentId
                ));

        // Compute total score = 40% midterm + 60% final (standard university formula)
        BigDecimal total = req.midtermScore().multiply(new BigDecimal("0.40"))
                .add(req.finalScore().multiply(new BigDecimal("0.60")))
                .setScale(1, RoundingMode.HALF_UP);

        String letter = computeLetterGrade(total.doubleValue());
        String rank = computeAcademicRank(total.doubleValue());

        grade.setMidtermScore(req.midtermScore());
        grade.setFinalScore(req.finalScore());
        grade.setTotalScore(total);
        grade.setLetterGrade(letter);
        grade.setAcademicRank(rank);
        grade.setGradeStatus(req.gradeStatus() != null ? req.gradeStatus() : "SAVED");
        grade.setUpdatedAt(Instant.now());
        gradeRepository.save(grade);

        // Recalculate student GPA via Database Stored Procedure sp_calculate_student_gpa
        Student student = grade.getStudent();
        try {
            jdbcTemplate.execute("CALL sp_calculate_student_gpa('" + student.getStudentId() + "')");
        } catch (Exception ex) {
            log.warn("Stored procedure sp_calculate_student_gpa call error: {}", ex.getMessage());
        }
        Student refreshed = studentRepository.findById(student.getStudentId()).orElse(student);
        BigDecimal newGpa = refreshed.getGpa();

        // Write-Invalidate Cache + Update ZSET Leaderboard
        boolean cacheInvalidated = false;
        try {
            masterRedis.delete("student:transcript:" + student.getStudentId());
            masterRedis.delete("course:grades:" + grade.getCourse().getCourseId());
            masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, student.getStudentId(), newGpa.doubleValue());
            cacheInvalidated = true;
        } catch (Exception ignored) {
        }

        UpdatedGradeResponse dto = new UpdatedGradeResponse(
                grade.getEnrollmentId(),
                student.getStudentId(),
                student.getFullName(),
                grade.getCourse().getCourseId(),
                grade.getCourse().getCourseName(),
                grade.getSemester(),
                grade.getMidtermScore(),
                grade.getFinalScore(),
                grade.getTotalScore(),
                grade.getLetterGrade(),
                grade.getAcademicRank(),
                grade.getGradeStatus(),
                newGpa,
                cacheInvalidated
        );

        return new CachedResult<>(dto, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    private BigDecimal recalculateStudentGpa4(List<EnrollmentGrade> grades, BigDecimal fallback) {
        if (grades == null || grades.isEmpty()) {
            return fallback;
        }
        double sumWeighted = 0.0;
        int totalCredits = 0;
        for (EnrollmentGrade g : grades) {
            if (g.getTotalScore() != null) {
                int c = g.getCourse().getCredits() != null ? g.getCourse().getCredits() : 3;
                double scale4 = Math.min(4.0, Math.round((g.getTotalScore().doubleValue() / 10.0) * 4.0 * 100.0) / 100.0);
                sumWeighted += scale4 * c;
                totalCredits += c;
            }
        }
        if (totalCredits == 0) {
            return fallback;
        }
        return BigDecimal.valueOf(sumWeighted / totalCredits).setScale(2, RoundingMode.HALF_UP);
    }

    private String computeLetterGrade(double score10) {
        if (score10 >= 8.5) return "A";
        if (score10 >= 7.8) return "B+";
        if (score10 >= 7.0) return "B";
        if (score10 >= 6.3) return "C+";
        if (score10 >= 5.5) return "C";
        if (score10 >= 4.0) return "D";
        return "F";
    }

    private String computeAcademicRank(double score10) {
        if (score10 >= 9.0) return "Xuất sắc";
        if (score10 >= 8.0) return "Giỏi";
        if (score10 >= 7.0) return "Khá";
        if (score10 >= 6.3) return "Trung bình Khá";
        if (score10 >= 5.0) return "Trung bình";
        return "Yếu";
    }

    private void recordCacheHit(boolean hit) {
        try {
            masterRedis.opsForValue().increment(hit ? RedisDataSeeder.KEY_CACHE_HITS : RedisDataSeeder.KEY_CACHE_MISSES);
        } catch (Exception ignored) {
        }
    }

    private GradeEntryResponse toEntryDto(EnrollmentGrade g) {
        return new GradeEntryResponse(
                g.getEnrollmentId(),
                g.getStudent().getStudentId(),
                g.getStudent().getFullName(),
                g.getCourse().getCourseId(),
                g.getCourse().getCourseName(),
                g.getCourse().getCredits(),
                g.getSemester(),
                g.getMidtermScore(),
                g.getFinalScore(),
                g.getTotalScore(),
                g.getLetterGrade(),
                g.getAcademicRank(),
                g.getGradeStatus()
        );
    }
}
