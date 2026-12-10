package vn.edu.ctu.distributed.agent;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentAdminSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentGradeSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterCourseSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterStudentSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSnapshotMeta;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSubjectSnapshotItem;
import vn.edu.ctu.distributed.config.AgentProperties;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.AppUser;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.domain.Subject;
import vn.edu.ctu.distributed.domain.SubjectVersion;
import vn.edu.ctu.distributed.domain.Teacher;
import vn.edu.ctu.distributed.domain.TuitionContract;
import vn.edu.ctu.distributed.repository.AppUserRepository;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.SubjectRepository;
import vn.edu.ctu.distributed.repository.SubjectVersionRepository;
import vn.edu.ctu.distributed.repository.TeacherRepository;
import vn.edu.ctu.distributed.repository.TuitionContractRepository;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherResponse;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserResponse;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Periodically snapshots all YugabyteDB domain tables and cluster node telemetry
 * into Redis (`agent:snapshot:*`) every 5 seconds so AI Agent queries never touch YugabyteDB.
 */
@Component
public class AgentRedisSyncScheduler {

    private static final Logger log = LoggerFactory.getLogger(AgentRedisSyncScheduler.class);

    private final AgentProperties agentProperties;
    private final ClusterNodeProperties clusterProperties;
    private final DepartmentRepository departmentRepository;
    private final StudentRepository studentRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentGradeRepository gradeRepository;
    private final TuitionContractRepository contractRepository;
    private final SubjectRepository subjectRepository;
    private final SubjectVersionRepository subjectVersionRepository;
    private final TeacherRepository teacherRepository;
    private final AppUserRepository appUserRepository;
    private final AcademicYearService academicYearService;
    private final ClusterMonitorService clusterMonitorService;
    private final JdbcTemplate jdbcTemplate;
    private final StringRedisTemplate masterRedis;
    private final ObjectMapper objectMapper;

    public AgentRedisSyncScheduler(
            AgentProperties agentProperties,
            ClusterNodeProperties clusterProperties,
            DepartmentRepository departmentRepository,
            StudentRepository studentRepository,
            CourseRepository courseRepository,
            EnrollmentGradeRepository gradeRepository,
            TuitionContractRepository contractRepository,
            SubjectRepository subjectRepository,
            SubjectVersionRepository subjectVersionRepository,
            TeacherRepository teacherRepository,
            AppUserRepository appUserRepository,
            AcademicYearService academicYearService,
            ClusterMonitorService clusterMonitorService,
            JdbcTemplate jdbcTemplate,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            ObjectMapper objectMapper
    ) {
        this.agentProperties = agentProperties;
        this.clusterProperties = clusterProperties;
        this.departmentRepository = departmentRepository;
        this.studentRepository = studentRepository;
        this.courseRepository = courseRepository;
        this.gradeRepository = gradeRepository;
        this.contractRepository = contractRepository;
        this.subjectRepository = subjectRepository;
        this.subjectVersionRepository = subjectVersionRepository;
        this.teacherRepository = teacherRepository;
        this.appUserRepository = appUserRepository;
        this.academicYearService = academicYearService;
        this.clusterMonitorService = clusterMonitorService;
        this.jdbcTemplate = jdbcTemplate;
        this.masterRedis = masterRedis;
        this.objectMapper = objectMapper;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        log.info("[AgentSync] Starting DB -> Redis snapshot scheduler on Node {} (enabled={}, intervalMs={})",
                clusterProperties.getNodeId(), agentProperties.isSyncEnabled(), agentProperties.getSyncIntervalMs());
        scheduledSync();
    }

    @Scheduled(fixedDelayString = "${app.agent.sync-interval-ms}")
    public void scheduledSync() {
        if (!agentProperties.isSyncEnabled()) {
            return;
        }
        try {
            long lockTtlMs = Math.max(1000L, Math.min(4500L, agentProperties.getSyncIntervalMs() - 500L));
            Boolean acquired = masterRedis.opsForValue().setIfAbsent(
                    AgentSnapshotModels.KEY_SYNC_LOCK,
                    "node-" + clusterProperties.getNodeId(),
                    Duration.ofMillis(lockTtlMs)
            );
            if (Boolean.FALSE.equals(acquired)) {
                log.debug("[AgentSync] Skipping tick on Node {}: another node holds sync lock",
                        clusterProperties.getNodeId());
                return;
            }
            syncSnapshotInternal();
        } catch (Exception ex) {
            log.warn("[AgentSync] Periodic DB -> Redis snapshot failed on Node {}: {}",
                    clusterProperties.getNodeId(), ex.getMessage());
        }
    }

