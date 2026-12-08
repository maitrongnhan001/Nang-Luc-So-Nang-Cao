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
import vn.edu.ctu.distributed.common.GradeCalculator;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.domain.SubjectVersion;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.SubjectVersionRepository;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;

import java.math.BigDecimal;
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
    private final SubjectVersionRepository subjectVersionRepository;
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
            SubjectVersionRepository subjectVersionRepository,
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
        this.subjectVersionRepository = subjectVersionRepository;
        this.localRedis = localRedis;
        this.masterRedis = masterRedis;
        this.objectMapper = objectMapper;
        this.props = props;
        this.jdbcTemplate = jdbcTemplate;
        this.contractService = contractService;
        this.entityManager = entityManager;
    }

    public record CachedResult<T>(T data, ApiMeta meta) {}

    private record GpaSyncResult(BigDecimal gpa, boolean cacheSynced) {}

    @Transactional
    public CachedResult<CourseListResponse> listCourses(String semester, Integer deptId, String q) {
        long start = System.nanoTime();
        LocalDate now = LocalDate.now();
        String semFilter = (semester != null && !semester.isBlank()) ? semester.trim() : null;

        record SemesterOfferingRow(
                String courseId,
                String semesterCode,
                String lecturerName,
                Integer enrolledCount,
                Integer midtermWeight,
                Integer finalWeight
        ) {}

        List<SemesterOfferingRow> offerings = List.of();
        try {
            offerings = jdbcTemplate.query("""
                SELECT hkhp.ma_hoc_phan, hk.ma_hoc_ky, hkhp.giang_vien, hkhp.so_luong_dang_ky, hkhp.ti_le_qt, hkhp.ti_le_thi
                FROM hoc_ky_hoc_phan hkhp
                JOIN hoc_ky hk ON hk.id_hoc_ky = hkhp.id_hoc_ky
                ORDER BY hkhp.ma_hoc_phan ASC, hkhp.id_hoc_ky ASC
            """, (rs, rowNum) -> new SemesterOfferingRow(
                    rs.getString("ma_hoc_phan"),
                    rs.getString("ma_hoc_ky"),
                    rs.getString("giang_vien"),
                    rs.getObject("so_luong_dang_ky") != null ? rs.getInt("so_luong_dang_ky") : null,
                    rs.getObject("ti_le_qt") != null ? rs.getInt("ti_le_qt") : 40,
                    rs.getObject("ti_le_thi") != null ? rs.getInt("ti_le_thi") : 60
            ));
        } catch (Exception ex) {
            log.warn("Could not load hoc_ky_hoc_phan offerings: {}", ex.getMessage());
        }

        if (offerings.isEmpty()) {
            List<Course> courses = courseRepository.searchCourses(semester, deptId, q);
            List<CourseResponse> items = courses.stream()
                    .map(c -> {
                        syncCourseStatus(c, now);
                        hydrateSemesterWeights(c);
                        return toCourseResponse(c, now);
                    })
                    .toList();
            return new CachedResult<>(new CourseListResponse(items), ApiMeta.of("YUGABYTE", start, props.getNodeId()));
        }

        List<Course> matchedCourses = courseRepository.searchCourses(null, deptId, q);
        Map<String, Course> courseById = new LinkedHashMap<>();
        for (Course c : matchedCourses) {
            syncCourseStatus(c, now);
            courseById.put(c.getCourseId(), c);
        }

        List<CourseResponse> items = new java.util.ArrayList<>();
        java.util.Set<String> coursesWithOfferings = new java.util.HashSet<>();

        for (SemesterOfferingRow off : offerings) {
            Course c = courseById.get(off.courseId());
            if (c == null) {
                continue;
            }
            coursesWithOfferings.add(off.courseId());
            String effSemester = off.semesterCode() != null ? off.semesterCode() : c.getSemester();
            if (semFilter != null && (effSemester == null || !effSemester.contains(semFilter))) {
                continue;
            }
            String effLecturer = (off.lecturerName() != null && !off.lecturerName().isBlank())
                    ? off.lecturerName()
                    : c.getLecturerName();
            int effEnrolled = off.enrolledCount() != null
                    ? off.enrolledCount()
                    : (c.getEnrolledCount() != null ? c.getEnrolledCount() : 0);
            int mw = off.midtermWeight() != null ? off.midtermWeight() : 40;
            int fw = off.finalWeight() != null ? off.finalWeight() : 60;

            items.add(new CourseResponse(
                    c.getCourseId(),
                    c.getCourseName(),
                    c.getCredits(),
                    effSemester,
                    effLecturer,
                    c.getDepartment() != null ? c.getDepartment().getDeptId() : null,
                    c.getDepartment() != null ? c.getDepartment().getDeptName() : null,
                    effEnrolled,
                    c.getRegistrationStartDate(),
                    c.getStartDate(),
                    c.getEndDate(),
                    c.getCancelledDate(),
                    c.getStatus(),
                    c.canRegister(now),
                    mw,
                    fw,
                    c.getSubjectVersion() != null ? c.getSubjectVersion().getId() : null
            ));
        }

        // Fallback for any course row without an entry in hoc_ky_hoc_phan
        for (Course c : matchedCourses) {
            if (coursesWithOfferings.contains(c.getCourseId())) {
                continue;
            }
            if (semFilter != null && (c.getSemester() == null || !c.getSemester().contains(semFilter))) {
                continue;
            }
            hydrateSemesterWeights(c);
            items.add(toCourseResponse(c, now));
        }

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

        int mWeight = req.midtermWeight() != null ? req.midtermWeight() : 40;
        int fWeight = req.finalWeight() != null ? req.finalWeight() : 60;
        validateWeights(mWeight, fWeight);

        LocalDate now = LocalDate.now();
        String semester = req.semester().trim();

        if (Boolean.TRUE.equals(req.reuseExistingCourse()) && req.courseId() != null && !req.courseId().isBlank()) {
            String existingId = req.courseId().trim().toUpperCase();
            java.util.Optional<Course> existingOpt = courseRepository.findById(existingId);
            if (existingOpt.isPresent()) {
                Course existing = existingOpt.get();
                syncCourseStatus(existing, now);
                if ("CANCELLED".equalsIgnoreCase(existing.getStatus())) {
                    throw new BusinessRuleException(
                            "Học phần " + existingId + " đã bị hủy, không thể thêm vào học kỳ!",
                            "Cannot add cancelled course to semester: " + existingId
                    );
                }

                Integer idHk = resolveHkId(semester);
                Integer duplicateCount = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM hoc_ky_hoc_phan WHERE id_hoc_ky = ? AND ma_hoc_phan = ?",
                        Integer.class,
                        idHk, existingId
                );
                if (duplicateCount != null && duplicateCount > 0) {
                    throw new BusinessRuleException(
                            "Học phần " + existingId + " đã tồn tại trong học kỳ " + semester + "!",
                            "Course " + existingId + " already exists in semester " + semester
                    );
                }

                String effLecturer = normalizeLecturer(req.lecturerName());
                if (effLecturer == null) {
                    effLecturer = existing.getLecturerName();
                }

                upsertSemesterOffering(idHk, existingId, effLecturer, mWeight, fWeight);
                ensureTeacherStored(effLecturer);

                CourseResponse resp = new CourseResponse(
                        existing.getCourseId(),
                        existing.getCourseName(),
                        existing.getCredits(),
                        semester,
                        effLecturer,
                        existing.getDepartment() != null ? existing.getDepartment().getDeptId() : null,
                        existing.getDepartment() != null ? existing.getDepartment().getDeptName() : null,
                        0,
                        req.registrationStartDate(),
                        req.startDate(),
                        req.endDate(),
                        existing.getCancelledDate(),
                        existing.getStatus(),
                        existing.canRegister(now),
                        mWeight,
                        fWeight,
                        existing.getSubjectVersion() != null ? existing.getSubjectVersion().getId() : null
                );
                return new CachedResult<>(resp, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
            }
        }

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        String courseId = req.courseId();
        if (courseId == null || courseId.isBlank()) {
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
        course.setSemester(semester);
        course.setLecturerName(normalizeLecturer(req.lecturerName()));
        course.setEnrolledCount(0);
        course.setRegistrationStartDate(req.registrationStartDate());
        course.setStartDate(req.startDate());
        course.setEndDate(req.endDate());
        course.setMidtermWeight(mWeight);
        course.setFinalWeight(fWeight);
        if (req.subjectVersionId() != null) {
            SubjectVersion sv = subjectVersionRepository.findById(req.subjectVersionId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy phiên bản môn học: " + req.subjectVersionId(),
                            "Subject version not found: " + req.subjectVersionId()
                    ));
            course.setSubjectVersion(sv);
        }

        String initialStatus = course.computeStatus(now);
        course.setStatus(initialStatus);
        if ("CANCELLED".equals(initialStatus)) {
            course.setCancelledDate(now);
        }

        Course saved = courseRepository.saveAndFlush(course);

        // Persist semester offering (schedule, lifecycle, and weights) in hoc_ky_hoc_phan
        Integer idHk = resolveHkId(saved.getSemester());
        jdbcTemplate.update("""
            INSERT INTO hoc_ky_hoc_phan
                (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi,
                 ti_le_qt, ti_le_thi,
                 ngay_bat_dau_dang_ky, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai)
            VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)
        """, idHk, saved.getCourseId(), saved.getLecturerName(), AppConstants.TUITION_PRICE_PER_CREDIT,
                mWeight, fWeight,
                req.registrationStartDate(), req.startDate(), req.endDate(),
                "CANCELLED".equals(initialStatus) ? now : null, initialStatus);
        ensureTeacherStored(saved.getLecturerName());
        entityManager.refresh(saved);
        saved.setMidtermWeight(mWeight);
        saved.setFinalWeight(fWeight);

        return new CachedResult<>(toCourseResponse(saved, now), ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional
    public CachedResult<CourseResponse> updateCourse(String courseId, UpdateCourseRequest req) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        LocalDate now = LocalDate.now();
        syncCourseStatus(course, now);

        if ("COMPLETED".equalsIgnoreCase(course.getStatus()) || "CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Không thể chỉnh sửa học phần đã kết thúc hoặc đã bị hủy!",
                    "Cannot edit completed or cancelled course"
            );
        }

        if (course.getEndDate() != null && now.isAfter(course.getEndDate())) {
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

        hydrateSemesterWeights(course);
        int mWeight = req.midtermWeight() != null ? req.midtermWeight() : course.getMidtermWeight();
        int fWeight = req.finalWeight() != null ? req.finalWeight() : course.getFinalWeight();
        boolean weightsChanged = course.getMidtermWeight() != mWeight || course.getFinalWeight() != fWeight;
        if (weightsChanged) {
            validateWeights(mWeight, fWeight);
        }

        String oldStatus = course.getStatus();
        String semester = course.getSemester();
        int oldCredits = course.getCredits() != null ? course.getCredits() : 0;
        if (req.credits() != null && !req.credits().equals(oldCredits)) {
            throw new BusinessRuleException(
                    "Không thể thay đổi số tín chỉ của học phần đã tạo!",
                    "Cannot change credits of an existing course"
            );
        }
        int newCredits = oldCredits;
        String newName = (req.courseName() != null && !req.courseName().isBlank()) ? req.courseName().trim() : course.getCourseName();
        String newLecturer = normalizeLecturer(req.lecturerName());

        String targetId = courseId;
        boolean courseRenamed = false;
        if (req.newCourseId() != null && !req.newCourseId().isBlank()) {
            String cleaned = req.newCourseId().trim().toUpperCase();
            if (!cleaned.equalsIgnoreCase(courseId)) {
                if (courseRepository.existsById(cleaned)) {
                    throw new BusinessRuleException(
                            "Mã học phần mới đã tồn tại: " + cleaned,
                            "Course ID already exists: " + cleaned
                    );
                }

                // Flush any pending status sync on old courseId before renaming via JDBC
                entityManager.flush();

                // Copy row with new ID to preserve foreign keys
                jdbcTemplate.update("""
                    INSERT INTO hoc_phan (ma_hoc_phan, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky, subject_version_id)
                    SELECT ?, ten_hoc_phan, so_tin_chi, id_khoa, hoc_ky, ten_giang_vien, so_luong_dang_ky, subject_version_id
                    FROM hoc_phan WHERE ma_hoc_phan = ?
                """, cleaned, courseId);

                jdbcTemplate.update("UPDATE hoc_ky_hoc_phan SET ma_hoc_phan = ? WHERE ma_hoc_phan = ?", cleaned, courseId);
                jdbcTemplate.update("UPDATE diem_so SET ma_hoc_phan = ? WHERE ma_hoc_phan = ?", cleaned, courseId);
                jdbcTemplate.update("DELETE FROM hoc_phan WHERE ma_hoc_phan = ?", courseId);

                // Detach old Course entity so Hibernate will never flush updates to deleted courseId
                entityManager.clear();

                targetId = cleaned;
                courseRenamed = true;
            }
        }

        // Compute new status using Course.computeStatus with updated properties
        Course probe = new Course();
        probe.setStatus("REGISTRATION");
        probe.setLecturerName(newLecturer);
        probe.setStartDate(sDate);
        probe.setEndDate(eDate);
        probe.setEnrolledCount(course.getEnrolledCount());
        String newStatus = probe.computeStatus(now);
        LocalDate newCancelledDate = "CANCELLED".equals(newStatus) ? now : null;

        jdbcTemplate.update("""
            UPDATE hoc_phan
            SET ten_hoc_phan = ?,
                so_tin_chi = ?,
                ten_giang_vien = ?
            WHERE ma_hoc_phan = ?
        """, newName, newCredits, newLecturer, targetId);

        int offeringRows = jdbcTemplate.update("""
            UPDATE hoc_ky_hoc_phan
            SET giang_vien = ?, ti_le_qt = ?, ti_le_thi = ?,
                ngay_bat_dau_dang_ky = ?, ngay_bat_dau = ?,
                ngay_ket_thuc = ?, trang_thai = ?, ngay_huy = ?
            WHERE ma_hoc_phan = ? AND id_hoc_ky = ?
        """, newLecturer, mWeight, fWeight, regDate, sDate, eDate, newStatus, newCancelledDate, targetId, resolveHkId(semester));
        if (offeringRows != 1) throw new BusinessRuleException("Không tìm thấy học phần trong học kỳ đã chọn");
        ensureTeacherStored(newLecturer);

        entityManager.flush();
        entityManager.clear();

        if ("CANCELLED".equals(newStatus) && !"CANCELLED".equalsIgnoreCase(oldStatus)) {
            cleanupCancelledCourseEnrollments(targetId, semester);
        } else {
            if (weightsChanged) {
                recalculateCourseGradesAndGpas(targetId, mWeight, fWeight);
            }

            if (newCredits != oldCredits || courseRenamed) {
                List<String> enrolledStudentIds = jdbcTemplate.queryForList(
                        "SELECT DISTINCT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ?",
                        String.class,
                        targetId
                );
                Integer idHk = resolveHkId(semester);
                for (String sId : enrolledStudentIds) {
                    if (newCredits != oldCredits) {
                        syncSemesterEnrollmentSummary(sId, idHk);
                        try {
                            contractService.syncContractForStudentAndSemester(sId, semester);
                        } catch (Exception ex) {
                            log.warn("Sync contract failed for student {}: {}", sId, ex.getMessage());
                        }
                    }
                    evictStudentTranscriptCache(sId);
                }
            }
        }

        evictCourseGradesCache(targetId);
        if (courseRenamed) {
            evictCourseGradesCache(courseId);
        }

        entityManager.clear();
        final String finalCourseId = targetId;
        Course updatedCourse = courseRepository.findById(finalCourseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + finalCourseId));
        updatedCourse.setMidtermWeight(mWeight);
        updatedCourse.setFinalWeight(fWeight);

        return new CachedResult<>(toCourseResponse(updatedCourse, now), ApiMeta.of("YUGABYTE", start, props.getNodeId()));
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
        syncCourseStatus(course, now);

        if ("CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Học phần đã bị hủy, không thể đăng ký!",
                    "Course is cancelled"
            );
        }

        boolean hasNoLecturer = isLecturerUnassigned(course.getLecturerName());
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

        hydrateSemesterWeights(course);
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

            // Insert into diem_so using course-level integer weights
            int rows = jdbcTemplate.update("""
                INSERT INTO diem_so (ma_sinh_vien, ma_hoc_phan, id_hoc_ky, hoc_ky, diem_qua_trinh, diem_thi, diem_tong_ket, diem_chu, xep_loai, trang_thai, ti_le_qt, ti_le_thi, ngay_cap_nhat)
                VALUES (?, ?, ?, ?, NULL, NULL, NULL, NULL, 'Chưa có điểm', 'DRAFT', ?, ?, NOW())
                ON CONFLICT (ma_sinh_vien, ma_hoc_phan, id_hoc_ky) DO NOTHING
            """, studentId, courseId, idHk, course.getSemester(), course.getMidtermWeight(), course.getFinalWeight());

            if (rows > 0) {
                addedCount++;
                syncSemesterEnrollmentSummary(studentId, idHk);

                try {
                    contractService.syncContractForStudentAndSemester(studentId, course.getSemester());
                } catch (Exception ex) {
                    log.warn("Sync contract failed for student {}: {}", studentId, ex.getMessage());
                }
                evictStudentTranscriptCache(studentId);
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

        evictCourseGradesCache(courseId);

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

        LocalDate now = LocalDate.now();
        syncCourseStatus(course, now);

        if ("CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Học phần đã bị hủy, không thể thực hiện thao tác!",
                    "Course is cancelled"
            );
        }

        // Rule: Không cho phép hủy đăng ký sau 2 tuần kể từ ngày bắt đầu môn học
        if (course.getStartDate() != null && now.isAfter(course.getStartDate().plusDays(14))) {
            throw new BusinessRuleException(
                    "Đã quá thời hạn hủy đăng ký học phần (quá 2 tuần kể từ ngày bắt đầu môn học: " + course.getStartDate().plusDays(14) + ")!",
                    "Cannot unregister course after 2 weeks from start date"
            );
        }

        hydrateSemesterWeights(course);
        Integer idHk = resolveHkId(course.getSemester());

        int deleted = jdbcTemplate.update(
                "DELETE FROM diem_so WHERE ma_hoc_phan = ? AND ma_sinh_vien = ? AND id_hoc_ky = ?",
                courseId, studentId, idHk
        );

        if (deleted > 0) {
            jdbcTemplate.update("""
                UPDATE hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?) WHERE ma_hoc_phan = ?
            """, courseId, courseId);

            jdbcTemplate.update("""
                UPDATE hoc_ky_hoc_phan SET so_luong_dang_ky = (SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ? AND id_hoc_ky = ?)
                WHERE ma_hoc_phan = ? AND id_hoc_ky = ?
            """, courseId, idHk, courseId, idHk);

            syncSemesterEnrollmentSummary(studentId, idHk);

            try {
                contractService.syncContractForStudentAndSemester(studentId, course.getSemester());
            } catch (Exception ex) {
                log.warn("Sync contract failed for student {}: {}", studentId, ex.getMessage());
            }

            recalculateStudentGpaAndSync(studentId, true);
            evictCourseGradesCache(courseId);
        }

        Integer currentCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan = ?",
                Integer.class,
                courseId
        );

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
        if (course.getCancelledDate() == null) {
            course.setCancelledDate(now);
        }
        course.setEnrolledCount(0);
        courseRepository.saveAndFlush(course);

        cleanupCancelledCourseEnrollments(courseId, course.getSemester());

        return new CachedResult<>(
                Map.of(
                        "success", true,
                        "status", "CANCELLED",
                        "cancelledDate", course.getCancelledDate(),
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

    @Transactional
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

        LocalDate now = LocalDate.now();
        syncCourseStatus(course, now);
        hydrateSemesterWeights(course);

        CourseGradesResponse response = buildCourseGradesResponse(course);
        try {
            String json = objectMapper.writeValueAsString(response);
            masterRedis.opsForValue().set(cacheKey, json, Duration.ofMinutes(30));
        } catch (Exception ignored) {
        }

        return new CachedResult<>(response, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    private CourseGradesResponse buildCourseGradesResponse(Course course) {
        List<GradeEntryResponse> entries = gradeRepository.findByCourse_CourseIdOrderByStudent_StudentIdAsc(course.getCourseId())
                .stream()
                .map(this::toEntryDto)
                .toList();

        return new CourseGradesResponse(
                course.getCourseId(),
                course.getCourseName(),
                course.getCredits(),
                course.getSemester(),
                course.getLecturerName(),
                course.getMidtermWeight(),
                course.getFinalWeight(),
                entries
        );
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
                .filter(g -> g.getCourse() != null && !"CANCELLED".equals(g.getCourse().getStatusForSemester(g.getSemester())))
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

        Course course = grade.getCourse();
        LocalDate now = LocalDate.now();
        syncCourseStatus(course, now);
        String computedStatus = course.getStatus();

        // Ràng buộc trạng thái môn học:
        // "Ở trạng thái hủy, mở đăng ký và sau ngày kết thúc 1 tháng sẽ không được cập nhật điểm của môn học này nữa."
        if ("CANCELLED".equalsIgnoreCase(computedStatus)) {
            throw new BusinessRuleException(
                    "Học phần đã bị hủy, không thể cập nhật điểm!",
                    "Course is cancelled, cannot update grades"
            );
        }

        if ("REGISTRATION".equalsIgnoreCase(computedStatus)) {
            throw new BusinessRuleException(
                    "Học phần đang ở trạng thái mở đăng ký, chưa thể cập nhật điểm!",
                    "Course is in registration phase, cannot update grades"
            );
        }

        // Ràng buộc thời gian nhập điểm:
        // "Điểm chỉ được nhập khi môn học ở trong khoảng từ ngày bắt đầu - ngày kết thúc + 1 tháng."
        if (course.getStartDate() != null && now.isBefore(course.getStartDate())) {
            throw new BusinessRuleException(
                    "Chưa đến thời gian nhập điểm! Điểm chỉ được nhập khi môn học đã bắt đầu (từ " + course.getStartDate() + ").",
                    "Cannot enter grades before course start date"
            );
        }

        if (course.getEndDate() != null && now.isAfter(course.getEndDate().plusMonths(1))) {
            throw new BusinessRuleException(
                    "Đã quá thời hạn nhập điểm (quá 1 tháng kể từ ngày kết thúc môn học: " + course.getEndDate().plusMonths(1) + ")!",
                    "Grade entry deadline has passed (1 month after end date)"
            );
        }

        // Semester-offering integer grade weights (hoc_ky_hoc_phan)
        hydrateSemesterWeights(course);
        int mWeight = course.getMidtermWeight();
        int fWeight = course.getFinalWeight();
        BigDecimal total = recalculateTotalScore(req.midtermScore(), req.finalScore(), mWeight, fWeight);
        String letter = computeLetterGrade(total.doubleValue());
        String rank = computeAcademicRank(total.doubleValue());

        // Trạng thái điểm: mặc định luôn là DRAFT, trừ khi đã lưu chính thức (SAVED)
        String newStatus;
        if (req.gradeStatus() != null && !req.gradeStatus().isBlank()) {
            newStatus = req.gradeStatus();
        } else if ("SAVED".equalsIgnoreCase(grade.getGradeStatus())) {
            newStatus = "SAVED";
        } else {
            newStatus = "DRAFT";
        }

        grade.setMidtermScore(req.midtermScore());
        grade.setFinalScore(req.finalScore());
        grade.setMidtermWeight(mWeight);
        grade.setFinalWeight(fWeight);
        grade.setTotalScore(total);
        grade.setLetterGrade(letter);
        grade.setAcademicRank(rank);
        grade.setGradeStatus(newStatus);
        grade.setUpdatedAt(Instant.now());

        // Flush immediately so sp_calculate_student_gpa reads the updated grade and status
        gradeRepository.saveAndFlush(grade);

        Student student = grade.getStudent();
        GpaSyncResult gpaSync = recalculateStudentGpaAndSync(student.getStudentId(), true);
        boolean courseCacheInvalidated = evictCourseGradesCache(course.getCourseId());
        boolean cacheInvalidated = gpaSync.cacheSynced() && courseCacheInvalidated;

        UpdatedGradeResponse dto = new UpdatedGradeResponse(
                grade.getEnrollmentId(),
                student.getStudentId(),
                student.getFullName(),
                course.getCourseId(),
                course.getCourseName(),
                grade.getSemester(),
                grade.getMidtermScore(),
                grade.getFinalScore(),
                grade.getTotalScore(),
                grade.getLetterGrade(),
                grade.getAcademicRank(),
                grade.getGradeStatus(),
                grade.getMidtermWeight(),
                grade.getFinalWeight(),
                gpaSync.gpa(),
                cacheInvalidated
        );

        return new CachedResult<>(dto, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @Transactional
    public CachedResult<CourseGradesResponse> updateCourseGradeWeights(String courseId, UpdateCourseWeightsRequest req) {
        long start = System.nanoTime();
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + courseId,
                        "Course not found: " + courseId
                ));

        LocalDate now = LocalDate.now();
        syncCourseStatus(course, now);

        if ("CANCELLED".equalsIgnoreCase(course.getStatus())) {
            throw new BusinessRuleException(
                    "Học phần đã bị hủy, không thể cấu hình tỉ lệ điểm!",
                    "Cannot configure grade weights for cancelled course"
            );
        }

        validateWeights(req.midtermWeight(), req.finalWeight());

        int mWeight = req.midtermWeight();
        int fWeight = req.finalWeight();

        course.setMidtermWeight(mWeight);
        course.setFinalWeight(fWeight);
        courseRepository.saveAndFlush(course);

        Integer idHk = resolveHkId(course.getSemester());
        int updatedWeights = jdbcTemplate.update(
                "UPDATE hoc_ky_hoc_phan SET ti_le_qt = ?, ti_le_thi = ? WHERE ma_hoc_phan = ? AND id_hoc_ky = ?",
                mWeight, fWeight, courseId, idHk
        );
        if (updatedWeights == 0) {
            updatedWeights = jdbcTemplate.update(
                    "UPDATE hoc_ky_hoc_phan SET ti_le_qt = ?, ti_le_thi = ? WHERE ma_hoc_phan = ?",
                    mWeight, fWeight, courseId
            );
        }
        if (updatedWeights == 0) {
            upsertSemesterOffering(idHk, courseId, course.getLecturerName(), mWeight, fWeight);
        }

        recalculateCourseGradesAndGpas(courseId, mWeight, fWeight);
        CourseGradesResponse freshResponse = buildCourseGradesResponse(course);
        try {
            String json = objectMapper.writeValueAsString(freshResponse);
            masterRedis.opsForValue().set("course:grades:" + courseId, json, Duration.ofMinutes(30));
        } catch (Exception ignored) {
        }
        return new CachedResult<>(freshResponse, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    private void syncCourseStatus(Course course, LocalDate now) {
        String computedStatus = course.computeStatus(now);
        if (!computedStatus.equalsIgnoreCase(course.getStatus())) {
            course.setStatus(computedStatus);
            if ("CANCELLED".equals(computedStatus)) {
                if (course.getCancelledDate() == null) {
                    course.setCancelledDate(now);
                }
                course.setEnrolledCount(0);
                courseRepository.saveAndFlush(course);
                cleanupCancelledCourseEnrollments(course.getCourseId(), course.getSemester());
            } else {
                course.setCancelledDate(null);
                courseRepository.saveAndFlush(course);
                evictCourseGradesCache(course.getCourseId());
            }
        }
    }

    private void cleanupCancelledCourseEnrollments(String courseId, String semester) {
        Integer idHk = resolveHkId(semester);
        List<String> affectedStudents = jdbcTemplate.queryForList(
                "SELECT DISTINCT ma_sinh_vien FROM diem_so WHERE ma_hoc_phan = ? AND id_hoc_ky = ?",
                String.class,
                courseId, idHk
        );
        jdbcTemplate.update("DELETE FROM diem_so WHERE ma_hoc_phan = ? AND id_hoc_ky = ?", courseId, idHk);
        jdbcTemplate.update("UPDATE hoc_phan SET so_luong_dang_ky = 0 WHERE ma_hoc_phan = ?", courseId);

        jdbcTemplate.update(
                "UPDATE hoc_ky_hoc_phan SET so_luong_dang_ky = 0 WHERE ma_hoc_phan = ? AND id_hoc_ky = ?",
                courseId, idHk
        );

        for (String sId : affectedStudents) {
            syncSemesterEnrollmentSummary(sId, idHk);
            try {
                contractService.syncContractForStudentAndSemester(sId, semester);
            } catch (Exception ex) {
                log.warn("Auto-cancel contract sync failed for student {}: {}", sId, ex.getMessage());
            }
            recalculateStudentGpaAndSync(sId, true);
        }

        evictCourseGradesCache(courseId);
    }

    private void recalculateCourseGradesAndGpas(String courseId, int mWeight, int fWeight) {
        jdbcTemplate.update(
                "UPDATE diem_so SET ti_le_qt = ?, ti_le_thi = ? WHERE ma_hoc_phan = ?",
                mWeight, fWeight, courseId
        );

        List<EnrollmentGrade> grades = gradeRepository.findByCourse_CourseIdOrderByStudent_StudentIdAsc(courseId);
        Map<String, Boolean> studentHasSaved = new LinkedHashMap<>();

        for (EnrollmentGrade g : grades) {
            g.setMidtermWeight(mWeight);
            g.setFinalWeight(fWeight);
            // Recalculate total score, letter grade, and academic rank for BOTH DRAFT and SAVED entries
            if (g.getMidtermScore() != null || g.getFinalScore() != null) {
                BigDecimal ms = g.getMidtermScore() != null ? g.getMidtermScore() : BigDecimal.ZERO;
                BigDecimal fs = g.getFinalScore() != null ? g.getFinalScore() : BigDecimal.ZERO;
                BigDecimal total = recalculateTotalScore(ms, fs, mWeight, fWeight);
                g.setTotalScore(total);
                g.setLetterGrade(computeLetterGrade(total.doubleValue()));
                g.setAcademicRank(computeAcademicRank(total.doubleValue()));
                g.setUpdatedAt(Instant.now());
            }
            gradeRepository.save(g);

            if (g.getStudent() != null) {
                String sId = g.getStudent().getStudentId();
                boolean isSaved = "SAVED".equalsIgnoreCase(g.getGradeStatus());
                studentHasSaved.merge(sId, isSaved, (prev, cur) -> prev || cur);
            }
        }

        // Flush all updated grades before invoking sp_calculate_student_gpa
        gradeRepository.flush();

        for (Map.Entry<String, Boolean> entry : studentHasSaved.entrySet()) {
            String sId = entry.getKey();
            if (Boolean.TRUE.equals(entry.getValue())) {
                recalculateStudentGpaAndSync(sId, true);
            } else {
                evictStudentTranscriptCache(sId);
            }
        }

        evictCourseGradesCache(courseId);
    }

    private GpaSyncResult recalculateStudentGpaAndSync(String studentId, boolean evictTranscript) {
        try {
            jdbcTemplate.update("CALL sp_calculate_student_gpa(?)", studentId);
        } catch (Exception ex) {
            log.warn("Stored procedure sp_calculate_student_gpa error for student {}: {}", studentId, ex.getMessage());
        }

        // Read authoritative GPA directly from DB to bypass Hibernate L1 cache
        BigDecimal freshGpa = null;
        try {
            freshGpa = jdbcTemplate.queryForObject(
                    "SELECT gpa FROM sinh_vien WHERE ma_sinh_vien = ?",
                    BigDecimal.class,
                    studentId
            );
        } catch (Exception ex) {
            log.warn("Failed reading fresh GPA for student {}: {}", studentId, ex.getMessage());
        }

        boolean cacheSynced = false;
        try {
            if (freshGpa != null) {
                masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, studentId, freshGpa.doubleValue());
            } else {
                masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, studentId);
            }
            if (evictTranscript) {
                masterRedis.delete("student:transcript:" + studentId);
            }
            cacheSynced = true;
        } catch (Exception ex) {
            log.warn("Redis GPA sync failed for student {}: {}", studentId, ex.getMessage());
        }

        return new GpaSyncResult(freshGpa, cacheSynced);
    }

    private void syncSemesterEnrollmentSummary(String studentId, Integer idHk) {
        try {
            Integer remainingCourses = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM diem_so WHERE ma_sinh_vien = ? AND id_hoc_ky = ?",
                    Integer.class,
                    studentId, idHk
            );
            if (remainingCourses == null || remainingCourses == 0) {
                jdbcTemplate.update(
                        "DELETE FROM hoc_ky_sinh_vien WHERE ma_sinh_vien = ? AND id_hoc_ky = ?",
                        studentId, idHk
                );
            } else {
                Integer totalCredits = jdbcTemplate.queryForObject("""
                    SELECT COALESCE(SUM(hp.so_tin_chi), 0)
                    FROM diem_so ds
                    JOIN hoc_phan hp ON ds.ma_hoc_phan = hp.ma_hoc_phan
                    WHERE ds.ma_sinh_vien = ? AND ds.id_hoc_ky = ?
                """, Integer.class, studentId, idHk);

                jdbcTemplate.update("""
                    INSERT INTO hoc_ky_sinh_vien (id_hoc_ky, ma_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
                    VALUES (?, ?, ?, 0.00, 'ACTIVE')
                    ON CONFLICT (id_hoc_ky, ma_sinh_vien) DO UPDATE SET
                        so_tin_chi_dang_ky = EXCLUDED.so_tin_chi_dang_ky
                """, idHk, studentId, totalCredits != null ? totalCredits : 0);
            }
        } catch (Exception ex) {
            log.warn("Sync hoc_ky_sinh_vien failed for student {}: {}", studentId, ex.getMessage());
        }
    }

    private void validateWeights(Integer mWeight, Integer fWeight) {
        if (mWeight == null || fWeight == null) {
            throw new BusinessRuleException(
                    "Tỉ lệ điểm giữa kỳ và cuối kỳ không được để trống!",
                    "Midterm and final weights are required"
            );
        }
        if (mWeight < 0 || fWeight < 0) {
            throw new BusinessRuleException(
                    "Tỉ lệ điểm giữa kỳ và cuối kỳ không được là số âm!",
                    "Grade weights cannot be negative"
            );
        }
        if (fWeight < 40) {
            throw new BusinessRuleException(
                    "Tỉ lệ điểm cuối kỳ không được dưới 40% (Hiện tại: " + fWeight + "%)!",
                    "Final score weight cannot be less than 40%"
            );
        }
        if (mWeight + fWeight != 100) {
            throw new BusinessRuleException(
                    "Tổng tỉ lệ giữa kỳ và cuối kỳ phải bằng đúng 100% (Hiện tại: " + (mWeight + fWeight) + "%)!",
                    "Sum of midterm and final score weights must equal 100%"
            );
        }
    }

    private BigDecimal recalculateTotalScore(BigDecimal midtermScore, BigDecimal finalScore, int mWeight, int fWeight) {
        return GradeCalculator.computeTotalScore(midtermScore, finalScore, mWeight, fWeight);
    }

    private boolean evictCourseGradesCache(String courseId) {
        try {
            masterRedis.delete("course:grades:" + courseId);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private void evictStudentTranscriptCache(String studentId) {
        try {
            masterRedis.delete("student:transcript:" + studentId);
        } catch (Exception ignored) {
        }
    }

    private boolean isLecturerUnassigned(String lecturerName) {
        return lecturerName == null || lecturerName.isBlank() || "Chưa phân công".equalsIgnoreCase(lecturerName.trim());
    }

    private String normalizeLecturer(String lecturerName) {
        return isLecturerUnassigned(lecturerName) ? null : lecturerName.trim();
    }

    private CourseResponse toCourseResponse(Course c, LocalDate now) {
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
                c.canRegister(now),
                c.getMidtermWeight(),
                c.getFinalWeight(),
                c.getSubjectVersion() != null ? c.getSubjectVersion().getId() : null
        );
    }

    private void ensureTeacherStored(String lecturerName) {
        if (isLecturerUnassigned(lecturerName)) {
            return;
        }
        try {
            jdbcTemplate.update(
                    "INSERT INTO giang_vien (ho_ten) VALUES (?) ON CONFLICT (ho_ten) DO NOTHING",
                    lecturerName.trim()
            );
        } catch (Exception ex) {
            log.warn("Could not store teacher {}: {}", lecturerName, ex.getMessage());
        }
    }

    private void hydrateSemesterWeights(Course course) {
        if (course == null || course.getCourseId() == null) {
            return;
        }
        int[] weights = loadSemesterWeights(course.getCourseId(), course.getSemester(), course);
        course.setMidtermWeight(weights[0]);
        course.setFinalWeight(weights[1]);
    }

    private int[] loadSemesterWeights(String courseId, String semester, Course fallbackCourse) {
        int fallbackMw = fallbackCourse != null && fallbackCourse.getMidtermWeight() != null
                ? fallbackCourse.getMidtermWeight()
                : 40;
        int fallbackFw = fallbackCourse != null && fallbackCourse.getFinalWeight() != null
                ? fallbackCourse.getFinalWeight()
                : 60;
        try {
            if (semester != null && !semester.isBlank()) {
                Integer idHk = resolveHkId(semester);
                List<int[]> rows = jdbcTemplate.query(
                        "SELECT ti_le_qt, ti_le_thi FROM hoc_ky_hoc_phan WHERE ma_hoc_phan = ? AND id_hoc_ky = ? LIMIT 1",
                        (rs, rowNum) -> new int[]{
                                rs.getObject("ti_le_qt") != null ? rs.getInt("ti_le_qt") : fallbackMw,
                                rs.getObject("ti_le_thi") != null ? rs.getInt("ti_le_thi") : fallbackFw
                        },
                        courseId, idHk
                );
                if (!rows.isEmpty()) {
                    return rows.get(0);
                }
            }
            List<int[]> anyRows = jdbcTemplate.query(
                    "SELECT ti_le_qt, ti_le_thi FROM hoc_ky_hoc_phan WHERE ma_hoc_phan = ? LIMIT 1",
                    (rs, rowNum) -> new int[]{
                            rs.getObject("ti_le_qt") != null ? rs.getInt("ti_le_qt") : fallbackMw,
                            rs.getObject("ti_le_thi") != null ? rs.getInt("ti_le_thi") : fallbackFw
                    },
                    courseId
            );
            if (!anyRows.isEmpty()) {
                return anyRows.get(0);
            }
        } catch (Exception ex) {
            log.warn("Could not load semester weights from hoc_ky_hoc_phan for {}: {}", courseId, ex.getMessage());
        }
        return new int[]{fallbackMw, fallbackFw};
    }

    private void upsertSemesterOffering(Integer idHk, String courseId, String lecturerName, int mWeight, int fWeight) {
        jdbcTemplate.update("""
            INSERT INTO hoc_ky_hoc_phan (id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi, ti_le_qt, ti_le_thi)
            VALUES (?, ?, ?, 0, ?, ?, ?)
            ON CONFLICT (id_hoc_ky, ma_hoc_phan) DO UPDATE SET
                giang_vien = EXCLUDED.giang_vien,
                ti_le_qt = EXCLUDED.ti_le_qt,
                ti_le_thi = EXCLUDED.ti_le_thi
        """, idHk, courseId, lecturerName, AppConstants.TUITION_PRICE_PER_CREDIT, mWeight, fWeight);
    }

    private Integer resolveHkId(String semester) {
        List<Integer> ids = jdbcTemplate.query(
                "SELECT id_hoc_ky FROM hoc_ky WHERE ma_hoc_ky = ?",
                (rs, rowNum) -> rs.getInt("id_hoc_ky"), semester);
        if (ids.isEmpty()) throw new BusinessRuleException("Không tìm thấy học kỳ: " + semester);
        return ids.get(0);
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
        int mw = g.getCourse() != null && g.getCourse().getMidtermWeight() != null
                ? g.getCourse().getMidtermWeight()
                : (g.getMidtermWeight() != null ? g.getMidtermWeight() : 40);
        int fw = g.getCourse() != null && g.getCourse().getFinalWeight() != null
                ? g.getCourse().getFinalWeight()
                : (g.getFinalWeight() != null ? g.getFinalWeight() : 60);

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
                g.getGradeStatus(),
                mw,
                fw
        );
    }
}
