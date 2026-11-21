package vn.edu.ctu.distributed.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.ApiMeta;
import vn.edu.ctu.distributed.common.AppConstants;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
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
    private final DepartmentRepository departmentRepository;
    private final StringRedisTemplate localRedis;
    private final StringRedisTemplate masterRedis;
    private final ObjectMapper objectMapper;
    private final ClusterNodeProperties props;
    private final JdbcTemplate jdbcTemplate;
    private final ContractService contractService;
    private final EntityManager entityManager;

    public GradeService(
            CourseRepository courseRepository,
            EnrollmentGradeRepository gradeRepository,
            StudentRepository studentRepository,
            DepartmentRepository departmentRepository,
            StringRedisTemplate localRedis,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            ObjectMapper objectMapper,
            ClusterNodeProperties props,
            JdbcTemplate jdbcTemplate,
            ContractService contractService,
            EntityManager entityManager
    ) {
        this.courseRepository = courseRepository;
        this.gradeRepository = gradeRepository;
        this.studentRepository = studentRepository;
        this.departmentRepository = departmentRepository;
        this.localRedis = localRedis;
        this.masterRedis = masterRedis;
        this.objectMapper = objectMapper;
        this.props = props;
        this.jdbcTemplate = jdbcTemplate;
        this.contractService = contractService;
        this.entityManager = entityManager;
    }

    public record CachedResult<T>(T data, ApiMeta meta) {}

    @Transactional
    public CachedResult<CourseListResponse> listCourses(String semester, Integer deptId, String q) {
        long start = System.nanoTime();
        List<Course> courses = courseRepository.searchCourses(semester, deptId, q);
        LocalDate now = LocalDate.now();

        List<CourseResponse> items = courses.stream()
                .map(c -> {
                    String computedStatus = c.computeStatus(now);
                    // Check auto-cancel condition: > 2 weeks past start date and < 5 enrolled students
                    if ("CANCELLED".equals(computedStatus) && !"CANCELLED".equalsIgnoreCase(c.getStatus())) {
                        c.setStatus("CANCELLED");
                        if (c.getCancelledDate() == null) {
                            c.setCancelledDate(now);
                        }
                        courseRepository.save(c);
                        try {
                            masterRedis.delete("course:grades:" + c.getCourseId());
                        } catch (Exception ignored) {}

                        try {
                            List<String> affectedStudents = jdbcTemplate.queryForList(
                                    "SELECT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ?",
                                    String.class,
                                    c.getCourseId()
                            );
                            jdbcTemplate.update("DELETE FROM diem_so WHERE ma_hoc_phan = ?", c.getCourseId());
                            jdbcTemplate.update("UPDATE hoc_phan SET so_luong_dang_ky = 0 WHERE ma_hoc_phan = ?", c.getCourseId());
                            for (String sId : affectedStudents) {
                                contractService.syncContractForStudentAndSemester(sId, c.getSemester());
                                try {
                                    masterRedis.delete("student:transcript:" + sId);
                                } catch (Exception ignored) {}
                            }
                        } catch (Exception ex) {
                            log.warn("Auto-cancel contract sync failed: {}", ex.getMessage());
                        }
                    }
                    boolean canReg = c.canRegister(now);

                    return new CourseResponse(
                            c.getCourseId(),
                            c.getCourseName(),
                            c.getCredits(),
                            c.getSemester(),
                            c.getLecturerName(),
                            c.getDepartment() != null ? c.getDepartment().getDeptId() : null,
                            c.getDepartment() != null ? c.getDepartment().getDeptName() : null,
                            c.getEnrolledCount(),
                            c.getRegistrationStartDate(),
                            c.getStartDate(),
                            c.getEndDate(),
                            c.getCancelledDate(),
                            c.getStatus(),
                            canReg
                    );
                })
                .toList();

        return new CachedResult<>(
                new CourseListResponse(items),
                ApiMeta.of("YUGABYTE", start, props.getNodeId())
        );
    }

    @Transactional
    public CachedResult<CourseResponse> createCourse(CreateCourseRequest req) {
        long start = System.nanoTime();

        // Validate dates
        if (req.registrationStartDate().isAfter(req.startDate()) || req.registrationStartDate().isEqual(req.startDate())) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu đăng ký phải trước ngày bắt đầu môn học!",
                    "Registration start date must be strictly before start date"
            );
        }

        if (req.endDate().isBefore(req.startDate().plusMonths(1))) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu môn học phải trước ngày kết thúc ít nhất 1 tháng!",
                    "Start date must be at least 1 month before end date"
            );
        }

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        String courseId = req.courseId();
        if (courseId == null || courseId.isBlank()) {
            // Auto generate course ID based on department or semester
            long count = courseRepository.count() + 1;
            courseId = String.format("HP%04d", count);
            while (courseRepository.existsById(courseId)) {
                count++;
                courseId = String.format("HP%04d", count);
            }
        } else {
            courseId = courseId.trim().toUpperCase();
            if (courseRepository.existsById(courseId)) {
                throw new BusinessRuleException(
                        "Mã học phần đã tồn tại: " + courseId,
                        "Course ID already exists: " + courseId
                );
            }
        }

        Course course = new Course();
        course.setCourseId(courseId);
        course.setCourseName(req.courseName().trim());
        course.setCredits(req.credits());
        course.setDepartment(dept);
        course.setSemester(req.semester().trim());
        String lecturer = (req.lecturerName() != null && !req.lecturerName().isBlank() && !"Chưa phân công".equalsIgnoreCase(req.lecturerName().trim()))
                ? req.lecturerName().trim()
                : null;
        course.setLecturerName(lecturer);
        course.setEnrolledCount(0);
        course.setRegistrationStartDate(req.registrationStartDate());
        course.setStartDate(req.startDate());
        course.setEndDate(req.endDate());
        course.setStatus("REGISTRATION");

        Course saved = courseRepository.saveAndFlush(course);

        // Also sync to hoc_ky_hoc_phan if semester exists
        Integer idHk = resolveHkId(saved.getSemester());
        try {
            jdbcTemplate.update("""
                INSERT INTO hoc_ky_hoc_phan (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi)
                VALUES (?, ?, ?, 0, ?)
                ON CONFLICT (id_hoc_ky, ma_hoc_phan) DO UPDATE SET
                    giang_vien = EXCLUDED.giang_vien
            """, idHk, saved.getCourseId(), saved.getLecturerName(), AppConstants.TUITION_PRICE_PER_CREDIT);
        } catch (Exception ex) {
            log.warn("Could not insert hoc_ky_hoc_phan: {}", ex.getMessage());
        }

        CourseResponse dto = new CourseResponse(
                saved.getCourseId(),
                saved.getCourseName(),
                saved.getCredits(),
                saved.getSemester(),
                saved.getLecturerName(),
                saved.getDepartment() != null ? saved.getDepartment().getDeptId() : null,
                saved.getDepartment() != null ? saved.getDepartment().getDeptName() : null,
                0,
                saved.getRegistrationStartDate(),
                saved.getStartDate(),
                saved.getEndDate(),
                null,
                saved.getStatus(),
                saved.canRegister(LocalDate.now())
        );

        return new CachedResult<>(dto, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional
    public CachedResult<CourseResponse> updateCourse(String courseId, UpdateCourseRequest req) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        if ("COMPLETED".equalsIgnoreCase(course.getStatus()) || "CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Không thể chỉnh sửa học phần đã kết thúc hoặc đã bị hủy!",
                    "Cannot edit completed or cancelled course"
            );
        }

        if (course.getEndDate() != null && LocalDate.now().isAfter(course.getEndDate())) {
            throw new BusinessRuleException(
                    "Không thể chỉnh sửa học phần đã kết thúc thời gian học!",
                    "Cannot edit course whose end date has passed"
            );
        }

        LocalDate regDate = req.registrationStartDate() != null ? req.registrationStartDate() : course.getRegistrationStartDate();
        LocalDate sDate = req.startDate() != null ? req.startDate() : course.getStartDate();
        LocalDate eDate = req.endDate() != null ? req.endDate() : course.getEndDate();

        if (regDate != null && sDate != null && (regDate.isAfter(sDate) || regDate.isEqual(sDate))) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu đăng ký phải trước ngày bắt đầu môn học!",
                    "Registration start date must be strictly before start date"
            );
        }

        if (sDate != null && eDate != null && eDate.isBefore(sDate.plusMonths(1))) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu môn học phải trước ngày kết thúc ít nhất 1 tháng!",
                    "Start date must be at least 1 month before end date"
            );
        }

        String targetId = courseId;
        if (req.newCourseId() != null && !req.newCourseId().isBlank()) {
            String cleaned = req.newCourseId().trim().toUpperCase();
            if (!cleaned.equalsIgnoreCase(courseId)) {
                if (courseRepository.existsById(cleaned)) {
                    throw new BusinessRuleException(
                            "Mã học phần mới đã tồn tại: " + cleaned,
                            "Course ID already exists: " + cleaned
                    );
                }

                // Copy row with new ID to preserve foreign keys
                jdbcTemplate.update("""
                    INSERT INTO hoc_phan (ma_hoc_phan, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky, ngay_bat_dau_dang_ky, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai)
                    SELECT ?, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky, ngay_bat_dau_dang_ky, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai
                    FROM hoc_phan WHERE ma_hoc_phan = ?
                """, cleaned, courseId);

                jdbcTemplate.update("UPDATE hoc_ky_hoc_phan SET ma_hoc_phan = ? WHERE ma_hoc_phan = ?", cleaned, courseId);
                jdbcTemplate.update("UPDATE diem_so SET ma_hoc_phan = ? WHERE ma_hoc_phan = ?", cleaned, courseId);
                jdbcTemplate.update("DELETE FROM hoc_phan WHERE ma_hoc_phan = ?", courseId);

                targetId = cleaned;
            }
        }

        int newCredits = (req.credits() != null && req.credits() > 0) ? req.credits() : course.getCredits();
        int oldCredits = course.getCredits() != null ? course.getCredits() : 0;
        String newName = (req.courseName() != null && !req.courseName().isBlank()) ? req.courseName().trim() : course.getCourseName();
        String newLecturer = (req.lecturerName() != null && !req.lecturerName().isBlank() && !"Chưa phân công".equalsIgnoreCase(req.lecturerName().trim()))
                ? req.lecturerName().trim()
                : null;

        jdbcTemplate.update("""
            UPDATE hoc_phan
            SET ten_hoc_phan = ?,
                so_tin_chi = ?,
                ten_giang_vien = ?,
                ngay_bat_dau_dang_ky = ?,
                ngay_bat_dau = ?,
                ngay_ket_thuc = ?
            WHERE ma_hoc_phan = ?
        """, newName, newCredits, newLecturer, regDate, sDate, eDate, targetId);

        jdbcTemplate.update("UPDATE hoc_ky_hoc_phan SET giang_vien = ? WHERE ma_hoc_phan = ?", newLecturer, targetId);

        // If credits changed, update registered students' credits and tuition contracts
        if (newCredits != oldCredits) {
            List<String> enrolledStudentIds = jdbcTemplate.queryForList(
                    "SELECT DISTINCT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ?",
                    String.class,
                    targetId
            );

            // Update hoc_ky_sinh_vien.so_tin_chi_dang_ky
            jdbcTemplate.update("""
                UPDATE hoc_ky_sinh_vien
                SET so_tin_chi_dang_ky = (
                    SELECT COALESCE(SUM(hp.so_tin_chi), 0)
                    FROM diem_so ds
                    JOIN hoc_phan hp ON ds.ma_hoc_phan = hp.ma_hoc_phan
                    WHERE ds.ma_sinh_vien = hoc_ky_sinh_vien.ma_sinh_vien
                      AND ds.id_hoc_ky = hoc_ky_sinh_vien.id_hoc_ky
                )
                WHERE ma_sinh_vien IN (SELECT DISTINCT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ?)
            """, targetId);

            for (String sId : enrolledStudentIds) {
                try {
                    contractService.syncContractForStudentAndSemester(sId, course.getSemester());
                } catch (Exception ex) {
                    log.warn("Sync contract failed for student {}: {}", sId, ex.getMessage());
                }
                try {
                    masterRedis.delete("student:transcript:" + sId);
                } catch (Exception ignored) {}
            }
        }

        entityManager.clear();

        final String finalCourseId = targetId;
        Course updatedCourse = courseRepository.findById(finalCourseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + finalCourseId));

        LocalDate now = LocalDate.now();
        CourseResponse dto = new CourseResponse(
                updatedCourse.getCourseId(),
                updatedCourse.getCourseName(),
                updatedCourse.getCredits(),
                updatedCourse.getSemester(),
                updatedCourse.getLecturerName(),
                updatedCourse.getDepartment() != null ? updatedCourse.getDepartment().getDeptId() : null,
                updatedCourse.getDepartment() != null ? updatedCourse.getDepartment().getDeptName() : null,
                updatedCourse.getEnrolledCount(),
                updatedCourse.getRegistrationStartDate(),
                updatedCourse.getStartDate(),
                updatedCourse.getEndDate(),
                updatedCourse.getCancelledDate(),
                updatedCourse.getStatus(),
                updatedCourse.canRegister(now)
        );

        return new CachedResult<>(dto, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional
    public CachedResult<Map<String, Object>> registerStudents(String courseId, RegisterStudentsRequest req) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        LocalDate now = LocalDate.now();

        if ("CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Học phần đã bị hủy, không thể đăng ký!",
                    "Course is cancelled"
            );
        }

        boolean hasNoLecturer = (course.getLecturerName() == null || course.getLecturerName().isBlank() || "Chưa phân công".equalsIgnoreCase(course.getLecturerName().trim()));
        if (course.getStartDate() != null && !now.isBefore(course.getStartDate()) && hasNoLecturer) {
            throw new BusinessRuleException(
                    "Học phần chưa được phân công giảng viên khi đến ngày bắt đầu, không thể đăng ký!",
                    "Course has no assigned lecturer upon start date"
            );
        }

        if (course.getStartDate() != null && now.isAfter(course.getStartDate().plusDays(14))) {
            throw new BusinessRuleException(
                    "Đã quá thời hạn đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu môn học)!",
                    "Registration deadline has passed"
            );
        }

        if (course.getRegistrationStartDate() != null && now.isBefore(course.getRegistrationStartDate())) {
            throw new BusinessRuleException(
                    "Học phần chưa đến thời gian mở đăng ký!",
                    "Registration has not opened yet"
            );
        }

        Integer idHk = resolveHkId(course.getSemester());
        int addedCount = 0;

        for (String studentId : req.studentIds()) {
            Student student = studentRepository.findById(studentId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy sinh viên: " + studentId,
                            "Student not found: " + studentId
                    ));

            if (!"ACTIVE".equalsIgnoreCase(student.getAcademicStatus())) {
                throw new BusinessRuleException(
                        "Sinh viên " + student.getFullName() + " (" + studentId + ") không ở trạng thái Đang học!",
                        "Student is not active"
                );
            }

            // Insert into diem_so
            int rows = jdbcTemplate.update("""
                INSERT INTO diem_so (ma_sinh_vien, ma_hoc_phan, id_hoc_ky, hoc_ky, diem_qua_trinh, diem_thi, diem_tong_ket, diem_chu, xep_loai, trang_thai, ngay_cap_nhat)
                VALUES (?, ?, ?, ?, 0.00, 0.00, 0.00, 'F', 'Chưa có điểm', 'DRAFT', NOW())
                ON CONFLICT (ma_sinh_vien, ma_hoc_phan, id_hoc_ky) DO NOTHING
            """, studentId, courseId, idHk, course.getSemester());

            if (rows > 0) {
                addedCount++;

                // Sync hoc_ky_sinh_vien
                try {
                    jdbcTemplate.update("""
                        INSERT INTO hoc_ky_sinh_vien (id_hoc_ky, ma_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
                        VALUES (?, ?, ?, 0.00, 'ACTIVE')
                        ON CONFLICT (id_hoc_ky, ma_sinh_vien) DO UPDATE SET
                            so_tin_chi_dang_ky = hoc_ky_sinh_vien.so_tin_chi_dang_ky + EXCLUDED.so_tin_chi_dang_ky
                    """, idHk, studentId, course.getCredits());
                } catch (Exception ex) {
                    log.warn("Sync hoc_ky_sinh_vien failed: {}", ex.getMessage());
                }

                // Invalidate student transcript cache
                try {
                    masterRedis.delete("student:transcript:" + studentId);
                } catch (Exception ignored) {}

                // Sync tuition contract for this student & semester
                try {
                    contractService.syncContractForStudentAndSemester(studentId, course.getSemester());
                } catch (Exception ex) {
                    log.warn("Sync contract failed for student {}: {}", studentId, ex.getMessage());
                }
            }
        }

        // Update so_luong_dang_ky on hoc_phan and hoc_ky_hoc_phan
        jdbcTemplate.update("""
            UPDATE hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?) WHERE ma_hoc_phan = ?
        """, courseId, courseId);

        jdbcTemplate.update("""
            UPDATE hoc_ky_hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ? AND id_hoc_ky = ?)
            WHERE ma_hoc_phan = ? AND id_hoc_ky = ?
        """, courseId, idHk, courseId, idHk);

        // Invalidate course cache
        try {
            masterRedis.delete("course:grades:" + courseId);
        } catch (Exception ignored) {}

        // Query new enrolled count
        Integer currentCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?",
                Integer.class,
                courseId
        );

        return new CachedResult<>(
                Map.of(
                        "success", true,
                        "addedCount", addedCount,
                        "totalEnrolled", currentCount != null ? currentCount : 0,
                        "message", "Đã đăng ký thành công " + addedCount + " sinh viên vào học phần " + course.getCourseName()
                ),
                ApiMeta.of("YUGABYTE", start, props.getNodeId())
        );
    }

    @Transactional
    public CachedResult<Map<String, Object>> unregisterStudent(String courseId, String studentId) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        Integer idHk = resolveHkId(course.getSemester());

        int deleted = jdbcTemplate.update(
                "DELETE FROM diem_so WHERE ma_hoc_phan = ? AND ma_sinh_vien = ?",
                courseId, studentId
        );

        if (deleted > 0) {
            // Decrement enrolled count
            jdbcTemplate.update("""
                UPDATE hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?) WHERE ma_hoc_phan = ?
            """, courseId, courseId);

            jdbcTemplate.update("""
                UPDATE hoc_ky_hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ? AND id_hoc_ky = ?)
                WHERE ma_hoc_phan = ? AND id_hoc_ky = ?
            """, courseId, idHk, courseId, idHk);

            try {
                jdbcTemplate.update("""
                    UPDATE hoc_ky_sinh_vien
                    SET so_tin_chi_dang_ky = GREATEST(0, so_tin_chi_dang_ky - ?)
                    WHERE ma_sinh_vien = ? AND id_hoc_ky = ?
                """, course.getCredits(), studentId, idHk);
            } catch (Exception ex) {
                log.warn("Decrement hoc_ky_sinh_vien failed: {}", ex.getMessage());
            }

            // Recalculate GPA
            try {
                jdbcTemplate.execute("CALL sp_calculate_student_gpa('" + studentId + "')");
            } catch (Exception ex) {
                log.warn("sp_calculate_student_gpa error: {}", ex.getMessage());
            }

            // Invalidate caches
            try {
                masterRedis.delete("student:transcript:" + studentId);
                masterRedis.delete("course:grades:" + courseId);
            } catch (Exception ignored) {}

            // Sync tuition contract for this student & semester (auto-deletes if 0 courses left)
            try {
                contractService.syncContractForStudentAndSemester(studentId, course.getSemester());
            } catch (Exception ex) {
                log.warn("Sync contract failed for student {}: {}", studentId, ex.getMessage());
            }
        }

        // Query new enrolled count
        Integer currentCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?",
                Integer.class,
                courseId
        );

        // Check auto-cancel condition: > 2 weeks past start date and < 5 students
        LocalDate now = LocalDate.now();
        if (course.getStartDate() != null && now.isAfter(course.getStartDate().plusDays(14))) {
            if (currentCount != null && currentCount < 5) {
                course.setStatus("CANCELLED");
                course.setCancelledDate(now);
                courseRepository.save(course);
            }
        }

        return new CachedResult<>(
                Map.of(
                        "success", true,
                        "totalEnrolled", currentCount != null ? currentCount : 0,
                        "message", "Đã hủy đăng ký thành công cho sinh viên " + studentId
                ),
                ApiMeta.of("YUGABYTE", start, props.getNodeId())
        );
    }

    @Transactional
    public CachedResult<Map<String, Object>> cancelCourse(String courseId) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        LocalDate now = LocalDate.now();
        course.setStatus("CANCELLED");
        course.setCancelledDate(now);
        courseRepository.save(course);

        List<String> affectedStudents = jdbcTemplate.queryForList(
                "SELECT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ?",
                String.class,
                courseId
        );
        jdbcTemplate.update("DELETE FROM diem_so WHERE ma_hoc_phan = ?", courseId);
        jdbcTemplate.update("UPDATE hoc_phan SET so_luong_dang_ky = 0 WHERE ma_hoc_phan = ?", courseId);

        for (String sId : affectedStudents) {
            try {
                contractService.syncContractForStudentAndSemester(sId, course.getSemester());
                masterRedis.delete("student:transcript:" + sId);
            } catch (Exception ignored) {}
        }

        try {
            masterRedis.delete("course:grades:" + courseId);
        } catch (Exception ignored) {}

        return new CachedResult<>(
                Map.of(
                        "success", true,
                        "status", "CANCELLED",
                        "cancelledDate", now,
                        "message", "Đã hủy học phần " + course.getCourseName() + " (" + courseId + ")"
                ),
                ApiMeta.of("YUGABYTE", start, props.getNodeId())
        );
    }

    @Transactional(readOnly = true)
    public CachedResult<List<EnrolledStudentResponse>> getEnrolledStudents(String courseId) {
        long start = System.nanoTime();
        String sql = """
            SELECT d.id AS enrollment_id, s.ma_sinh_vien, s.ho_ten, s.ngay_sinh, k.ten_khoa, s.trang_thai
            FROM diem_so d
            JOIN sinh_vien s ON d.ma_sinh_vien = s.ma_sinh_vien
            LEFT JOIN khoa k ON s.id_khoa = k.id_khoa
            WHERE d.ma_hoc_phan = ?
            ORDER BY s.ma_sinh_vien ASC
        """;

        List<EnrolledStudentResponse> items = jdbcTemplate.query(sql, (rs, rowNum) -> new EnrolledStudentResponse(
                rs.getLong("enrollment_id"),
                rs.getString("ma_sinh_vien"),
                rs.getString("ho_ten"),
                rs.getDate("ngay_sinh") != null ? rs.getDate("ngay_sinh").toLocalDate() : null,
                rs.getString("ten_khoa"),
                rs.getString("trang_thai")
        ), courseId);

        return new CachedResult<>(items, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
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
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId)
                .stream()
                .filter(g -> g.getCourse() != null && !"CANCELLED".equals(g.getCourse().getStatus()))
                .toList();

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
            if (newGpa != null) {
                masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, student.getStudentId(), newGpa.doubleValue());
            } else {
                masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, student.getStudentId());
            }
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

    private Integer resolveHkId(String semester) {
        try {
            List<Integer> list = jdbcTemplate.query(
                    "SELECT id_hoc_ky FROM hoc_ky WHERE ma_hoc_ky = ? OR ten_hoc_ky ILIKE ? LIMIT 1",
                    (rs, rowNum) -> rs.getInt("id_hoc_ky"),
                    semester, "%" + semester + "%"
            );
            if (!list.isEmpty()) {
                return list.get(0);
            }
        } catch (Exception ex) {
            log.warn("Error resolving id_hoc_ky for semester {}: {}", semester, ex.getMessage());
        }
        return 1;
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
