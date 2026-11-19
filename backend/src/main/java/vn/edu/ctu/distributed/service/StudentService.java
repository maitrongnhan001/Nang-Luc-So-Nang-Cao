package vn.edu.ctu.distributed.service;

import vn.edu.ctu.distributed.common.BusinessRuleException;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.time.LocalDate;
import vn.edu.ctu.distributed.domain.TuitionContract;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.web.dto.StudentDtos.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.Year;
import java.util.List;

@Service
public class StudentService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(StudentService.class);

    private final StudentRepository studentRepository;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentGradeRepository enrollmentGradeRepository;
    private final vn.edu.ctu.distributed.repository.TuitionContractRepository contractRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;
    private final StringRedisTemplate masterRedis;

    public StudentService(
            StudentRepository studentRepository,
            DepartmentRepository departmentRepository,
            CourseRepository courseRepository,
            EnrollmentGradeRepository enrollmentGradeRepository,
            vn.edu.ctu.distributed.repository.TuitionContractRepository contractRepository,
            org.springframework.jdbc.core.JdbcTemplate jdbcTemplate,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis) {

        this.studentRepository = studentRepository;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.enrollmentGradeRepository = enrollmentGradeRepository;
        this.contractRepository = contractRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.masterRedis = masterRedis;
    }

    @Transactional(readOnly = true)
    public DepartmentListResponse listDepartments() {
        List<DepartmentResponse> items = departmentRepository.findAll(Sort.by("deptId")).stream()
                .map(d -> new DepartmentResponse(
                        d.getDeptId(),
                        d.getDeptCode(),
                        d.getDeptName(),
                        d.getFacultyHead(),
                        d.getBaseNodeAffinity()))
                .toList();
        return new DepartmentListResponse(items);
    }

    @Transactional(readOnly = true)
    public StudentSummaryResponse getSummary() {
        long total = studentRepository.count();
        long active = studentRepository.countByAcademicStatus("ACTIVE");
        long onLeave = studentRepository.countByAcademicStatus("ON_LEAVE");
        long graduated = studentRepository.countByAcademicStatus("GRADUATED");
        return new StudentSummaryResponse(total, active, onLeave, graduated);
    }

    @Transactional(readOnly = true)
    public PagedResponse<StudentResponse> searchStudents(Integer deptId, String status, String q, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);
        Page<Student> result = studentRepository.searchStudents(
                deptId,
                status,
                q,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "studentId")));

        List<StudentResponse> items = result.getContent().stream()
                .map(this::toDto)
                .toList();

        return new PagedResponse<>(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public StudentResponse getStudent(String studentId) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + studentId,
                        "Student not found: " + studentId));
        return toDto(student);
    }

    @Transactional(readOnly = true)
    public String generateNextStudentId() {
        int year = Year.now().getValue();
        long seq = studentRepository.count() + 1;
        String candidate = String.format("SV%d%04d", year, seq);
        while (studentRepository.existsById(candidate)) {
            seq++;
            candidate = String.format("SV%d%04d", year, seq);
        }
        return candidate;
    }

    @Transactional
    public StudentResponse createStudent(CreateStudentRequest req) {
        if (req.dob() != null && req.dob().isAfter(LocalDate.now().minusYears(18))) {
            throw new BusinessRuleException(
                    "Sinh viên phải từ 18 tuổi trở lên (ngày sinh: " + req.dob() + " chưa đủ 18 tuổi)",
                    "Student must be at least 18 years old");
        }

        String generatedStudentId = generateNextStudentId();
        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()));

        Student student = new Student();
        student.setStudentId(generatedStudentId);
        student.setFullName(req.fullName().trim());
        student.setDob(req.dob());
        student.setGender(req.gender());
        student.setDepartment(dept);
        student.setGpa(new BigDecimal("0.00"));
        student.setGpaTrend(BigDecimal.ZERO);
        student.setAcademicStatus(req.academicStatus() != null ? req.academicStatus() : "ACTIVE");
        student.setUpdatedAt(Instant.now());

        Student saved = studentRepository.save(student);

        // Auto-create initial enrollment grade records so the new student appears in
        // Gradebook immediately
        List<Course> courses = courseRepository.findAll();
        for (Course course : courses) {
            EnrollmentGrade grade = new EnrollmentGrade();
            grade.setStudent(saved);
            grade.setCourse(course);
            grade.setSemester(course.getSemester());
            grade.setMidtermScore(BigDecimal.ZERO);
            grade.setFinalScore(BigDecimal.ZERO);
            grade.setTotalScore(BigDecimal.ZERO);
            grade.setLetterGrade("F");
            grade.setAcademicRank("Chưa có điểm");
            grade.setGradeStatus("DRAFT");
            grade.setUpdatedAt(Instant.now());
            enrollmentGradeRepository.save(grade);

            course.setEnrolledCount(course.getEnrolledCount() + 1);
            courseRepository.save(course);

            try {
                masterRedis.delete("course:grades:" + course.getCourseId());
            } catch (Exception ignored) {
            }
        }

        // Auto-create Tuition Contract for this student (Each student must have 1 "Hop
        // dong hoc phi")
        try {
            long cCount = contractRepository.count() + 1;
            String contractCode = String.format("HDHP-2025-%04d", cCount);
            TuitionContract contract = new TuitionContract();
            contract.setContractCode(contractCode);
            contract.setStudent(saved);
            contract.setSemester(courses.isEmpty() ? "2024 - 2025 HK2" : courses.get(0).getSemester());
            long totalCredits = courses.stream().mapToLong(c -> c.getCredits() != null ? c.getCredits() : 3L).sum();
            long tuition = totalCredits > 0 ? totalCredits * 2000000L : 30000000L;
            contract.setTuitionAmount(tuition);
            contract.setScholarshipDeduction(0L);
            contract.setPaidAmount(0L);
            contract.setAmountDue(tuition);
            contract.setPaymentStatus("PENDING");
            contract.setContractDate(Instant.now());
            contract.setUpdatedAt(Instant.now());
            contractRepository.save(contract);
        } catch (Exception ignored) {
        }

        // Invoke Stored Procedure to auto-calculate GPA in database
        try {
            jdbcTemplate.execute("CALL sp_calculate_student_gpa('" + saved.getStudentId() + "')");
        } catch (Exception ex) {
            log.warn("Stored procedure sp_calculate_student_gpa call error: {}", ex.getMessage());
        }

        syncLeaderboardSafely(saved.getStudentId(), saved.getGpa());
        return toDto(saved);
    }

    @Transactional
    public StudentResponse updateStudent(String studentId, UpdateStudentRequest req) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + studentId,
                        "Student not found: " + studentId));
        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()));

        student.setFullName(req.fullName().trim());
        student.setDob(req.dob());
        student.setGender(req.gender());
        student.setDepartment(dept);
        if (req.academicStatus() != null) {
            student.setAcademicStatus(req.academicStatus());
        }
        student.setUpdatedAt(Instant.now());

        Student saved = studentRepository.save(student);
        return toDto(saved);
    }

    @Transactional
    public void deleteStudent(String studentId) {
        if (!studentRepository.existsById(studentId)) {
            throw new ResourceNotFoundException(
                    "Không tìm thấy sinh viên với mã: " + studentId,
                    "Student not found: " + studentId);
        }
        studentRepository.deleteById(studentId);
        try {
            masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, studentId);
            masterRedis.delete("student:transcript:" + studentId);
        } catch (Exception ignored) {
        }
    }

    private void syncLeaderboardSafely(String studentId, BigDecimal gpa) {
        try {
            masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, studentId, gpa.doubleValue());
        } catch (Exception ignored) {
        }
    }

    private StudentResponse toDto(Student s) {
        return new StudentResponse(
                s.getStudentId(),
                s.getFullName(),
                s.getDob(),
                s.getGender(),
                s.getDepartment().getDeptId(),
                s.getDepartment().getDeptName(),
                s.getGpa(),
                s.getGpaTrend(),
                s.getAcademicStatus(),
                s.getUpdatedAt());
    }
}
