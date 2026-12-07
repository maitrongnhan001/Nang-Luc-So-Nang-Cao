package vn.edu.ctu.distributed;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.DefaultTypedTuple;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.ZSetOperations;
import vn.edu.ctu.distributed.agent.AgentRedisQueryService;
import vn.edu.ctu.distributed.agent.AgentRedisSyncScheduler;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentGradeSnapshotItem;
import vn.edu.ctu.distributed.common.AppConstants;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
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
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.AnalyticsStatsResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.LeaderboardResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.OnlinePresenceResponse;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodeItem;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.RedisNodeStatus;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.YsqlNodeStatus;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractSummaryResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseGradesResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseListResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.TranscriptResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentListResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentSummaryResponse;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AgentRedisSyncAndQueryTest {

    private Map<String, String> redisValues;
    private Map<String, Map<String, Double>> redisZSets;
    private Map<String, Map<Object, Object>> redisHashes;
    private StringRedisTemplate redisTemplate;

    private AgentProperties agentProperties;
    private ClusterNodeProperties clusterProperties;
    private DepartmentRepository departmentRepository;
    private StudentRepository studentRepository;
    private CourseRepository courseRepository;
    private EnrollmentGradeRepository gradeRepository;
    private TuitionContractRepository contractRepository;
    private AcademicYearService academicYearService;
    private ClusterMonitorService clusterMonitorService;

    private ObjectMapper objectMapper;
    private AgentRedisSyncScheduler scheduler;
    private AgentRedisQueryService queryService;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        redisValues = new ConcurrentHashMap<>();
        redisZSets = new ConcurrentHashMap<>();
        redisHashes = new ConcurrentHashMap<>();

        redisTemplate = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        ZSetOperations<String, String> zSetOps = mock(ZSetOperations.class);
        HashOperations<String, Object, Object> hashOps = mock(HashOperations.class);

        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(redisTemplate.opsForZSet()).thenReturn(zSetOps);
        when(redisTemplate.opsForHash()).thenReturn(hashOps);

        when(valueOps.get(any())).thenAnswer(inv -> {
            Object k = inv.getArgument(0);
            return k != null ? redisValues.get(String.valueOf(k)) : null;
        });
        doAnswer(inv -> {
            redisValues.put(inv.getArgument(0), inv.getArgument(1));
            return null;
        }).when(valueOps).set(anyString(), anyString());
        when(valueOps.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            String val = inv.getArgument(1);
            return redisValues.putIfAbsent(key, val) == null;
        });

        when(zSetOps.add(anyString(), anyString(), anyDouble())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            String member = inv.getArgument(1);
            double score = inv.getArgument(2);
            redisZSets.computeIfAbsent(key, ignored -> new ConcurrentHashMap<>()).put(member, score);
            return true;
        });
        when(zSetOps.remove(anyString(), any())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            Map<String, Double> map = redisZSets.get(key);
            if (map == null) {
                return 0L;
            }
            long removed = 0L;
            Object[] rawArgs = inv.getArguments();
            for (int i = 1; i < rawArgs.length; i++) {
                Object arg = rawArgs[i];
                if (arg instanceof Object[] nested) {
                    for (Object item : nested) {
                        if (map.remove(String.valueOf(item)) != null) {
                            removed++;
                        }
                    }
                } else if (map.remove(String.valueOf(arg)) != null) {
                    removed++;
                }
            }
            return removed;
        });
        when(zSetOps.reverseRangeWithScores(anyString(), anyLong(), anyLong())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            long start = inv.getArgument(1);
            long end = inv.getArgument(2);
            Map<String, Double> map = redisZSets.getOrDefault(key, Map.of());
            List<ZSetOperations.TypedTuple<String>> sorted = map.entrySet().stream()
                    .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder())
                            .thenComparing(Map.Entry::getKey))
                    .skip(Math.max(0, start))
                    .limit(Math.max(0, end - start + 1))
                    .<ZSetOperations.TypedTuple<String>>map(e -> new DefaultTypedTuple<>(e.getKey(), e.getValue()))
                    .toList();
            return new LinkedHashSet<>(sorted);
        });

        when(hashOps.entries(any())).thenAnswer(inv -> {
            Object k = inv.getArgument(0);
            return k != null ? redisHashes.getOrDefault(String.valueOf(k), Map.of()) : Map.of();
        });

        agentProperties = new AgentProperties();
        agentProperties.setSyncEnabled(true);
        agentProperties.setSyncIntervalMs(5000L);

        clusterProperties = new ClusterNodeProperties();
        clusterProperties.setNodeId(1);

        departmentRepository = mock(DepartmentRepository.class);
        studentRepository = mock(StudentRepository.class);
        courseRepository = mock(CourseRepository.class);
        gradeRepository = mock(EnrollmentGradeRepository.class);
        contractRepository = mock(TuitionContractRepository.class);
        academicYearService = mock(AcademicYearService.class);
        clusterMonitorService = mock(ClusterMonitorService.class);

        objectMapper = new ObjectMapper().findAndRegisterModules();
        scheduler = new AgentRedisSyncScheduler(
                agentProperties,
                clusterProperties,
                departmentRepository,
                studentRepository,
                courseRepository,
                gradeRepository,
                contractRepository,
                academicYearService,
                clusterMonitorService,
                redisTemplate,
                objectMapper
        );
        queryService = new AgentRedisQueryService(redisTemplate, objectMapper, clusterProperties);
    }

    @Test
    void shouldSyncSnapshotsAndServeAllAgentQueriesStrictlyFromRedis() {
        stubDomainFixtures();

        long nowMin = System.currentTimeMillis() / 60_000L;
        redisValues.put(RedisDataSeeder.pageViewsKey(), "31000");
        redisValues.put(RedisDataSeeder.uniqueVisitorsKey(), "1500");
        redisValues.put(RedisDataSeeder.KEY_CACHE_HITS, "950");
        redisValues.put(RedisDataSeeder.KEY_CACHE_MISSES, "50");
        redisHashes.put(RedisDataSeeder.hourlyViewsKey(), new HashMap<>(Map.of("08:00", "2100", "09:00", "3200")));
        redisZSets.computeIfAbsent(RedisDataSeeder.KEY_ONLINE_USERS, ignored -> new ConcurrentHashMap<>())
                .put("SV20240001", (double) (nowMin - 2));

        scheduler.scheduledSync();

        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_DEPARTMENTS));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_STUDENTS));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_COURSES));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_GRADES));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_CONTRACTS));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_ACADEMIC_YEARS));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_CLUSTER_NODES));
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_META));
        assertNotNull(redisZSets.get(RedisDataSeeder.KEY_LEADERBOARD));
        assertFalse(redisZSets.get(RedisDataSeeder.KEY_LEADERBOARD).containsKey("SV20240003"));

        // Reset repository interaction counts after sync so we prove queries do not touch DB
        clearInvocations(
                departmentRepository,
                studentRepository,
                courseRepository,
                gradeRepository,
                contractRepository,
                academicYearService,
                clusterMonitorService
        );

        DepartmentListResponse depts = queryService.listDepartments();
        assertEquals(2, depts.items().size());
        DepartmentResponse cntt = queryService.findDepartment(1, true);
        assertEquals("Công nghệ Thông tin", cntt.deptName());
        assertThrows(ResourceNotFoundException.class, () -> queryService.findDepartment(99, true));

        StudentSummaryResponse studentSummary = queryService.getStudentSummary();
        assertEquals(3L, studentSummary.totalStudents());
        assertEquals(2L, studentSummary.activeStudents());
        assertEquals(1L, studentSummary.onLeaveStudents());
        assertEquals(0L, studentSummary.graduatedStudents());

        PagedResponse<StudentResponse> searchRes = queryService.searchStudents(1, "ACTIVE", "anh", 0, 10);
        assertEquals(1, searchRes.totalItems());
        assertEquals("SV20240001", searchRes.items().get(0).studentId());

        StudentResponse s1 = queryService.getStudent("SV20240001", false);
        assertEquals("Nguyễn Minh Anh", s1.fullName());
        assertThrows(ResourceNotFoundException.class, () -> queryService.getStudent("SV99999999", true));
        assertTrue(queryService.generateNextStudentId().startsWith("SV"));

        CourseListResponse courses = queryService.listCourses("2024 - 2025 HK1", 1, null);
        assertEquals(2, courses.items().size());
        assertTrue(queryService.courseExists("cs101"));
        assertFalse(queryService.courseExists("NOPE"));

        CourseGradesResponse courseGrades = queryService.getCourseGrades("CS101", false);
        assertEquals(1, courseGrades.items().size());
        assertEquals(new BigDecimal("8.8"), courseGrades.items().get(0).totalScore());

        TranscriptResponse transcript = queryService.getStudentTranscript("SV20240001", false);
        assertEquals(1, transcript.semesters().size());
        assertEquals(1, transcript.semesters().get(0).courses().size());
        assertEquals("CS101", transcript.semesters().get(0).courses().get(0).courseId());

        AgentGradeSnapshotItem gradeItem = queryService.findEnrollment(101L, false);
        assertEquals("CS101", gradeItem.courseId());

        ContractSummaryResponse contractSummary = queryService.getContractSummary("2024 - 2025 HK1");
        assertEquals(10_000_000L, contractSummary.totalReceivable());
        assertEquals(5_000_000L, contractSummary.totalCollected());
        assertEquals(1_000_000L, contractSummary.totalScholarship());
        assertEquals(4_000_000L, contractSummary.totalDebt());

        PagedResponse<ContractResponse> pendingContracts = queryService.searchContracts("2024 - 2025 HK1", null, "PENDING", null, 0, 10);
        assertEquals(1, pendingContracts.totalItems());
        assertEquals("HD-2024-002", pendingContracts.items().get(0).contractCode());

        assertEquals("HD-2024-001", queryService.findContract(201L, true).contractCode());

        Map<String, Object> tuition = queryService.calculateTuition("SV20240001", "2024 - 2025 HK1", false);
        assertEquals(3, tuition.get("credits"));
        assertEquals(3L * AppConstants.TUITION_PRICE_PER_CREDIT, ((Number) tuition.get("tuitionAmount")).longValue());

        assertEquals(1, queryService.listAcademicYears().size());
        assertTrue(queryService.academicYearExists("2024 - 2025"));

        AnalyticsStatsResponse stats = queryService.getAnalyticsStats();
        assertEquals(31000L, stats.pageViewsToday());
        assertEquals(3L, stats.totalStudents());
        assertEquals(2, stats.hourlyViews().size());

        OnlinePresenceResponse online = queryService.getOnlineUsers();
        assertEquals(1, online.count());
        assertEquals("SV20240001", online.users().get(0).studentId());

        LeaderboardResponse leaderboard = queryService.getGpaLeaderboard(null, 5);
        assertEquals(2, leaderboard.items().size());
        assertEquals("SV20240001", leaderboard.items().get(0).studentId());
        assertEquals("SV20240002", leaderboard.items().get(1).studentId());

        ClusterNodesResponse nodes = queryService.getClusterNodes();
        assertEquals(3, nodes.replicationFactor());
        assertTrue(nodes.clusterStable());

        verifyNoInteractions(
                departmentRepository,
                studentRepository,
                courseRepository,
                gradeRepository,
                contractRepository,
                academicYearService,
                clusterMonitorService
        );
    }

    @Test
    void shouldSkipScheduledTickWhenDistributedLockHeldAndRefreshImmediatelyOnForceSync() {
        stubDomainFixtures();
        redisValues.put(AgentSnapshotModels.KEY_SYNC_LOCK, "node-2");

        scheduler.scheduledSync();
        verifyNoInteractions(departmentRepository, studentRepository, courseRepository, gradeRepository, contractRepository);
        assertNull(redisValues.get(AgentSnapshotModels.KEY_STUDENTS));

        // forceSyncNowSafely bypasses the 5s tick lock after a confirmed mutation
        scheduler.forceSyncNowSafely();
        assertNotNull(redisValues.get(AgentSnapshotModels.KEY_STUDENTS));
        verify(studentRepository, times(1)).findAll(any(Sort.class));

        // Disabled sync should no-op safely
        agentProperties.setSyncEnabled(false);
        clearInvocations(studentRepository);
        scheduler.scheduledSync();
        scheduler.forceSyncNowSafely();
        verifyNoInteractions(studentRepository);
    }

    @Test
    void shouldSwallowErrorsDuringForceSyncAndFailFastWhenRedisSnapshotIsMissing() {
        when(departmentRepository.findAll(any(Sort.class))).thenThrow(new RuntimeException("YSQL temporary glitch"));
        assertDoesNotThrow(() -> scheduler.forceSyncNowSafely());

        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () -> queryService.listDepartments());
        assertTrue(ex.getMessage().contains(AgentSnapshotModels.KEY_DEPARTMENTS));
        assertThrows(BusinessRuleException.class, () -> queryService.getStudentSummary());
        assertThrows(BusinessRuleException.class, () -> queryService.getClusterNodes());
        assertThrows(BusinessRuleException.class, () -> queryService.getContractSummary(null));
    }

    private void stubDomainFixtures() {
        Department cntt = new Department();
        cntt.setDeptId(1);
        cntt.setDeptCode("CNTT");
        cntt.setDeptName("Công nghệ Thông tin");
        cntt.setFacultyHead("PGS. An");
        cntt.setBaseNodeAffinity(1);

        Department kt = new Department();
        kt.setDeptId(2);
        kt.setDeptCode("KT");
        kt.setDeptName("Kinh tế");
        kt.setFacultyHead("TS. Bình");
        kt.setBaseNodeAffinity(2);

        Student s1 = new Student();
        s1.setStudentId("SV20240001");
        s1.setFullName("Nguyễn Minh Anh");
        s1.setDob(LocalDate.of(2004, 5, 10));
        s1.setGender("FEMALE");
        s1.setDepartment(cntt);
        s1.setGpa(new BigDecimal("3.85"));
        s1.setGpaTrend(new BigDecimal("0.10"));
        s1.setAcademicStatus("ACTIVE");
        s1.setUpdatedAt(Instant.now());

        Student s2 = new Student();
        s2.setStudentId("SV20240002");
        s2.setFullName("Trần Hoàng Nam");
        s2.setDob(LocalDate.of(2004, 8, 20));
        s2.setGender("MALE");
        s2.setDepartment(kt);
        s2.setGpa(new BigDecimal("3.20"));
        s2.setGpaTrend(new BigDecimal("-0.05"));
        s2.setAcademicStatus("ACTIVE");
        s2.setUpdatedAt(Instant.now());

        Student s3 = new Student();
        s3.setStudentId("SV20240003");
        s3.setFullName("Lê Quỳnh Chi");
        s3.setDob(LocalDate.of(2003, 11, 1));
        s3.setGender("FEMALE");
        s3.setDepartment(cntt);
        s3.setGpa(null);
        s3.setGpaTrend(null);
        s3.setAcademicStatus("ON_LEAVE");
        s3.setUpdatedAt(Instant.now());

        Course c1 = new Course();
        c1.setCourseId("CS101");
        c1.setCourseName("Cơ sở dữ liệu phân tán");
        c1.setCredits(3);
        c1.setSemester("2024 - 2025 HK1");
        c1.setLecturerName("TS. Hùng");
        c1.setDepartment(cntt);
        c1.setEnrolledCount(15);
        c1.setRegistrationStartDate(LocalDate.of(2024, 8, 1));
        c1.setStartDate(LocalDate.of(2024, 9, 1));
        c1.setEndDate(LocalDate.of(2025, 1, 15));
        c1.setStatus("OPEN");

        Course c2 = new Course();
        c2.setCourseId("CS999");
        c2.setCourseName("Học phần đã huỷ");
        c2.setCredits(2);
        c2.setSemester("2024 - 2025 HK1");
        c2.setLecturerName("TS. Lan");
        c2.setDepartment(cntt);
        c2.setEnrolledCount(2);
        c2.setRegistrationStartDate(LocalDate.of(2024, 8, 1));
        c2.setStartDate(LocalDate.of(2024, 9, 1));
        c2.setEndDate(LocalDate.of(2025, 1, 15));
        c2.setCancelledDate(LocalDate.of(2024, 9, 10));
        c2.setStatus("CANCELLED");

        EnrollmentGrade g1 = new EnrollmentGrade();
        g1.setEnrollmentId(101L);
        g1.setStudent(s1);
        g1.setCourse(c1);
        g1.setSemester("2024 - 2025 HK1");
        g1.setMidtermScore(new BigDecimal("8.5"));
        g1.setFinalScore(new BigDecimal("9.0"));
        g1.setTotalScore(new BigDecimal("8.8"));
        g1.setLetterGrade("A");
        g1.setAcademicRank("Xuất sắc");
        g1.setGradeStatus("LOCKED");

        EnrollmentGrade g2 = new EnrollmentGrade();
        g2.setEnrollmentId(102L);
        g2.setStudent(s1);
        g2.setCourse(c2);
        g2.setSemester("2024 - 2025 HK1");
        g2.setMidtermScore(new BigDecimal("7.0"));
        g2.setFinalScore(new BigDecimal("7.0"));
        g2.setTotalScore(new BigDecimal("7.0"));
        g2.setLetterGrade("B");
        g2.setAcademicRank("Khá");
        g2.setGradeStatus("SAVED");

        TuitionContract tc1 = new TuitionContract();
        tc1.setContractId(201L);
        tc1.setContractCode("HD-2024-001");
        tc1.setStudent(s1);
        tc1.setSemester("2024 - 2025 HK1");
        tc1.setTuitionAmount(5_000_000L);
        tc1.setScholarshipDeduction(1_000_000L);
        tc1.setPaidAmount(4_000_000L);
        tc1.setAmountDue(0L);
        tc1.setPaymentStatus("PAID");
        tc1.setContractDate(Instant.now());
        tc1.setUpdatedAt(Instant.now());

        TuitionContract tc2 = new TuitionContract();
        tc2.setContractId(202L);
        tc2.setContractCode("HD-2024-002");
        tc2.setStudent(s2);
        tc2.setSemester("2024 - 2025 HK1");
        tc2.setTuitionAmount(5_000_000L);
        tc2.setScholarshipDeduction(0L);
        tc2.setPaidAmount(1_000_000L);
        tc2.setAmountDue(4_000_000L);
        tc2.setPaymentStatus("PENDING");
        tc2.setContractDate(Instant.now());
        tc2.setUpdatedAt(Instant.now());

        when(departmentRepository.findAll(any(Sort.class))).thenReturn(List.of(cntt, kt));
        when(studentRepository.findAll(any(Sort.class))).thenReturn(List.of(s1, s2, s3));
        when(courseRepository.findAll(any(Sort.class))).thenReturn(List.of(c1, c2));
        when(gradeRepository.findAll()).thenReturn(List.of(g1, g2));
        when(contractRepository.findAll(any(Sort.class))).thenReturn(List.of(tc1, tc2));
        when(academicYearService.getAcademicYears()).thenReturn(List.of(
                new AcademicYearDto(1, "2024 - 2025", 2024, 2025, List.of())
        ));
        when(clusterMonitorService.getClusterNodes()).thenReturn(new ClusterNodesResponse(
                3,
                1,
                true,
                List.of(new ClusterNodeItem(
                        1, "node-01", "100.64.0.1", "UP", "5d", 12, 42, 3,
                        new YsqlNodeStatus(5433, "LEADER", 4, 2),
                        new RedisNodeStatus(6379, "MASTER", 26379, "UP"),
                        Instant.now()
                ))
        ));
    }
}
