package vn.edu.ctu.distributed.agent;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentAdminSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentGradeSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterCourseSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSemesterStudentSnapshotItem;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentSubjectSnapshotItem;
import vn.edu.ctu.distributed.common.AppConstants;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.AnalyticsStatsResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.HourlyViewItem;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.LeaderboardItem;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.LeaderboardResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.OnlinePresenceResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.OnlineUserItem;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractSummaryResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseGradesResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseListResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.GradeEntryResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.SemesterTranscriptItem;
import vn.edu.ctu.distributed.web.dto.GradeDtos.TranscriptResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentListResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentSummaryResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherResponse;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserResponse;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Year;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Pure Redis query and validation lookup service for the AI Agent.
 * Holds ZERO JPA repositories, DataSource, or JDBC dependencies so `/api/agent/chat`
 * never touches YugabyteDB.
 */
@Service
public class AgentRedisQueryService {

    private static final TypeReference<List<DepartmentResponse>> DEPARTMENTS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<StudentResponse>> STUDENTS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<CourseResponse>> COURSES_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentGradeSnapshotItem>> GRADES_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<ContractResponse>> CONTRACTS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AcademicYearDto>> ACADEMIC_YEARS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentSemesterSnapshotItem>> SEMESTERS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentSemesterStudentSnapshotItem>> SEMESTER_STUDENTS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentSemesterCourseSnapshotItem>> SEMESTER_COURSES_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentSubjectSnapshotItem>> SUBJECTS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<SubjectResponse>> SUBJECT_VERSIONS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<TeacherResponse>> TEACHERS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<UserResponse>> USERS_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<AgentAdminSnapshotItem>> ADMINS_TYPE = new TypeReference<>() {};
    private static final TypeReference<ClusterNodesResponse> CLUSTER_NODES_TYPE = new TypeReference<>() {};

    private final StringRedisTemplate localRedis;
    private final ObjectMapper objectMapper;
    private final ClusterNodeProperties props;

    public AgentRedisQueryService(
            StringRedisTemplate localRedis,
            ObjectMapper objectMapper,
            ClusterNodeProperties props
    ) {
        this.localRedis = localRedis;
        this.objectMapper = objectMapper;
        this.props = props;
    }

    // =========================================================================
    // Departments & Students
    // =========================================================================

    public DepartmentListResponse listDepartments() {
        List<DepartmentResponse> items = readSnapshot(AgentSnapshotModels.KEY_DEPARTMENTS, DEPARTMENTS_TYPE);
        return new DepartmentListResponse(items);
    }

    public DepartmentResponse findDepartment(int deptId, boolean english) {
        return readSnapshot(AgentSnapshotModels.KEY_DEPARTMENTS, DEPARTMENTS_TYPE).stream()
                .filter(d -> Objects.equals(d.deptId(), deptId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + deptId,
                        english ? "Department not found: " + deptId : "Không tìm thấy khoa với mã: " + deptId
                ));
    }

