package vn.edu.ctu.distributed.agent;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentGradeSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSnapshotMeta;
import vn.edu.ctu.distributed.config.AgentProperties;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.domain.TuitionContract;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.TuitionContractRepository;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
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
    private final AcademicYearService academicYearService;
    private final ClusterMonitorService clusterMonitorService;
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
            AcademicYearService academicYearService,
            ClusterMonitorService clusterMonitorService,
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
        this.academicYearService = academicYearService;
        this.clusterMonitorService = clusterMonitorService;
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

        List<Course> courseEntities = courseRepository.findAll(Sort.by("courseId"));
        Map<String, String> courseStatusById = new HashMap<>(courseEntities.size() * 2);
        List<CourseResponse> courses = courseEntities.stream()
                .map(c -> {
                    String computedStatus = c.computeStatus(now);
                    courseStatusById.put(c.getCourseId(), computedStatus);
                    return toCourseDto(c, computedStatus, c.canRegister(now));
                })
                .toList();

        List<AgentGradeSnapshotItem> grades = gradeRepository.findAll().stream()
                .map(g -> toGradeSnapshot(g, courseStatusById, now))
                .toList();

        List<ContractResponse> contracts = contractRepository.findAll(Sort.by("contractCode")).stream()
                .map(this::toContractDto)
                .toList();

        List<AcademicYearDto> academicYears = academicYearService.getAcademicYears();
        ClusterNodesResponse clusterNodes = clusterMonitorService.getClusterNodes();

        writeJson(AgentSnapshotModels.KEY_DEPARTMENTS, departments);
        writeJson(AgentSnapshotModels.KEY_STUDENTS, students);
        writeJson(AgentSnapshotModels.KEY_COURSES, courses);
        writeJson(AgentSnapshotModels.KEY_GRADES, grades);
        writeJson(AgentSnapshotModels.KEY_CONTRACTS, contracts);
        writeJson(AgentSnapshotModels.KEY_ACADEMIC_YEARS, academicYears);
        writeJson(AgentSnapshotModels.KEY_CLUSTER_NODES, clusterNodes);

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
                durationMs
        );
        writeJson(AgentSnapshotModels.KEY_META, meta);

        log.info("[AgentSync] Node {} synced DB -> Redis in {}ms (depts={}, students={}, courses={}, grades={}, contracts={}, years={})",
                clusterProperties.getNodeId(), durationMs, departments.size(), students.size(), courses.size(),
                grades.size(), contracts.size(), academicYears.size());
    }

    private void writeJson(String key, Object value) throws Exception {
        masterRedis.opsForValue().set(key, objectMapper.writeValueAsString(value));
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

    private CourseResponse toCourseDto(Course c, String computedStatus, boolean canReg) {
        Department dept = c.getDepartment();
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
                c.getMidtermWeight(),
                c.getFinalWeight()
        );
    }

    private AgentGradeSnapshotItem toGradeSnapshot(
            EnrollmentGrade g,
            Map<String, String> courseStatusById,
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
                c != null ? c.getMidtermWeight() : null,
                c != null ? c.getFinalWeight() : null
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
}