    /**
     * Immediately refreshes Redis snapshots after a confirmed Agent mutation without waiting
     * for the next 5-second scheduler tick. Errors are logged and suppressed so the write response succeeds.
     */
    public void forceSyncNowSafely() {
        if (!agentProperties.isSyncEnabled()) {
            return;
        }
        try {
            log.info("[AgentSync] Triggering immediate post-write DB -> Redis snapshot refresh on Node {}",
                    clusterProperties.getNodeId());
            syncSnapshotInternal();
        } catch (Exception ex) {
            log.warn("[AgentSync] Post-write snapshot refresh warning on Node {}: {}",
                    clusterProperties.getNodeId(), ex.getMessage());
        }
    }

    public void syncSnapshotInternal() throws Exception {
        long startNs = System.nanoTime();
        LocalDate now = LocalDate.now();

        List<DepartmentResponse> departments = departmentRepository.findAll(Sort.by("deptId")).stream()
                .map(this::toDepartmentDto)
                .toList();

        List<Student> studentEntities = studentRepository.findAll(Sort.by("studentId"));
        List<StudentResponse> students = studentEntities.stream()
                .map(this::toStudentDto)
                .toList();

        List<AgentSemesterSnapshotItem> semesters = queryTable(
                "SELECT id_hoc_ky, ma_hoc_ky, ten_hoc_ky, hoc_ky_so, id_nam_hoc, id_khoa FROM hoc_ky ORDER BY id_hoc_ky ASC",
                (rs, rowNum) -> new AgentSemesterSnapshotItem(
                        toNullableInt(rs, "id_hoc_ky"),
                        rs.getString("ma_hoc_ky"),
                        rs.getString("ten_hoc_ky"),
                        toNullableInt(rs, "hoc_ky_so"),
                        toNullableInt(rs, "id_nam_hoc"),
                        toNullableInt(rs, "id_khoa")
                )
        );

        List<AgentSemesterStudentSnapshotItem> semesterStudents = queryTable(
                "SELECT id_hoc_ky, ma_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai FROM hoc_ky_sinh_vien ORDER BY id_hoc_ky ASC, ma_sinh_vien ASC",
                (rs, rowNum) -> new AgentSemesterStudentSnapshotItem(
                        toNullableInt(rs, "id_hoc_ky"),
                        rs.getString("ma_sinh_vien"),
                        toNullableInt(rs, "so_tin_chi_dang_ky"),
                        rs.getBigDecimal("gpa_hoc_ky"),
                        rs.getString("trang_thai")
                )
        );

        List<AgentSemesterCourseSnapshotItem> semesterCourses = queryTable(
                "SELECT id_hoc_ky, ma_hoc_phan, giang_vien, so_luong_dang_ky, don_gia_tin_chi, ti_le_qt, ti_le_thi, ngay_bat_dau, ngay_ket_thuc, ngay_huy, trang_thai FROM hoc_ky_hoc_phan ORDER BY id_hoc_ky ASC, ma_hoc_phan ASC",
                (rs, rowNum) -> new AgentSemesterCourseSnapshotItem(
                        toNullableInt(rs, "id_hoc_ky"),
                        rs.getString("ma_hoc_phan"),
                        rs.getString("giang_vien"),
                        toNullableInt(rs, "so_luong_dang_ky"),
                        toNullableLong(rs, "don_gia_tin_chi"),
                        toNullableInt(rs, "ti_le_qt"),
                        toNullableInt(rs, "ti_le_thi"),
                        toLocalDate(rs, "ngay_bat_dau"),
                        toLocalDate(rs, "ngay_ket_thuc"),
                        toLocalDate(rs, "ngay_huy"),
                        rs.getString("trang_thai")
                )
        );

        Map<String, int[]> weightsByCourseId = new HashMap<>(semesterCourses.size() * 2);
        for (AgentSemesterCourseSnapshotItem item : semesterCourses) {
            if (item.courseId() != null && item.midtermWeight() != null && item.finalWeight() != null) {
                weightsByCourseId.putIfAbsent(item.courseId(), new int[]{item.midtermWeight(), item.finalWeight()});
            }
        }

        List<Course> courseEntities = courseRepository.findAll(Sort.by("courseId"));
        Map<String, String> courseStatusById = new HashMap<>(courseEntities.size() * 2);
        List<CourseResponse> courses = courseEntities.stream()
                .map(c -> {
                    String computedStatus = c.computeStatus(now);
                    courseStatusById.put(c.getCourseId(), computedStatus);
                    return toCourseDto(c, computedStatus, c.canRegister(now), weightsByCourseId);
                })
                .toList();

        List<AgentGradeSnapshotItem> grades = gradeRepository.findAll().stream()
                .map(g -> toGradeSnapshot(g, courseStatusById, weightsByCourseId, now))
                .toList();

        List<ContractResponse> contracts = contractRepository.findAll(Sort.by("contractCode")).stream()
                .map(this::toContractDto)
                .toList();

        List<AcademicYearDto> academicYears = academicYearService.getAcademicYears();

        List<AgentSubjectSnapshotItem> subjects = subjectRepository.findAll(Sort.by("subjectCode")).stream()
                .map(this::toSubjectSnapshot)
                .toList();

        List<SubjectResponse> subjectVersions = subjectVersionRepository.findAll(Sort.by("id")).stream()
                .map(this::toSubjectVersionDto)
                .toList();

        List<TeacherResponse> teachers = teacherRepository.findAll(Sort.by("id")).stream()
                .map(this::toTeacherDto)
                .toList();

        List<UserResponse> users = appUserRepository.findAll(Sort.by("id")).stream()
                .map(this::toUserDto)
                .toList();

        List<AgentAdminSnapshotItem> admins = queryTableSafely(
                "quan_tri_vien",
                "SELECT id, ten_dang_nhap, ho_ten, vai_tro FROM quan_tri_vien ORDER BY id ASC",
                (rs, rowNum) -> new AgentAdminSnapshotItem(
                        toNullableInt(rs, "id"),
                        rs.getString("ten_dang_nhap"),
                        rs.getString("ho_ten"),
                        rs.getString("vai_tro")
                )
        );

        ClusterNodesResponse clusterNodes = clusterMonitorService.getClusterNodes();

        Map<String, String> snapshotBatch = new LinkedHashMap<>(24);
        snapshotBatch.put(AgentSnapshotModels.KEY_DEPARTMENTS, objectMapper.writeValueAsString(departments));
        snapshotBatch.put(AgentSnapshotModels.KEY_STUDENTS, objectMapper.writeValueAsString(students));
        snapshotBatch.put(AgentSnapshotModels.KEY_COURSES, objectMapper.writeValueAsString(courses));
        snapshotBatch.put(AgentSnapshotModels.KEY_GRADES, objectMapper.writeValueAsString(grades));
        snapshotBatch.put(AgentSnapshotModels.KEY_CONTRACTS, objectMapper.writeValueAsString(contracts));
        snapshotBatch.put(AgentSnapshotModels.KEY_ACADEMIC_YEARS, objectMapper.writeValueAsString(academicYears));
        snapshotBatch.put(AgentSnapshotModels.KEY_SEMESTERS, objectMapper.writeValueAsString(semesters));
        snapshotBatch.put(AgentSnapshotModels.KEY_SEMESTER_STUDENTS, objectMapper.writeValueAsString(semesterStudents));
        snapshotBatch.put(AgentSnapshotModels.KEY_SEMESTER_COURSES, objectMapper.writeValueAsString(semesterCourses));
        snapshotBatch.put(AgentSnapshotModels.KEY_SUBJECTS, objectMapper.writeValueAsString(subjects));
        snapshotBatch.put(AgentSnapshotModels.KEY_SUBJECT_VERSIONS, objectMapper.writeValueAsString(subjectVersions));
        snapshotBatch.put(AgentSnapshotModels.KEY_TEACHERS, objectMapper.writeValueAsString(teachers));
        snapshotBatch.put(AgentSnapshotModels.KEY_USERS, objectMapper.writeValueAsString(users));
        snapshotBatch.put(AgentSnapshotModels.KEY_ADMINS, objectMapper.writeValueAsString(admins));
        snapshotBatch.put(AgentSnapshotModels.KEY_CLUSTER_NODES, objectMapper.writeValueAsString(clusterNodes));

        for (Student s : studentEntities) {
            if (s.getGpa() != null) {
                masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, s.getStudentId(), s.getGpa().doubleValue());
            } else {
                masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, s.getStudentId());
            }
        }

        double durationMs = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 10.0) / 10.0;
        AgentSnapshotMeta meta = new AgentSnapshotMeta(
                Instant.now(),
                clusterProperties.getNodeId(),
                departments.size(),
                students.size(),
                courses.size(),
                grades.size(),
                contracts.size(),
                academicYears.size(),
                semesters.size(),
                semesterStudents.size(),
                semesterCourses.size(),
                subjects.size(),
                subjectVersions.size(),
                teachers.size(),
                users.size(),
                admins.size(),
                durationMs
        );
        snapshotBatch.put(AgentSnapshotModels.KEY_META, objectMapper.writeValueAsString(meta));
        masterRedis.opsForValue().multiSet(snapshotBatch);

        log.info(
                "[AgentSync] Node {} synced DB -> Redis in {}ms (depts={}, students={}, courses={}, grades={}, contracts={}, years={}, semesters={}, semStudents={}, semCourses={}, subjects={}, subjectVersions={}, teachers={}, users={}, admins={})",
                clusterProperties.getNodeId(), durationMs, departments.size(), students.size(), courses.size(),
                grades.size(), contracts.size(), academicYears.size(), semesters.size(), semesterStudents.size(),
                semesterCourses.size(), subjects.size(), subjectVersions.size(), teachers.size(), users.size(), admins.size()
        );
    }

    private <T> List<T> queryTable(String sql, RowMapper<T> mapper) {
        List<T> rows = jdbcTemplate.query(sql, mapper);
        return rows != null ? rows : List.of();
    }

    private <T> List<T> queryTableSafely(String tableName, String sql, RowMapper<T> mapper) {
        try {
            return queryTable(sql, mapper);
        } catch (DataAccessException ex) {
            log.warn("[AgentSync] Skipping snapshot for table {} on Node {}: {}",
                    tableName, clusterProperties.getNodeId(), ex.getMessage());
            return List.of();
        }
    }

    private Integer toNullableInt(ResultSet rs, String column) throws SQLException {
        int val = rs.getInt(column);
        return rs.wasNull() ? null : val;
    }

    private Long toNullableLong(ResultSet rs, String column) throws SQLException {
        long val = rs.getLong(column);
        return rs.wasNull() ? null : val;
    }

    private LocalDate toLocalDate(ResultSet rs, String column) throws SQLException {
        java.sql.Date date = rs.getDate(column);
        return date != null ? date.toLocalDate() : null;
    }

    private DepartmentResponse toDepartmentDto(Department d) {
        return new DepartmentResponse(
                d.getDeptId(),
                d.getDeptCode(),
                d.getDeptName(),
                d.getFacultyHead(),
                d.getBaseNodeAffinity()
        );
    }

    private StudentResponse toStudentDto(Student s) {
        Department dept = s.getDepartment();
        return new StudentResponse(
                s.getStudentId(),
                s.getFullName(),
                s.getDob(),
                s.getGender(),
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                s.getGpa(),
                s.getGpaTrend(),
                s.getAcademicStatus(),
                s.getUpdatedAt()
        );
    }

    private CourseResponse toCourseDto(
            Course c,
            String computedStatus,
            boolean canReg,
            Map<String, int[]> weightsByCourseId
    ) {
        Department dept = c.getDepartment();
        int[] weights = weightsByCourseId.get(c.getCourseId());
        Integer midtermWeight = weights != null ? weights[0] : c.getMidtermWeight();
        Integer finalWeight = weights != null ? weights[1] : c.getFinalWeight();
        return new CourseResponse(
                c.getCourseId(),
                c.getCourseName(),
                c.getCredits(),
                c.getSemester(),
                c.getLecturerName(),
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                c.getEnrolledCount(),
                c.getRegistrationStartDate(),
                c.getStartDate(),
                c.getEndDate(),
                c.getCancelledDate(),
                computedStatus,
                canReg,
                midtermWeight,
                finalWeight,
                c.getSubjectVersion() != null ? c.getSubjectVersion().getId() : null
        );
    }

    private AgentGradeSnapshotItem toGradeSnapshot(
            EnrollmentGrade g,
            Map<String, String> courseStatusById,
            Map<String, int[]> weightsByCourseId,
            LocalDate now
    ) {
        Student s = g.getStudent();
        Course c = g.getCourse();
        String courseId = c != null ? c.getCourseId() : null;
        String courseStatus = courseId != null
                ? courseStatusById.getOrDefault(courseId, c.computeStatus(now))
                : "UNKNOWN";
        if (c != null && !java.util.Objects.equals(g.getSemester(), c.getSemester())) {
            courseStatus = c.getStatusForSemester(g.getSemester());
        }
        int[] weights = courseId != null ? weightsByCourseId.get(courseId) : null;
        Integer midtermWeight = weights != null ? weights[0] : (c != null ? c.getMidtermWeight() : null);
        Integer finalWeight = weights != null ? weights[1] : (c != null ? c.getFinalWeight() : null);
        return new AgentGradeSnapshotItem(
                g.getEnrollmentId(),
                s != null ? s.getStudentId() : null,
                s != null ? s.getFullName() : null,
                courseId,
                c != null ? c.getCourseName() : null,
                c != null ? c.getCredits() : null,
                courseStatus,
                g.getSemester(),
                g.getMidtermScore(),
                g.getFinalScore(),
                g.getTotalScore(),
                g.getLetterGrade(),
                g.getAcademicRank(),
                g.getGradeStatus(),
                midtermWeight,
                finalWeight
        );
    }

    private ContractResponse toContractDto(TuitionContract c) {
        Student s = c.getStudent();
        Department dept = s != null ? s.getDepartment() : null;
        return new ContractResponse(
                c.getContractId(),
                c.getContractCode(),
                s != null ? s.getStudentId() : null,
                s != null ? s.getFullName() : null,
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                c.getSemester(),
                c.getTuitionAmount(),
                c.getScholarshipDeduction(),
                c.getPaidAmount(),
                c.getAmountDue(),
                c.getPaymentStatus(),
                c.getDueDate(),
                c.getContractDate(),
                c.getUpdatedAt()
        );
    }

    private AgentSubjectSnapshotItem toSubjectSnapshot(Subject s) {
        return new AgentSubjectSnapshotItem(
                s.getSubjectCode(),
                s.getCurrentVersion(),
                s.getCreatedAt(),
                s.getUpdatedAt()
        );
    }

    private SubjectResponse toSubjectVersionDto(SubjectVersion v) {
        Subject subject = v.getSubject();
        Department dept = v.getDepartment();
        return new SubjectResponse(
                v.getId(),
                subject != null ? subject.getSubjectCode() : null,
                v.getCourseCode(),
                v.getSubjectName(),
                v.getCredits(),
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                v.getMidtermWeight(),
                v.getFinalWeight(),
                v.getDescription(),
                v.getVersion(),
                v.getActive(),
                v.getCreatedAt()
        );
    }

    private TeacherResponse toTeacherDto(Teacher t) {
        return new TeacherResponse(
                t.getId(),
                t.getFullName(),
                t.getEmail(),
                t.getPhone(),
                t.getDegree(),
                t.getCreatedAt()
        );
    }

    private UserResponse toUserDto(AppUser u) {
        return new UserResponse(
                u.getId(),
                u.getUsername(),
                u.getFullName(),
                u.getEmail(),
                u.getRole(),
                u.getStatus(),
                u.getCreatedAt(),
                u.getUpdatedAt()
        );
    }
}