    public StudentSummaryResponse getStudentSummary() {
        List<StudentResponse> students = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE);
        long total = students.size();
        long active = students.stream().filter(s -> "ACTIVE".equalsIgnoreCase(s.academicStatus())).count();
        long onLeave = students.stream().filter(s -> "ON_LEAVE".equalsIgnoreCase(s.academicStatus())).count();
        long graduated = students.stream().filter(s -> "GRADUATED".equalsIgnoreCase(s.academicStatus())).count();
        return new StudentSummaryResponse(total, active, onLeave, graduated);
    }

    public PagedResponse<StudentResponse> searchStudents(
            Integer deptId,
            String status,
            String q,
            int page,
            int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        int safePage = Math.max(page, 0);
        String normQ = normalize(q);
        String normStatus = status != null && !status.isBlank() ? status.trim() : null;

        List<StudentResponse> filtered = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE).stream()
                .filter(s -> deptId == null || Objects.equals(s.deptId(), deptId))
                .filter(s -> normStatus == null || normStatus.equalsIgnoreCase(s.academicStatus()))
                .filter(s -> normQ == null
                        || containsIgnoreCase(s.studentId(), normQ)
                        || containsIgnoreCase(s.fullName(), normQ)
                        || containsIgnoreCase(s.deptName(), normQ))
                .sorted(Comparator.comparing(StudentResponse::studentId, Comparator.nullsLast(String::compareTo)))
                .toList();

        return paginate(filtered, safePage, safeSize);
    }

    public StudentResponse getStudent(String studentId, boolean english) {
        String target = studentId != null ? studentId.trim().toUpperCase(Locale.ROOT) : "";
        return readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE).stream()
                .filter(s -> target.equalsIgnoreCase(s.studentId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + target,
                        english ? "Student not found: " + target : "Không tìm thấy sinh viên với mã: " + target
                ));
    }

    public String generateNextStudentId() {
        List<StudentResponse> students = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE);
        Set<String> existingIds = new HashSet<>(students.size() * 2);
        for (StudentResponse s : students) {
            if (s.studentId() != null) {
                existingIds.add(s.studentId().toUpperCase(Locale.ROOT));
            }
        }
        int year = Year.now().getValue();
        long seq = existingIds.size() + 1L;
        String candidate = String.format("SV%d%04d", year, seq);
        while (existingIds.contains(candidate)) {
            seq++;
            candidate = String.format("SV%d%04d", year, seq);
        }
        return candidate;
    }

    // =========================================================================
    // Courses & Grades
    // =========================================================================

    public CourseListResponse listCourses(String semester, Integer deptId, String q) {
        String semFilter = normalize(semester);
        String normQ = normalize(q);

        List<CourseResponse> items = readSnapshot(AgentSnapshotModels.KEY_COURSES, COURSES_TYPE).stream()
                .filter(c -> semFilter == null || containsExactCase(c.semester(), semFilter))
                .filter(c -> deptId == null || Objects.equals(c.deptId(), deptId))
                .filter(c -> normQ == null
                        || containsIgnoreCase(c.courseId(), normQ)
                        || containsIgnoreCase(c.courseName(), normQ)
                        || containsIgnoreCase(c.lecturerName(), normQ))
                .sorted(Comparator.comparing(CourseResponse::courseId, Comparator.nullsLast(String::compareTo)))
                .toList();

        return new CourseListResponse(items);
    }

    public boolean courseExists(String courseId) {
        if (courseId == null || courseId.isBlank()) {
            return false;
        }
        String target = courseId.trim();
        return readSnapshot(AgentSnapshotModels.KEY_COURSES, COURSES_TYPE).stream()
                .anyMatch(c -> target.equalsIgnoreCase(c.courseId()));
    }

    public CourseGradesResponse getCourseGrades(String courseId, boolean english) {
        String target = courseId != null ? courseId.trim().toUpperCase(Locale.ROOT) : "";
        CourseResponse course = readSnapshot(AgentSnapshotModels.KEY_COURSES, COURSES_TYPE).stream()
                .filter(c -> target.equalsIgnoreCase(c.courseId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần: " + target,
                        english ? "Course not found: " + target : "Không tìm thấy học phần: " + target
                ));

        List<GradeEntryResponse> entries = readSnapshot(AgentSnapshotModels.KEY_GRADES, GRADES_TYPE).stream()
                .filter(g -> target.equalsIgnoreCase(g.courseId()))
                .sorted(Comparator.comparing(AgentGradeSnapshotItem::studentId, Comparator.nullsLast(String::compareTo)))
                .map(this::toGradeEntryDto)
                .toList();

        return new CourseGradesResponse(
                course.courseId(),
                course.courseName(),
                course.credits(),
                course.semester(),
                course.lecturerName(),
                course.midtermWeight(),
                course.finalWeight(),
                entries
        );
    }

    public TranscriptResponse getStudentTranscript(String studentId, boolean english) {
        StudentResponse student = getStudent(studentId, english);

        List<AgentGradeSnapshotItem> enrollments = readSnapshot(AgentSnapshotModels.KEY_GRADES, GRADES_TYPE).stream()
                .filter(g -> student.studentId().equalsIgnoreCase(g.studentId()))
                .filter(g -> !"CANCELLED".equalsIgnoreCase(g.courseStatus()))
                .sorted(Comparator
                        .comparing(AgentGradeSnapshotItem::semester, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(AgentGradeSnapshotItem::courseId, Comparator.nullsLast(String::compareTo)))
                .toList();

        Map<String, List<GradeEntryResponse>> bySemester = enrollments.stream()
                .map(this::toGradeEntryDto)
                .collect(Collectors.groupingBy(
                        g -> g.semester() != null ? g.semester() : "",
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        List<SemesterTranscriptItem> semesters = bySemester.entrySet().stream()
                .map(e -> new SemesterTranscriptItem(e.getKey(), e.getValue()))
                .toList();

        return new TranscriptResponse(
                student.studentId(),
                student.fullName(),
                student.gpa(),
                semesters
        );
    }

    public AgentGradeSnapshotItem findEnrollment(long enrollmentId, boolean english) {
        return readSnapshot(AgentSnapshotModels.KEY_GRADES, GRADES_TYPE).stream()
                .filter(g -> Objects.equals(g.enrollmentId(), enrollmentId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy bản ghi điểm mã: " + enrollmentId,
                        english ? "Enrollment grade not found: " + enrollmentId : "Không tìm thấy bản ghi điểm mã: " + enrollmentId
                ));
    }

    // =========================================================================
    // Contracts & Tuition
    // =========================================================================

    public ContractSummaryResponse getContractSummary(String semester) {
        List<ContractResponse> all = readSnapshot(AgentSnapshotModels.KEY_CONTRACTS, CONTRACTS_TYPE);
        String semFilter = semester != null && !semester.isBlank() ? semester : null;

        long totalReceivable = 0L;
        long totalCollected = 0L;
        long totalDebt = 0L;
        long totalScholarship = 0L;

        for (ContractResponse c : all) {
            if (semFilter != null && (c.semester() == null || !c.semester().contains(semFilter))) {
                continue;
            }
            totalReceivable += c.tuitionAmount() != null ? c.tuitionAmount() : 0L;
            totalCollected += c.paidAmount() != null ? c.paidAmount() : 0L;
            totalDebt += c.amountDue() != null ? c.amountDue() : 0L;
            totalScholarship += c.scholarshipDeduction() != null ? c.scholarshipDeduction() : 0L;
        }

        return new ContractSummaryResponse(totalReceivable, totalCollected, totalDebt, totalScholarship);
    }

    public PagedResponse<ContractResponse> searchContracts(
            String semester,
            Integer deptId,
            String paymentStatus,
            String q,
            int page,
            int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        int safePage = Math.max(page, 0);
        String semFilter = normalize(semester);
        String statusFilter = paymentStatus != null && !paymentStatus.isBlank() ? paymentStatus.trim() : null;
        String normQ = normalize(q);

        List<ContractResponse> filtered = readSnapshot(AgentSnapshotModels.KEY_CONTRACTS, CONTRACTS_TYPE).stream()
                .filter(c -> semFilter == null || containsExactCase(c.semester(), semFilter))
                .filter(c -> deptId == null || Objects.equals(c.deptId(), deptId))
                .filter(c -> statusFilter == null || statusFilter.equalsIgnoreCase(c.paymentStatus()))
                .filter(c -> normQ == null
                        || containsIgnoreCase(c.contractCode(), normQ)
                        || containsIgnoreCase(c.studentId(), normQ)
                        || containsIgnoreCase(c.fullName(), normQ))
                .sorted(Comparator.comparing(ContractResponse::contractCode, Comparator.nullsLast(String::compareTo)))
                .toList();

        return paginate(filtered, safePage, safeSize);
    }

    public ContractResponse findContract(long contractId, boolean english) {
        return readSnapshot(AgentSnapshotModels.KEY_CONTRACTS, CONTRACTS_TYPE).stream()
                .filter(c -> Objects.equals(c.contractId(), contractId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy hợp đồng học phí mã: " + contractId,
                        english ? "Contract not found: " + contractId : "Không tìm thấy hợp đồng học phí mã: " + contractId
                ));
    }

    public Map<String, Object> calculateTuition(String studentId, String semester, boolean english) {
        StudentResponse student = getStudent(studentId, english);
        String semFilter = (semester != null && !semester.isBlank()) ? semester.trim() : "";

        List<AgentGradeSnapshotItem> semesterGrades = readSnapshot(AgentSnapshotModels.KEY_GRADES, GRADES_TYPE).stream()
                .filter(g -> student.studentId().equalsIgnoreCase(g.studentId()))
                .filter(g -> semFilter.isEmpty() || (g.semester() != null && g.semester().trim().equals(semFilter)))
                .filter(g -> !"CANCELLED".equalsIgnoreCase(g.courseStatus()))
                .toList();

        int credits = 0;
        for (AgentGradeSnapshotItem g : semesterGrades) {
            credits += g.credits() != null ? g.credits() : AppConstants.DEFAULT_COURSE_CREDITS;
        }

        long pricePerCredit = AppConstants.TUITION_PRICE_PER_CREDIT;
        long tuitionAmount = (long) credits * pricePerCredit;

        return Map.of(
                "studentId", student.studentId(),
                "semester", semester != null ? semester : "2024 - 2025 HK1",
                "credits", credits,
                "pricePerCredit", pricePerCredit,
                "tuitionAmount", tuitionAmount
        );
    }

    // =========================================================================
    // Academic Years, Analytics & Cluster
    // =========================================================================

    public List<AcademicYearDto> listAcademicYears() {
        return readSnapshot(AgentSnapshotModels.KEY_ACADEMIC_YEARS, ACADEMIC_YEARS_TYPE);
    }

    public boolean academicYearExists(String name) {
        if (name == null || name.isBlank()) {
            return false;
        }
        String target = name.trim();
        return listAcademicYears().stream()
                .anyMatch(y -> y.name() != null && y.name().trim().equalsIgnoreCase(target));
    }

    public AnalyticsStatsResponse getAnalyticsStats() {
        List<StudentResponse> students = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE);

        long pageViews = parseRedisLong(RedisDataSeeder.pageViewsKey(), 24856L);
        long uniqueVisitors = parseRedisLong(RedisDataSeeder.uniqueVisitorsKey(), 1245L);
        long hits = parseRedisLong(RedisDataSeeder.KEY_CACHE_HITS, 920L);
        long misses = parseRedisLong(RedisDataSeeder.KEY_CACHE_MISSES, 80L);

        List<HourlyViewItem> hourly = new ArrayList<>();
        try {
            Map<Object, Object> rawHourly = localRedis.opsForHash().entries(RedisDataSeeder.hourlyViewsKey());
            if (rawHourly != null && !rawHourly.isEmpty()) {
                hourly = rawHourly.entrySet().stream()
                        .map(e -> new HourlyViewItem(String.valueOf(e.getKey()), Long.parseLong(String.valueOf(e.getValue()))))
                        .sorted(Comparator.comparing(HourlyViewItem::hour))
                        .toList();
            }
        } catch (Exception ignored) {
        }

        if (hourly.isEmpty()) {
            hourly = List.of(
                    new HourlyViewItem("07:00", 1240),
                    new HourlyViewItem("08:00", 2850),
                    new HourlyViewItem("09:00", 3620),
                    new HourlyViewItem("10:00", 4180),
                    new HourlyViewItem("11:00", 2940),
                    new HourlyViewItem("13:00", 3150),
                    new HourlyViewItem("14:00", 3890),
                    new HourlyViewItem("15:00", 2986)
            );
        }

        long totalStudents = students.size();
        double avgRaw = students.stream()
                .map(StudentResponse::gpa)
                .filter(Objects::nonNull)
                .mapToDouble(BigDecimal::doubleValue)
                .average()
                .orElse(3.42);
        BigDecimal avgGpa = BigDecimal.valueOf(avgRaw).setScale(2, RoundingMode.HALF_UP);
        double hitRatio = (hits + misses) > 0
                ? Math.round(((double) hits / (hits + misses)) * 100.0) / 100.0
                : 0.92;

        return new AnalyticsStatsResponse(
                pageViews,
                uniqueVisitors,
                totalStudents,
                avgGpa,
                hits,
                misses,
                hitRatio,
                hourly
        );
    }

    public OnlinePresenceResponse getOnlineUsers() {
        Map<String, StudentResponse> studentMap = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE).stream()
                .filter(s -> s.studentId() != null)
                .collect(Collectors.toMap(StudentResponse::studentId, Function.identity(), (a, b) -> a));

        List<OnlineUserItem> users = new ArrayList<>();
        try {
            Set<ZSetOperations.TypedTuple<String>> tuples = localRedis.opsForZSet()
                    .reverseRangeWithScores(RedisDataSeeder.KEY_ONLINE_USERS, 0, 19);
            if (tuples != null && !tuples.isEmpty()) {
                long nowMin = System.currentTimeMillis() / 60_000L;
                for (ZSetOperations.TypedTuple<String> t : tuples) {
                    String sid = t.getValue();
                    if (sid == null) continue;
                    StudentResponse s = studentMap.get(sid);
                    Double rawScore = t.getScore();
                    int mins = rawScore != null ? Math.max(1, (int) (nowMin - rawScore.longValue())) : 1;
                    if (mins > 30) mins = 2;
                    users.add(new OnlineUserItem(
                            sid,
                            s != null ? s.fullName() : sid,
                            s != null && s.deptName() != null ? s.deptName() : "Công nghệ Thông tin",
                            mins
                    ));
                }
            }
        } catch (Exception ex) {
            throw redisUnavailableError(RedisDataSeeder.KEY_ONLINE_USERS, ex);
        }

        if (users.isEmpty()) {
            users = List.of(
                    buildFallbackOnlineUser(studentMap, "SV20210038", "Lê Quỳnh Chi", "Kỹ thuật", 1),
                    buildFallbackOnlineUser(studentMap, "SV20210011", "Vũ Thanh Tâm", "Kinh tế", 1),
                    buildFallbackOnlineUser(studentMap, "SV20210001", "Nguyễn Minh Anh", "Công nghệ Thông tin", 2),
                    buildFallbackOnlineUser(studentMap, "SV20210017", "Trần Hoàng Nam", "Kinh tế", 3),
                    buildFallbackOnlineUser(studentMap, "SV20210042", "Phạm Đức Huy", "Công nghệ Thông tin", 5)
            );
        }

        return new OnlinePresenceResponse(users.size(), users);
    }

    public LeaderboardResponse getGpaLeaderboard(Integer deptId, int top) {
        int safeTop = Math.min(Math.max(top, 1), 50);
        List<StudentResponse> students = readSnapshot(AgentSnapshotModels.KEY_STUDENTS, STUDENTS_TYPE);

        List<StudentResponse> ranked = students.stream()
                .filter(s -> s.gpa() != null)
                .filter(s -> deptId == null || Objects.equals(s.deptId(), deptId))
                .sorted(Comparator
                        .comparing(StudentResponse::gpa, Comparator.reverseOrder())
                        .thenComparing(StudentResponse::studentId, Comparator.nullsLast(String::compareTo)))
                .limit(safeTop)
                .toList();

        List<LeaderboardItem> items = new ArrayList<>(ranked.size());
        int rank = 1;
        for (StudentResponse s : ranked) {
            items.add(new LeaderboardItem(
                    rank++,
                    s.studentId(),
                    s.fullName(),
                    s.deptName(),
                    s.gpa(),
                    s.gpaTrend()
            ));
        }
        return new LeaderboardResponse(items);
    }

    public ClusterNodesResponse getClusterNodes() {
        return readSnapshot(AgentSnapshotModels.KEY_CLUSTER_NODES, CLUSTER_NODES_TYPE);
    }

    public List<AgentSemesterSnapshotItem> listSemesters() {
        return readSnapshot(AgentSnapshotModels.KEY_SEMESTERS, SEMESTERS_TYPE);
    }

    public List<AgentSemesterStudentSnapshotItem> listSemesterStudents() {
        return readSnapshot(AgentSnapshotModels.KEY_SEMESTER_STUDENTS, SEMESTER_STUDENTS_TYPE);
    }

    public List<AgentSemesterCourseSnapshotItem> listSemesterCourses() {
        return readSnapshot(AgentSnapshotModels.KEY_SEMESTER_COURSES, SEMESTER_COURSES_TYPE);
    }

    public List<AgentSubjectSnapshotItem> listSubjects() {
        return readSnapshot(AgentSnapshotModels.KEY_SUBJECTS, SUBJECTS_TYPE);
    }

    public List<SubjectResponse> listSubjectVersions() {
        return readSnapshot(AgentSnapshotModels.KEY_SUBJECT_VERSIONS, SUBJECT_VERSIONS_TYPE);
    }

    public List<TeacherResponse> listTeachers() {
        return readSnapshot(AgentSnapshotModels.KEY_TEACHERS, TEACHERS_TYPE);
    }

    public List<UserResponse> listUsers() {
        return readSnapshot(AgentSnapshotModels.KEY_USERS, USERS_TYPE);
    }

    public List<AgentAdminSnapshotItem> listAdmins() {
        return readSnapshot(AgentSnapshotModels.KEY_ADMINS, ADMINS_TYPE);
    }

    // =========================================================================
    // Internal Helpers
    // =========================================================================

    private <T> T readSnapshot(String key, TypeReference<T> typeRef) {
        String raw;
        try {
            raw = localRedis.opsForValue().get(key);
        } catch (Exception ex) {
            throw redisUnavailableError(key, ex);
        }
        if (raw == null || raw.isBlank()) {
            throw new BusinessRuleException(
                    "Dữ liệu đồng bộ Redis của AI Agent chưa sẵn sàng (" + key + ", Node 0" + props.getNodeId() + "). Vui lòng kiểm tra Redis hoặc đợi đồng bộ 5 giây.",
                    "AI Agent Redis snapshot is unavailable (" + key + ", Node 0" + props.getNodeId() + "). Check Redis or wait for the 5s sync."
            );
        }
        try {
            return objectMapper.readValue(raw, typeRef);
        } catch (Exception ex) {
            throw new BusinessRuleException(
                    "Lỗi giải mã dữ liệu Redis (" + key + "): " + ex.getMessage(),
                    "Failed to deserialize Redis snapshot (" + key + "): " + ex.getMessage()
            );
        }
    }

    private BusinessRuleException redisUnavailableError(String key, Exception ex) {
        return new BusinessRuleException(
                "Không thể đọc dữ liệu AI Agent từ Redis (" + key + "): " + ex.getMessage(),
                "Failed to read AI Agent data from Redis (" + key + "): " + ex.getMessage()
        );
    }

    private long parseRedisLong(String key, long defaultVal) {
        try {
            String raw = localRedis.opsForValue().get(key);
            if (raw != null && !raw.isBlank()) {
                return Long.parseLong(raw.trim());
            }
        } catch (Exception ignored) {
        }
        return defaultVal;
    }

    private OnlineUserItem buildFallbackOnlineUser(
            Map<String, StudentResponse> map,
            String sid,
            String defaultName,
            String defaultDept,
            int mins
    ) {
        StudentResponse s = map.get(sid);
        return new OnlineUserItem(
                sid,
                s != null ? s.fullName() : defaultName,
                s != null && s.deptName() != null ? s.deptName() : defaultDept,
                mins
        );
    }

    private GradeEntryResponse toGradeEntryDto(AgentGradeSnapshotItem g) {
        return new GradeEntryResponse(
                g.enrollmentId(),
                g.studentId(),
                g.fullName(),
                g.courseId(),
                g.courseName(),
                g.credits(),
                g.semester(),
                g.midtermScore(),
                g.finalScore(),
                g.totalScore(),
                g.letterGrade(),
                g.academicRank(),
                g.gradeStatus(),
                g.midtermWeight(),
                g.finalWeight()
        );
    }

    private <T> PagedResponse<T> paginate(List<T> items, int page, int size) {
        int totalItems = items.size();
        int totalPages = totalItems == 0 ? 0 : (int) Math.ceil((double) totalItems / size);
        int fromIdx = page * size;
        if (fromIdx >= totalItems) {
            return new PagedResponse<>(List.of(), page, size, totalItems, totalPages);
        }
        int toIdx = Math.min(fromIdx + size, totalItems);
        return new PagedResponse<>(items.subList(fromIdx, toIdx), page, size, totalItems, totalPages);
    }

    private String normalize(String s) {
        return (s != null && !s.isBlank()) ? s.trim() : null;
    }

    private boolean containsIgnoreCase(String field, String query) {
        return field != null && field.toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT));
    }

    private boolean containsExactCase(String field, String substring) {
        return field != null && field.contains(substring);
    }
}
