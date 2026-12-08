package vn.edu.ctu.distributed.agent;

import java.math.BigDecimal;
import java.time.Instant;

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

    public record AgentSnapshotMeta(
            Instant syncedAt,
            int syncedByNode,
            int departments,
            int students,
            int courses,
            int grades,
            int contracts,
            int academicYears,
            double durationMs
    ) {}
}
