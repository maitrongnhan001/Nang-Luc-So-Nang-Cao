package vn.edu.ctu.distributed.agent;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Shared Redis snapshot key constants and serialized snapshot records used by
 * {@link AgentRedisSyncScheduler} and {@link AgentRedisQueryService}.
 */
public final class AgentSnapshotModels {

    private AgentSnapshotModels() {}

    public static final String KEY_DEPARTMENTS = "agent:snapshot:departments";
    public static final String KEY_STUDENTS = "agent:snapshot:students";
    public static final String KEY_COURSES = "agent:snapshot:courses";
    public static final String KEY_GRADES = "agent:snapshot:grades";
    public static final String KEY_CONTRACTS = "agent:snapshot:contracts";
    public static final String KEY_ACADEMIC_YEARS = "agent:snapshot:academic_years";
    public static final String KEY_SEMESTERS = "agent:snapshot:semesters";
    public static final String KEY_SEMESTER_STUDENTS = "agent:snapshot:semester_students";
    public static final String KEY_SEMESTER_COURSES = "agent:snapshot:semester_courses";
    public static final String KEY_SUBJECTS = "agent:snapshot:subjects";
    public static final String KEY_SUBJECT_VERSIONS = "agent:snapshot:subject_versions";
    public static final String KEY_TEACHERS = "agent:snapshot:teachers";
    public static final String KEY_USERS = "agent:snapshot:users";
    public static final String KEY_ADMINS = "agent:snapshot:admins";
    public static final String KEY_CLUSTER_NODES = "agent:snapshot:cluster_nodes";
    public static final String KEY_META = "agent:snapshot:meta";
    public static final String KEY_SYNC_LOCK = "agent:snapshot:sync_lock";

    public record AgentGradeSnapshotItem(
            Long enrollmentId,
            String studentId,
            String fullName,
            String courseId,
            String courseName,
            Integer credits,
            String courseStatus,
            String semester,
            BigDecimal midtermScore,
            BigDecimal finalScore,
            BigDecimal totalScore,
            String letterGrade,
            String academicRank,
            String gradeStatus,
            Integer midtermWeight,
            Integer finalWeight
    ) {}

    public record AgentSemesterSnapshotItem(
            Integer semesterId,
            String semesterCode,
            String semesterName,
            Integer semesterNumber,
            Integer academicYearId,
            Integer deptId
    ) {}

    public record AgentSemesterStudentSnapshotItem(
            Integer semesterId,
            String studentId,
            Integer registeredCredits,
            BigDecimal semesterGpa,
            String status
    ) {}

    public record AgentSemesterCourseSnapshotItem(
            Integer semesterId,
            String courseId,
            String lecturerName,
            Integer enrolledCount,
            Long tuitionPerCredit,
            Integer midtermWeight,
            Integer finalWeight,
            LocalDate registrationStartDate,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate cancelledDate,
            String status
    ) {}

    public record AgentSubjectSnapshotItem(
            String subjectCode,
            Integer currentVersion,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record AgentAdminSnapshotItem(
            Integer id,
            String username,
            String fullName,
            String role
    ) {}

    public record AgentSnapshotMeta(
            Instant syncedAt,
            int syncedByNode,
            int departments,
            int students,
            int courses,
            int grades,
            int contracts,
            int academicYears,
            int semesters,
            int semesterStudents,
            int semesterCourses,
            int subjects,
            int subjectVersions,
            int teachers,
            int users,
            int admins,
            double durationMs
    ) {}
}
