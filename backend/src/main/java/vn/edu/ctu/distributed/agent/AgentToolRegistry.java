package vn.edu.ctu.distributed.agent;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmToolDefinition;
import vn.edu.ctu.distributed.common.AppConstants;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.GradeCalculator;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.agent.AgentSnapshotModels.AgentGradeSnapshotItem;
import vn.edu.ctu.distributed.config.ClusterWebSocketHandler;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.service.AcademicYearService.CreateAcademicYearRequest;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.service.ContractService;
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.service.StudentService;
import vn.edu.ctu.distributed.service.SubjectService;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExportDatasetDto;
import vn.edu.ctu.distributed.web.dto.AgentDtos.PendingActionDto;
import vn.edu.ctu.distributed.web.dto.AgentDtos.PreviewFieldDto;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.AnalyticsStatsResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.LeaderboardItem;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.LeaderboardResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.OnlinePresenceResponse;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.OnlineUserItem;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodeItem;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractSummaryResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.CreateContractRequest;
import vn.edu.ctu.distributed.web.dto.ContractDtos.UpdateContractPaymentRequest;
import vn.edu.ctu.distributed.web.dto.ContractDtos.UpdateContractRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseGradesResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseListResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CreateCourseRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.GradeEntryResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.SemesterTranscriptItem;
import vn.edu.ctu.distributed.web.dto.GradeDtos.TranscriptResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.UpdateGradeRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.UpdatedGradeResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.CreateStudentRequest;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentListResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentSummaryResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.UpdateStudentRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.common.PagedResponse;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Allowlisted tool registry exposing read-only domain queries (auto-executed) and
 * pre-validated mutation actions (human-in-the-loop Confirmation Cards).
 */
@Component
public class AgentToolRegistry {

    private static final int MAX_READ_JSON_CHARS = 12_000;

    private static final Set<String> READ_TOOL_NAMES = Set.of(
            "list_departments",
            "get_student_summary",
            "search_students",
            "get_student_detail",
            "list_courses",
            "get_course_grades",
            "get_student_transcript",
            "get_contract_summary",
            "search_contracts",
            "calculate_tuition",
            "list_academic_years",
            "get_analytics_stats",
            "get_online_users",
            "get_gpa_leaderboard",
            "get_cluster_nodes"
    );

    private static final Set<String> WRITE_TOOL_NAMES = Set.of(
            "create_student",
            "update_student",
            "delete_student",
            "create_subject",
            "create_course",
            "update_grade",
            "create_contract",
            "update_contract",
            "update_contract_payment",
            "create_academic_year",
            "simulate_node_failure"
    );

    private final StudentService studentService;
    private final GradeService gradeService;
    private final SubjectService subjectService;
    private final ContractService contractService;
    private final ClusterMonitorService clusterMonitorService;
    private final AcademicYearService academicYearService;
    private final ClusterWebSocketHandler clusterWebSocketHandler;
    private final AgentRedisQueryService redisQueryService;
    private final AgentRedisSyncScheduler redisSyncScheduler;
    private final Validator validator;
    private final ObjectMapper objectMapper;

    public AgentToolRegistry(
            StudentService studentService,
            GradeService gradeService,
            SubjectService subjectService,
            ContractService contractService,
            ClusterMonitorService clusterMonitorService,
            AcademicYearService academicYearService,
            ClusterWebSocketHandler clusterWebSocketHandler,
            AgentRedisQueryService redisQueryService,
            AgentRedisSyncScheduler redisSyncScheduler,
            Validator validator,
            ObjectMapper objectMapper
    ) {
        this.studentService = studentService;
        this.gradeService = gradeService;
        this.subjectService = subjectService;
        this.contractService = contractService;
        this.clusterMonitorService = clusterMonitorService;
        this.academicYearService = academicYearService;
        this.clusterWebSocketHandler = clusterWebSocketHandler;
        this.redisQueryService = redisQueryService;
        this.redisSyncScheduler = redisSyncScheduler;
        this.validator = validator;
        this.objectMapper = objectMapper;
    }

    public record ReadExecutionResult(boolean success, String jsonContent, String summary, ExportDatasetDto exportDataset) {}

    public record WriteProposalResult(boolean valid, PendingActionDto action, String errorMessage, String summary) {
        public static WriteProposalResult ok(PendingActionDto action) {
            return new WriteProposalResult(true, action, null, action.title());
        }

        public static WriteProposalResult fail(String errorMessage) {
            return new WriteProposalResult(false, null, errorMessage, errorMessage);
        }
    }

    public record ActionExecutionOutcome(String summary, List<String> affectedTabs, Object resultData) {}

    public boolean isReadTool(String name) {
        return name != null && READ_TOOL_NAMES.contains(name);
    }

    public boolean isWriteTool(String name) {
        return name != null && WRITE_TOOL_NAMES.contains(name);
    }

    public List<LlmToolDefinition> getToolDefinitions() {
        List<LlmToolDefinition> defs = new ArrayList<>();

        // --- READ TOOLS ---
        defs.add(tool("list_departments", "List all faculties/departments with deptId, deptCode, deptName, and facultyHead.",
                schema(Map.of(), List.of())));
        defs.add(tool("get_student_summary", "Get overall student headcount summary (total, active, onLeave, graduated).",
                schema(Map.of(), List.of())));
        defs.add(tool("search_students", "Search students by optional deptId, status (ACTIVE|ON_LEAVE|GRADUATED), q (studentId/name/dept), page, and size.",
                schema(Map.of(
                        "deptId", intProp("Filter by department ID"),
                        "status", enumProp("ACTIVE|ON_LEAVE|GRADUATED", List.of("ACTIVE", "ON_LEAVE", "GRADUATED")),
                        "q", strProp("Search query matching studentId, fullName, or deptName"),
                        "page", intProp("Zero-based page index (default 0)"),
                        "size", intProp("Page size 1..50 (default 20)")
                ), List.of())));
        defs.add(tool("get_student_detail", "Get profile details of a single student by studentId.",
                schema(Map.of("studentId", strProp("Exact student ID, e.g. SV20210001")), List.of("studentId"))));
        defs.add(tool("list_courses", "List courses filtered by optional semester, deptId, or query q.",
                schema(Map.of(
                        "semester", strProp("Semester filter substring, e.g. '2024 - 2025 HK1'"),
                        "deptId", intProp("Filter by department ID"),
                        "q", strProp("Search course code, name, or lecturer")
                ), List.of())));
        defs.add(tool("get_course_grades", "Get all student grade entries for a specific courseId.",
                schema(Map.of("courseId", strProp("Exact course code, e.g. CS101 or CS403")), List.of("courseId"))));
        defs.add(tool("get_student_transcript", "Get full academic transcript grouped by semester for a studentId.",
                schema(Map.of("studentId", strProp("Exact student ID")), List.of("studentId"))));
        defs.add(tool("get_contract_summary", "Get tuition finance KPI totals (receivable, collected, debt, scholarship) optionally filtered by semester.",
                schema(Map.of("semester", strProp("Optional semester filter")), List.of())));
        defs.add(tool("search_contracts", "Search tuition contracts by semester, deptId, paymentStatus (PAID|PARTIAL|PENDING|OVERDUE), q, page, and size.",
                schema(Map.of(
                        "semester", strProp("Optional semester filter"),
                        "deptId", intProp("Filter by department ID"),
                        "paymentStatus", enumProp("Payment status", List.of("PAID", "PARTIAL", "PENDING", "OVERDUE")),
                        "q", strProp("Search by contractCode, studentId, or fullName"),
                        "page", intProp("Page index (default 0)"),
                        "size", intProp("Page size 1..50 (default 20)")
                ), List.of())));
        defs.add(tool("calculate_tuition", "Calculate expected tuition credits and VND amount for a student and semester (2,000,000 VND/credit).",
                schema(Map.of(
                        "studentId", strProp("Exact student ID"),
                        "semester", strProp("Optional semester string, e.g. '2024 - 2025 HK1'")
                ), List.of("studentId"))));
        defs.add(tool("list_academic_years", "List all academic years and their HK1/HK2 semesters.",
                schema(Map.of(), List.of())));
        defs.add(tool("get_analytics_stats", "Get system analytics counters, cache hit ratio, total students, and average GPA.",
                schema(Map.of(), List.of())));
        defs.add(tool("get_online_users", "Get currently active online users from Redis presence.",
                schema(Map.of(), List.of())));
        defs.add(tool("get_gpa_leaderboard", "Get Top GPA student leaderboard, optionally filtered by deptId and top limit (1..50).",
                schema(Map.of(
                        "deptId", intProp("Optional department ID filter"),
                        "top", intProp("Number of students to return (1..50, default 10)")
                ), List.of())));
        defs.add(tool("get_cluster_nodes", "Get real-time status of the 4 distributed YugabyteDB + Redis cluster nodes.",
                schema(Map.of(), List.of())));

        // --- WRITE TOOLS (OPEN PRE-FILLED FORM POPUPS OR CONFIRMATION POPUP MODALS) ---
        defs.add(tool("create_student", "Propose opening the pre-filled New Student creation form popup (studentId is auto-generated; student must be >= 18 years old). Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "fullName", strProp("Student full name"),
                        "dob", strProp("Date of birth in YYYY-MM-DD (must be >= 18 years old)"),
                        "gender", enumProp("Student gender", List.of("MALE", "FEMALE")),
                        "deptId", intProp("Department ID from list_departments"),
                        "academicStatus", enumProp("Optional status, defaults to ACTIVE", List.of("ACTIVE", "ON_LEAVE", "GRADUATED"))
                ), List.of())));

        defs.add(tool("update_student", "Propose opening the pre-filled Edit Student Profile form popup (student must remain >= 18 years old). Pass studentId and any updated fields mentioned by the user; omitted fields default to existing values.",
                schema(Map.of(
                        "studentId", strProp("Exact existing student ID"),
                        "fullName", strProp("Updated full name (defaults to existing)"),
                        "dob", strProp("Updated DOB YYYY-MM-DD (defaults to existing)"),
                        "gender", enumProp("Updated gender", List.of("MALE", "FEMALE")),
                        "deptId", intProp("Updated department ID"),
                        "academicStatus", enumProp("Updated academic status", List.of("ACTIVE", "ON_LEAVE", "GRADUATED"))
                ), List.of("studentId"))));

        defs.add(tool("delete_student", "Propose opening the Delete Student confirmation popup dialog (permanently deletes a student and all cascaded grades and tuition contracts once confirmed in the popup).",
                schema(Map.of("studentId", strProp("Exact student ID to delete")), List.of("studentId"))));

        defs.add(tool("create_subject", "Propose opening the pre-filled Add New Course Catalog ('Thêm Học phần Mới') form popup in 'Danh mục Học phần'. Use this when the user asks to create/add a 'học phần', 'danh mục học phần', 'môn học', or 'subject' in the catalog (independent of academic year, semester, lecturer, or schedule). Do NOT use create_course unless the user asks for 'đăng ký học phần' or specifies a semester/lecturer/schedule/grade weights. Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "subjectCode", strProp("Course/subject code (Mã học phần), e.g. CS403 or CT201 (uppercase, max 20 chars)"),
                        "subjectName", strProp("Course/subject name (Tên học phần)"),
                        "credits", intProp("Number of credits (1..10, default 3)"),
                        "deptId", intProp("Department ID from list_departments"),
                        "description", strProp("Optional short description / notes for the course in the catalog")
                ), List.of())));

        defs.add(tool("create_course", "Propose opening the pre-filled Add Course Registration/Offering ('Thêm đăng ký học phần') form popup for a SPECIFIC semester in 'Đăng ký học phần'. Use this ONLY when the user asks to create/add/open 'đăng ký học phần', 'mở học phần trong học kỳ', 'lớp học phần', or a course offering in a semester (or specifies semester, lecturer, start/end dates, or grade weights). If the user asks to create a catalog 'học phần' / 'môn học' / 'subject' without semester details, use create_subject instead. Pass all fields explicitly mentioned by the user and omit unknown fields.",
                schema(Map.ofEntries(
                        Map.entry("courseId", strProp("Optional course code, e.g. CS502 (auto-generated if omitted)")),
                        Map.entry("courseName", strProp("Course name")),
                        Map.entry("deptId", intProp("Department ID from list_departments")),
                        Map.entry("credits", intProp("Course credits (1..10, default 3)")),
                        Map.entry("semester", strProp("Semester string, e.g. '2026 - 2027 HK1'")),
                        Map.entry("lecturerName", strProp("Optional lecturer name")),
                        Map.entry("registrationStartDate", strProp("Ignored/optional; registration opens on semester start")),
                        Map.entry("startDate", strProp("Optional course start date YYYY-MM-DD")),
                        Map.entry("endDate", strProp("Optional course end date YYYY-MM-DD")),
                        Map.entry("midtermWeight", intProp("Optional midterm score weight percentage (integer 0..100, default 40; midtermWeight + finalWeight must equal 100)")),
                        Map.entry("finalWeight", intProp("Optional final score weight percentage (integer 0..100, default 60; midtermWeight + finalWeight must equal 100)"))
                ), List.of())));

        defs.add(tool("update_grade", "Propose opening the pre-filled Edit Course Grade form popup for an enrollmentId (midtermScore and finalScore 0..10; omitted scores default to existing values so the user can edit them in the popup). Server computes totalScore, letterGrade, rank, and GPA using the course's midterm/final weights.",
                schema(Map.of(
                        "enrollmentId", intProp("Enrollment grade ID from get_course_grades or get_student_transcript"),
                        "midtermScore", numProp("Optional midterm score 0.0..10.0 (defaults to existing)"),
                        "finalScore", numProp("Optional final score 0.0..10.0 (defaults to existing)"),
                        "gradeStatus", enumProp("SAVED (official) or DRAFT", List.of("SAVED", "DRAFT"))
                ), List.of("enrollmentId"))));

        defs.add(tool("create_contract", "Propose opening the pre-filled Create Tuition Contract form popup in ACID YugabyteDB. Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "studentId", strProp("Existing student ID"),
                        "semester", strProp("Semester name, e.g. '2024 - 2025 HK1'"),
                        "tuitionAmount", intProp("Total tuition in integer VND (>= 0)"),
                        "scholarshipDeduction", intProp("Optional scholarship deduction in integer VND (<= tuitionAmount)"),
                        "paidAmount", intProp("Optional initial paid amount in integer VND (<= tuition - scholarship)")
                ), List.of())));

        defs.add(tool("update_contract", "Propose opening the pre-filled Edit Tuition Contract form popup to adjust contract amounts. Omitted fields default to existing values; payment status is auto-derived after saving.",
                schema(Map.of(
                        "contractId", intProp("Existing contract ID"),
                        "semester", strProp("Semester name (defaults to existing; usually leave unchanged)"),
                        "tuitionAmount", intProp("Total tuition in VND"),
                        "scholarshipDeduction", intProp("Scholarship deduction in VND"),
                        "paidAmount", intProp("Paid amount in VND (paid + scholarship must be <= tuition)")
                ), List.of("contractId"))));

        defs.add(tool("update_contract_payment", "Propose opening the pre-filled Edit Tuition Contract form popup to adjust paid amount. Use paymentStatus=PAID to pre-fill full settlement; status is auto-derived after saving.",
                schema(Map.of(
                        "contractId", intProp("Existing contract ID"),
                        "paymentStatus", enumProp("PAID settles in full; other values mainly adjust paidAmount", List.of("PAID", "PARTIAL", "PENDING", "OVERDUE")),
                        "paidAmount", intProp("Optional paid amount in integer VND")
                ), List.of("contractId", "paymentStatus"))));

        defs.add(tool("create_academic_year", "Propose opening the pre-filled Create Academic Year form popup (automatically creates HK1 and HK2 semesters). Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "name", strProp("Academic year display name, e.g. '2026 - 2027'"),
                        "startYear", intProp("Start calendar year, e.g. 2026"),
                        "endYear", intProp("End calendar year, e.g. 2027")
                ), List.of())));

        defs.add(tool("simulate_node_failure", "Propose simulating network disconnection (down=true) or recovery (down=false) on cluster node 1..4.",
                schema(Map.of(
                        "nodeId", intProp("Cluster node ID (1..4)"),
                        "down", boolProp("true to disconnect node, false to restore node")
                ), List.of("nodeId", "down"))));

        return defs;
    }

    public ReadExecutionResult executeReadTool(String toolName, String argsJson) {
        return executeReadTool(toolName, argsJson, false);
    }

    public ReadExecutionResult executeReadTool(String toolName, String argsJson, boolean english) {
        try {
            JsonNode args = parseArgs(argsJson);
            Object data;
            String summary;
            ExportDatasetDto exportDataset = null;
            switch (toolName) {
                case "list_departments" -> {
                    var res = redisQueryService.listDepartments();
                    data = res;
                    summary = res.items().size() + " khoa";
                    exportDataset = buildDepartmentsExport(res, english);
                }
                case "get_student_summary" -> {
                    var res = redisQueryService.getStudentSummary();
                    data = res;
                    summary = "Tổng " + res.totalStudents() + " SV";
                    exportDataset = buildStudentSummaryExport(res, english);
                }
                case "search_students" -> {
                    int size = Math.min(Math.max(optInt(args, "size", 20), 1), 50);
                    var res = redisQueryService.searchStudents(
                            optInteger(args, "deptId"),
                            optUpper(args, "status"),
                            optStr(args, "q"),
                            Math.max(optInt(args, "page", 0), 0),
                            size
                    );
                    data = res;
                    summary = res.items().size() + "/" + res.totalItems() + " sinh viên";
                    exportDataset = buildStudentsExport("search_students", res.items(), english);
                }
                case "get_student_detail" -> {
                    String sid = reqStr(args, "studentId").toUpperCase(Locale.ROOT);
                    var res = redisQueryService.getStudent(sid, english);
                    data = res;
                    summary = res.studentId() + " - " + res.fullName();
                    exportDataset = buildStudentsExport("get_student_detail", List.of(res), english);
                }
                case "list_courses" -> {
                    var res = redisQueryService.listCourses(
                            optStr(args, "semester"),
                            optInteger(args, "deptId"),
                            optStr(args, "q")
                    );
                    data = res;
                    summary = res.items().size() + " học phần";
                    exportDataset = buildCoursesExport(res, english);
                }
                case "get_course_grades" -> {
                    String cid = reqStr(args, "courseId").toUpperCase(Locale.ROOT);
                    var res = redisQueryService.getCourseGrades(cid, english);
                    data = res;
                    summary = res.courseId() + " (" + res.items().size() + " SV)";
                    exportDataset = buildCourseGradesExport(res, english);
                }
                case "get_student_transcript" -> {
                    String sid = reqStr(args, "studentId").toUpperCase(Locale.ROOT);
                    var res = redisQueryService.getStudentTranscript(sid, english);
                    data = res;
                    summary = "Bảng điểm " + res.studentId();
                    exportDataset = buildTranscriptExport(res, english);
                }
                case "get_contract_summary" -> {
                    var res = redisQueryService.getContractSummary(optStr(args, "semester"));
                    data = res;
                    summary = "Tổng phải thu " + formatVnd(res.totalReceivable());
                    exportDataset = buildContractSummaryExport(res, english);
                }
                case "search_contracts" -> {
                    int size = Math.min(Math.max(optInt(args, "size", 20), 1), 50);
                    var res = redisQueryService.searchContracts(
                            optStr(args, "semester"),
                            optInteger(args, "deptId"),
                            optUpper(args, "paymentStatus"),
                            optStr(args, "q"),
                            Math.max(optInt(args, "page", 0), 0),
                            size
                    );
                    data = res;
                    summary = res.items().size() + "/" + res.totalItems() + " hợp đồng";
                    exportDataset = buildContractsExport(res, english);
                }
                case "calculate_tuition" -> {
                    String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
                    var res = redisQueryService.calculateTuition(sid, optStr(args, "semester"), english);
                    data = res;
                    long tuitionVal = res.get("tuitionAmount") instanceof Number n ? n.longValue() : 0L;
                    summary = res.get("credits") + " tín chỉ (" + formatVnd(tuitionVal) + ")";
                    exportDataset = buildTuitionCalcExport(res, english);
                }
                case "list_academic_years" -> {
                    List<AcademicYearDto> years = redisQueryService.listAcademicYears();
                    data = Map.of("items", years);
                    summary = years.size() + " năm học";
                    exportDataset = buildAcademicYearsExport(years, english);
                }
                case "get_analytics_stats" -> {
                    var res = redisQueryService.getAnalyticsStats();
                    data = res;
                    summary = "GPA TB " + res.averageGpa() + " • " + res.totalStudents() + " SV";
                    exportDataset = buildAnalyticsStatsExport(res, english);
                }
                case "get_online_users" -> {
                    var res = redisQueryService.getOnlineUsers();
                    data = res;
                    summary = res.count() + " trực tuyến";
                    exportDataset = buildOnlineUsersExport(res, english);
                }
                case "get_gpa_leaderboard" -> {
                    int top = Math.min(Math.max(optInt(args, "top", 10), 1), 50);
                    var res = redisQueryService.getGpaLeaderboard(optInteger(args, "deptId"), top);
                    data = res;
                    summary = "Top " + res.items().size() + " GPA";
                    exportDataset = buildLeaderboardExport(res, english);
                }
                case "get_cluster_nodes" -> {
                    var res = redisQueryService.getClusterNodes();
                    data = res;
                    summary = "RF=" + res.replicationFactor() + ", ổn định=" + res.clusterStable();
                    exportDataset = buildClusterNodesExport(res, english);
                }
                default -> {
                    return new ReadExecutionResult(false, "{\"ok\":false,\"error\":\"Unsupported read tool: " + toolName + "\"}", "Unknown tool", null);
                }
            }
            return new ReadExecutionResult(true, serializeBounded(data), summary, exportDataset);
        } catch (ResourceNotFoundException | BusinessRuleException ex) {
            return new ReadExecutionResult(false, errorJson(ex.getMessage()), ex.getMessage(), null);
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Tool execution failed";
            return new ReadExecutionResult(false, errorJson(msg), msg, null);
        }
    }

    public WriteProposalResult prepareWriteAction(String actionType, String argsJson, boolean english) {
        try {
            JsonNode args = parseArgs(argsJson);
            return switch (actionType) {
                case "create_student" -> prepareCreateStudent(args, english);
                case "update_student" -> prepareUpdateStudent(args, english);
                case "delete_student" -> prepareDeleteStudent(args, english);
                case "create_subject" -> prepareCreateSubject(args, english);
                case "create_course" -> prepareCreateCourse(args, english);
                case "update_grade" -> prepareUpdateGrade(args, english);
                case "create_contract" -> prepareCreateContract(args, english);
                case "update_contract" -> prepareUpdateContract(args, english);
                case "update_contract_payment" -> prepareUpdateContractPayment(args, english);
                case "create_academic_year" -> prepareCreateAcademicYear(args, english);
                case "simulate_node_failure" -> prepareSimulateFailure(args, english);
                default -> WriteProposalResult.fail(english
                        ? "Unsupported write action: " + actionType
                        : "Hành động ghi không được hỗ trợ: " + actionType);
            };
        } catch (IllegalArgumentException | ResourceNotFoundException | BusinessRuleException ex) {
            return WriteProposalResult.fail(ex.getMessage());
        } catch (Exception ex) {
            return WriteProposalResult.fail(ex.getMessage() != null ? ex.getMessage() : "Invalid tool arguments");
        }
    }

    public ActionExecutionOutcome executeWriteAction(String actionType, Map<String, Object> rawArgs, boolean english) {
        if (actionType == null || actionType.isBlank()) {
            throw new BusinessRuleException("Loại hành động không được để trống", "Action type must not be blank");
        }
        JsonNode args = objectMapper.valueToTree(rawArgs != null ? rawArgs : Map.of());
        ActionExecutionOutcome outcome = switch (actionType.trim()) {
            case "create_student" -> {
                CreateStudentRequest req = buildCreateStudentRequest(args, english);
                validateDto(req);
                StudentResponse created = studentService.createStudent(req);
                String summary = english
                        ? "Created student " + created.studentId() + " (" + created.fullName() + ")"
                        : "Đã thêm sinh viên " + created.studentId() + " (" + created.fullName() + ")";
                yield new ActionExecutionOutcome(summary, List.of("students", "grades", "contracts", "analytics"), created);
            }
            case "update_student" -> {
                String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
                StudentResponse existing = redisQueryService.getStudent(sid, english);
                UpdateStudentRequest req = buildUpdateStudentRequest(args, existing, english);
                validateDto(req);
                if (req.dob() != null && req.dob().isAfter(LocalDate.now().minusYears(18))) {
                    throw new BusinessRuleException(
                            "Sinh viên phải từ 18 tuổi trở lên (ngày sinh: " + req.dob() + " chưa đủ 18 tuổi)",
                            "Student must be at least 18 years old"
                    );
                }
                StudentResponse updated = studentService.updateStudent(sid, req);
                String summary = english
                        ? "Updated student " + updated.studentId() + " (" + updated.fullName() + ")"
                        : "Đã cập nhật hồ sơ sinh viên " + updated.studentId() + " (" + updated.fullName() + ")";
                yield new ActionExecutionOutcome(summary, List.of("students", "analytics"), updated);
            }
            case "delete_student" -> {
                String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
                studentService.deleteStudent(sid);
                String summary = english
                        ? "Deleted student " + sid
                        : "Đã xoá sinh viên " + sid;
                yield new ActionExecutionOutcome(summary, List.of("students", "grades", "contracts", "analytics"), Map.of("studentId", sid, "deleted", true));
            }
            case "create_subject" -> {
                Integer creditsVal = optInteger(args, "credits");
                CreateSubjectRequest req = new CreateSubjectRequest(
                        reqStr(args, "subjectCode").toUpperCase(Locale.ROOT),
                        reqStr(args, "subjectName"),
                        creditsVal != null ? creditsVal : 3,
                        reqInt(args, "deptId"),
                        null,
                        null,
                        optStr(args, "description")
                );
                validateDto(req);
                SubjectResponse created = subjectService.createSubject(req);
                String summary = english
                        ? "Created subject " + created.subjectCode() + " (" + created.subjectName() + ")"
                        : "Đã thêm học phần " + created.subjectCode() + " (" + created.subjectName() + ")";
                yield new ActionExecutionOutcome(summary, List.of("grades"), created);
            }
            case "create_course" -> {
                CreateCourseRequest req = new CreateCourseRequest(
                        optUpper(args, "courseId"),
                        reqStr(args, "courseName"),
                        reqInt(args, "credits"),
                        reqStr(args, "semester"),
                        reqInt(args, "deptId"),
                        optStr(args, "lecturerName"),
                        null,
                        parseDate(reqStr(args, "startDate"), english),
                        parseDate(reqStr(args, "endDate"), english),
                        optInteger(args, "midtermWeight"),
                        optInteger(args, "finalWeight"),
                        false
                );
                validateDto(req);
                CourseResponse created = gradeService.createCourse(req).data();
                String summary = english
                        ? "Created course " + created.courseId() + " (" + created.courseName() + ")"
                        : "Đã thêm đăng ký học phần " + created.courseId() + " (" + created.courseName() + ")";
                yield new ActionExecutionOutcome(summary, List.of("grades"), created);
            }
            case "update_grade" -> {
                long enrollmentId = reqLong(args, "enrollmentId");
                AgentGradeSnapshotItem existing = redisQueryService.findEnrollment(enrollmentId, english);
                UpdateGradeRequest req = buildUpdateGradeRequest(args, existing);
                validateDto(req);
                UpdatedGradeResponse updated = gradeService.updateGrade(enrollmentId, req).data();
                String summary = english
                        ? "Updated grade for " + updated.studentId() + " in " + updated.courseId()
                        : "Đã cập nhật điểm " + updated.courseId() + " cho " + updated.studentId() + " (Tổng kết: " + updated.totalScore() + ")";
                yield new ActionExecutionOutcome(summary, List.of("grades", "analytics"), updated);
            }
            case "create_contract" -> {
                CreateContractRequest req = buildCreateContractRequest(args);
                validateDto(req);
                ContractResponse created = contractService.createContract(req);
                String summary = english
                        ? "Created tuition contract " + created.contractCode() + " for " + created.studentId()
                        : "Đã tạo hợp đồng " + created.contractCode() + " cho " + created.studentId();
                yield new ActionExecutionOutcome(summary, List.of("contracts"), created);
            }
            case "update_contract" -> {
                long contractId = reqLong(args, "contractId");
                ContractResponse existing = redisQueryService.findContract(contractId, english);
                UpdateContractRequest req = buildUpdateContractRequest(args, existing);
                validateDto(req);
                ContractResponse updated = contractService.updateContract(contractId, req);
                String summary = english
                        ? "Updated tuition contract " + updated.contractCode()
                        : "Đã cập nhật hợp đồng " + updated.contractCode();
                yield new ActionExecutionOutcome(summary, List.of("contracts"), updated);
            }
            case "update_contract_payment" -> {
                long contractId = reqLong(args, "contractId");
                UpdateContractPaymentRequest req = new UpdateContractPaymentRequest(
                        reqStr(args, "paymentStatus").toUpperCase(Locale.ROOT),
                        optLongNullable(args, "paidAmount")
                );
                validateDto(req);
                ContractResponse updated = contractService.updatePaymentStatus(contractId, req);
                String summary = english
                        ? "Updated payment for contract " + updated.contractCode() + " (" + updated.paymentStatus() + ")"
                        : "Đã cập nhật thanh toán hợp đồng " + updated.contractCode() + " (" + updated.paymentStatus() + ")";
                yield new ActionExecutionOutcome(summary, List.of("contracts"), updated);
            }
            case "create_academic_year" -> {
                CreateAcademicYearRequest req = buildCreateAcademicYearRequest(args);
                AcademicYearDto created = academicYearService.createAcademicYear(req);
                String summary = english
                        ? "Created academic year " + created.name() + " with HK1 & HK2"
                        : "Đã tạo năm học " + created.name() + " cùng HK1 & HK2";
                yield new ActionExecutionOutcome(summary, List.of("contracts", "grades"), created);
            }
            case "simulate_node_failure" -> {
                int nodeId = reqInt(args, "nodeId");
                boolean down = reqBoolean(args, "down");
                ClusterNodeItem node = clusterMonitorService.simulateFailure(nodeId, down);
                clusterWebSocketHandler.broadcastTelemetry();
                String summary = english
                        ? (down ? "Simulated disconnect on Node 0" + nodeId : "Restored Node 0" + nodeId)
                        : (down ? "Đã giả lập ngắt kết nối Node 0" + nodeId : "Đã khôi phục kết nối Node 0" + nodeId);
                yield new ActionExecutionOutcome(summary, List.of("cluster"), node);
            }
            default -> throw new BusinessRuleException(
                    "Hành động không nằm trong danh sách cho phép: " + actionType,
                    "Action is not in the allowed registry: " + actionType
            );
        };
        redisSyncScheduler.forceSyncNowSafely();
        return outcome;
    }

    // =========================================================================
    // Write Pre-Validation Builders
    // =========================================================================

    private WriteProposalResult prepareCreateStudent(JsonNode args, boolean english) {
        String fullName = optStr(args, "fullName");
        String dobRaw = optStr(args, "dob");
        String gender = optUpper(args, "gender");
        Integer deptId = optInteger(args, "deptId");
        String academicStatus = optUpper(args, "academicStatus");

        LocalDate dob = null;
        if (dobRaw != null) {
            dob = parseDate(dobRaw, english);
            if (dob.isAfter(LocalDate.now().minusYears(18))) {
                return WriteProposalResult.fail(english
                        ? "Student must be at least 18 years old (" + dob + ")"
                        : "Sinh viên phải từ 18 tuổi trở lên (ngày sinh " + dob + " chưa đủ 18 tuổi)");
            }
        }
        if (gender != null && !Set.of("MALE", "FEMALE").contains(gender)) {
            return WriteProposalResult.fail(english
                    ? "Gender must be MALE or FEMALE"
                    : "Giới tính phải là MALE hoặc FEMALE");
        }
        DepartmentResponse dept = deptId != null ? redisQueryService.findDepartment(deptId, english) : null;
        if (academicStatus != null && !Set.of("ACTIVE", "ON_LEAVE", "GRADUATED").contains(academicStatus)) {
            return WriteProposalResult.fail(english
                    ? "Academic status must be ACTIVE, ON_LEAVE, or GRADUATED"
                    : "Trạng thái học vụ phải là ACTIVE, ON_LEAVE hoặc GRADUATED");
        }

        String previewId = redisQueryService.generateNextStudentId();
        String effectiveStatus = academicStatus != null ? academicStatus : "ACTIVE";
        if ("GRADUATED".equals(effectiveStatus)) {
            return WriteProposalResult.fail(english
                    ? "Cannot set GRADUATED status when student has no GPA"
                    : "Không thể đặt trạng thái Tốt nghiệp khi sinh viên chưa có GPA");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("previewStudentId", previewId);
        if (fullName != null) canonical.put("fullName", fullName);
        if (dob != null) canonical.put("dob", String.valueOf(dob));
        if (gender != null) canonical.put("gender", gender);
        if (deptId != null) canonical.put("deptId", deptId);
        canonical.put("academicStatus", effectiveStatus);

        List<PreviewFieldDto> fields = new ArrayList<>();
        fields.add(new PreviewFieldDto(english ? "Auto Student ID" : "Mã SV dự kiến", previewId));
        if (fullName != null) fields.add(new PreviewFieldDto(english ? "Full Name" : "Họ và tên", fullName));
        if (dob != null) fields.add(new PreviewFieldDto(english ? "Date of Birth" : "Ngày sinh", String.valueOf(dob)));
        if (gender != null) fields.add(new PreviewFieldDto(english ? "Gender" : "Giới tính", formatGender(gender, english)));
        if (dept != null) fields.add(new PreviewFieldDto(english ? "Department" : "Khoa", dept.deptName() + " (ID " + dept.deptId() + ")"));
        fields.add(new PreviewFieldDto(english ? "Status" : "Trạng thái", effectiveStatus));

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "create_student",
                "CREATE",
                "LOW",
                english ? "Add New Student" : "Thêm sinh viên mới",
                english
                        ? "Pre-filled student creation form popup for review and submission."
                        : "Biểu mẫu thêm sinh viên mới điền sẵn thông tin để kiểm tra và lưu vào YugabyteDB.",
                null,
                List.of("students", "grades", "contracts", "analytics"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareUpdateStudent(JsonNode args, boolean english) {
        String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
        StudentResponse existing = redisQueryService.getStudent(sid, english);
        UpdateStudentRequest req = buildUpdateStudentRequest(args, existing, english);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }
        if (req.dob() != null && req.dob().isAfter(LocalDate.now().minusYears(18))) {
            return WriteProposalResult.fail(english
                    ? "Student must be at least 18 years old (" + req.dob() + ")"
                    : "Sinh viên phải từ 18 tuổi trở lên (ngày sinh " + req.dob() + " chưa đủ 18 tuổi)");
        }
        int deptId = req.deptId() != null ? req.deptId() : -1;
        DepartmentResponse dept = redisQueryService.findDepartment(deptId, english);
        String academicStatus = Objects.toString(req.academicStatus(), existing.academicStatus());
        if ("GRADUATED".equalsIgnoreCase(academicStatus) && existing.gpa() == null) {
            return WriteProposalResult.fail(english
                    ? "Cannot switch to GRADUATED when student has no GPA"
                    : "Không thể chuyển sang Tốt nghiệp khi sinh viên chưa có GPA");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("studentId", sid);
        canonical.put("fullName", req.fullName());
        canonical.put("dob", String.valueOf(req.dob()));
        canonical.put("gender", req.gender());
        canonical.put("deptId", deptId);
        canonical.put("deptName", dept.deptName());
        if (existing.gpa() != null) {
            canonical.put("gpa", existing.gpa());
        }
        canonical.put("academicStatus", academicStatus);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Student ID" : "Mã SV", sid),
                new PreviewFieldDto(english ? "Full Name" : "Họ và tên", diffLabel(existing.fullName(), req.fullName())),
                new PreviewFieldDto(english ? "Date of Birth" : "Ngày sinh", diffLabel(String.valueOf(existing.dob()), String.valueOf(req.dob()))),
                new PreviewFieldDto(english ? "Gender" : "Giới tính", formatGender(req.gender(), english)),
                new PreviewFieldDto(english ? "Department" : "Khoa", dept.deptName() + " (ID " + dept.deptId() + ")"),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", diffLabel(existing.academicStatus(), academicStatus))
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_student",
                "UPDATE",
                "MEDIUM",
                english ? "Update Student Profile" : "Cập nhật hồ sơ sinh viên",
                english ? "Updates student record in YugabyteDB." : "Cập nhật thông tin sinh viên " + sid + " trong YugabyteDB.",
                null,
                List.of("students", "analytics"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareDeleteStudent(JsonNode args, boolean english) {
        String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
        StudentResponse existing = redisQueryService.getStudent(sid, english);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Student ID" : "Mã SV", existing.studentId()),
                new PreviewFieldDto(english ? "Full Name" : "Họ và tên", existing.fullName()),
                new PreviewFieldDto(english ? "Department" : "Khoa", existing.deptName()),
                new PreviewFieldDto("GPA", String.valueOf(existing.gpa()))
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "delete_student",
                "DELETE",
                "HIGH",
                english ? "Delete Student " + sid : "Xoá sinh viên " + sid,
                english ? "Permanently deletes this student from YugabyteDB and Redis." : "Xoá vĩnh viễn sinh viên khỏi YugabyteDB và Redis.",
                english
                        ? "Irreversible action! All enrollment grades and tuition contracts for this student will be permanently deleted."
                        : "Cảnh báo thao tác không thể hoàn tác! Toàn bộ bảng điểm và hợp đồng học phí của sinh viên này cũng sẽ bị xoá.",
                List.of("students", "grades", "contracts", "analytics"),
                fields,
                Map.of("studentId", sid)
        ));
    }

    private WriteProposalResult prepareUpdateGrade(JsonNode args, boolean english) {
        long enrollmentId = reqLong(args, "enrollmentId");
        AgentGradeSnapshotItem existing = redisQueryService.findEnrollment(enrollmentId, english);
        BigDecimal midterm = optDecimalNullable(args, "midtermScore");
        if (midterm == null) {
            midterm = existing.midtermScore();
        }
        if (midterm != null && (midterm.compareTo(BigDecimal.ZERO) < 0 || midterm.compareTo(BigDecimal.TEN) > 0)) {
            return WriteProposalResult.fail(english
                    ? "Midterm score must be between 0.0 and 10.0"
                    : "Điểm giữa kỳ phải từ 0.0 đến 10.0");
        }

        BigDecimal finalScore = optDecimalNullable(args, "finalScore");
        if (finalScore == null) {
            finalScore = existing.finalScore();
        }
        if (finalScore != null && (finalScore.compareTo(BigDecimal.ZERO) < 0 || finalScore.compareTo(BigDecimal.TEN) > 0)) {
            return WriteProposalResult.fail(english
                    ? "Final score must be between 0.0 and 10.0"
                    : "Điểm cuối kỳ phải từ 0.0 đến 10.0");
        }

        String gradeStatus = optUpper(args, "gradeStatus");
        if (gradeStatus == null || gradeStatus.isBlank()) {
            gradeStatus = existing.gradeStatus() != null ? existing.gradeStatus() : "SAVED";
        }
        if (!Set.of("SAVED", "DRAFT").contains(gradeStatus)) {
            return WriteProposalResult.fail(english
                    ? "Grade status must be SAVED or DRAFT"
                    : "Trạng thái điểm phải là SAVED hoặc DRAFT");
        }

        int mWeight = existing.midtermWeight() != null ? existing.midtermWeight() : AppConstants.DEFAULT_MIDTERM_WEIGHT;
        int fWeight = existing.finalWeight() != null ? existing.finalWeight() : AppConstants.DEFAULT_FINAL_WEIGHT;
        BigDecimal expectedTotal = (midterm != null && finalScore != null)
                ? GradeCalculator.computeTotalScore(midterm, finalScore, mWeight, fWeight)
                : null;

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("enrollmentId", enrollmentId);
        canonical.put("studentId", existing.studentId());
        canonical.put("fullName", existing.fullName());
        canonical.put("courseId", existing.courseId());
        canonical.put("courseName", existing.courseName());
        if (existing.credits() != null) {
            canonical.put("credits", existing.credits());
        }
        if (existing.semester() != null) {
            canonical.put("semester", existing.semester());
        }
        canonical.put("midtermWeight", mWeight);
        canonical.put("finalWeight", fWeight);
        if (midterm != null) {
            canonical.put("midtermScore", midterm);
        }
        if (finalScore != null) {
            canonical.put("finalScore", finalScore);
        }
        canonical.put("gradeStatus", gradeStatus);

        List<PreviewFieldDto> fields = new ArrayList<>();
        fields.add(new PreviewFieldDto(english ? "Student" : "Sinh viên", existing.studentId() + " — " + existing.fullName()));
        fields.add(new PreviewFieldDto(english ? "Course" : "Học phần", existing.courseId() + " — " + existing.courseName()));
        if (midterm != null) {
            fields.add(new PreviewFieldDto(english ? "Midterm (" + mWeight + "%)" : "Giữa kỳ (" + mWeight + "%)", diffLabel(String.valueOf(existing.midtermScore()), midterm.toPlainString())));
        }
        if (finalScore != null) {
            fields.add(new PreviewFieldDto(english ? "Final (" + fWeight + "%)" : "Cuối kỳ (" + fWeight + "%)", diffLabel(String.valueOf(existing.finalScore()), finalScore.toPlainString())));
        }
        if (expectedTotal != null) {
            fields.add(new PreviewFieldDto(english ? "Computed Total" : "Tổng kết dự kiến", expectedTotal.toPlainString()));
        }
        fields.add(new PreviewFieldDto(english ? "Status" : "Trạng thái", gradeStatus));

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_grade",
                "UPDATE",
                "MEDIUM",
                english ? "Update Course Grade" : "Cập nhật điểm học phần",
                english
                        ? "Pre-filled grade edit popup form for review and saving."
                        : "Biểu mẫu chỉnh sửa điểm học phần điền sẵn thông tin để kiểm tra và lưu.",
                null,
                List.of("grades", "analytics"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareCreateSubject(JsonNode args, boolean english) {
        String subjectCode = optUpper(args, "subjectCode");
        String subjectName = optStr(args, "subjectName");
        Integer credits = optInteger(args, "credits");
        Integer deptId = optInteger(args, "deptId");
        String description = optStr(args, "description");

        if (subjectCode != null && subjectCode.length() > 20) {
            return WriteProposalResult.fail(english
                    ? "Subject code must be at most 20 characters"
                    : "Mã học phần tối đa 20 ký tự");
        }
        if (subjectCode != null && redisQueryService.courseExists(subjectCode)) {
            return WriteProposalResult.fail(english
                    ? "Subject code already exists: " + subjectCode
                    : "Mã học phần đã tồn tại: " + subjectCode);
        }
        DepartmentResponse dept = deptId != null ? redisQueryService.findDepartment(deptId, english) : null;
        if (credits != null && (credits < 1 || credits > 10)) {
            return WriteProposalResult.fail(english
                    ? "Credits must be between 1 and 10"
                    : "Số tín chỉ phải từ 1 đến 10");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (subjectCode != null) canonical.put("subjectCode", subjectCode);
        if (subjectName != null) canonical.put("subjectName", subjectName);
        if (credits != null) canonical.put("credits", credits);
        if (deptId != null) canonical.put("deptId", deptId);
        if (description != null) canonical.put("description", description);

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (subjectCode != null) fields.add(new PreviewFieldDto(english ? "Subject Code" : "Mã học phần", subjectCode));
        if (subjectName != null) fields.add(new PreviewFieldDto(english ? "Subject Name" : "Tên học phần", subjectName));
        if (dept != null) fields.add(new PreviewFieldDto(english ? "Department" : "Khoa", dept.deptName()));
        if (credits != null) fields.add(new PreviewFieldDto(english ? "Credits" : "Số tín chỉ", String.valueOf(credits)));
        if (description != null) fields.add(new PreviewFieldDto(english ? "Description" : "Mô tả", description));

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "create_subject",
                "CREATE",
                "LOW",
                english ? "Add New Course (Catalog)" : "Thêm Học phần Mới",
                english
                        ? "Pre-filled subject catalog creation form popup for review and submission."
                        : "Biểu mẫu thêm học phần mới vào danh mục điền sẵn thông tin để kiểm tra và lưu.",
                null,
                List.of("grades"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareCreateCourse(JsonNode args, boolean english) {
        String courseIdRaw = optUpper(args, "courseId");
        String courseName = optStr(args, "courseName");
        Integer deptId = optInteger(args, "deptId");
        Integer credits = optInteger(args, "credits");
        String semester = optStr(args, "semester");
        String lecturerName = optStr(args, "lecturerName");
        String startRaw = optStr(args, "startDate");
        String endRaw = optStr(args, "endDate");
        Integer mWeight = optInteger(args, "midtermWeight");
        Integer fWeight = optInteger(args, "finalWeight");
        if (mWeight != null && fWeight == null) {
            fWeight = 100 - mWeight;
        } else if (fWeight != null && mWeight == null) {
            mWeight = 100 - fWeight;
        }
        if (mWeight != null && fWeight != null) {
            if (mWeight < 0 || fWeight < 0) {
                return WriteProposalResult.fail(english
                        ? "Grade weights cannot be negative"
                        : "Tỉ lệ điểm giữa kỳ và cuối kỳ không được là số âm");
            }
            if (mWeight > 100 || fWeight > 100) {
                return WriteProposalResult.fail(english
                        ? "Grade weights cannot exceed 100%"
                        : "Tỉ lệ điểm giữa kỳ và cuối kỳ không được vượt quá 100%");
            }
            if (mWeight + fWeight != 100) {
                return WriteProposalResult.fail(english
                        ? "Sum of midterm and final weights must equal 100%"
                        : "Tổng tỉ lệ giữa kỳ và cuối kỳ phải bằng đúng 100%");
            }
        }

        if (courseIdRaw != null && redisQueryService.courseExists(courseIdRaw)) {
            return WriteProposalResult.fail(english
                    ? "Course ID already exists: " + courseIdRaw
                    : "Mã học phần đã tồn tại: " + courseIdRaw);
        }
        DepartmentResponse dept = deptId != null ? redisQueryService.findDepartment(deptId, english) : null;
        if (credits != null && (credits < 1 || credits > 10)) {
            return WriteProposalResult.fail(english
                    ? "Credits must be between 1 and 10"
                    : "Số tín chỉ phải từ 1 đến 10");
        }
        LocalDate startDate = startRaw != null ? parseDate(startRaw, english) : null;
        LocalDate endDate = endRaw != null ? parseDate(endRaw, english) : null;
        if (semester != null && startDate != null && endDate != null) {
            try {
                vn.edu.ctu.distributed.common.SemesterCalendar.requireCourseDatesInsideSemester(
                        semester, startDate, endDate);
            } catch (BusinessRuleException ex) {
                return WriteProposalResult.fail(english ? ex.getMessageEn() : ex.getMessage());
            }
        }
        if (startDate != null && endDate != null && endDate.isBefore(startDate.plusMonths(1))) {
            return WriteProposalResult.fail(english
                    ? "Start date must be at least 1 month before end date"
                    : "Ngày bắt đầu học phần phải trước ngày kết thúc ít nhất 1 tháng");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (courseIdRaw != null) canonical.put("courseId", courseIdRaw);
        if (courseName != null) canonical.put("courseName", courseName);
        if (deptId != null) canonical.put("deptId", deptId);
        if (credits != null) canonical.put("credits", credits);
        if (semester != null) canonical.put("semester", semester);
        if (lecturerName != null) canonical.put("lecturerName", lecturerName);
        if (startDate != null) canonical.put("startDate", String.valueOf(startDate));
        if (endDate != null) canonical.put("endDate", String.valueOf(endDate));
        if (mWeight != null && fWeight != null) {
            canonical.put("midtermWeight", mWeight);
            canonical.put("finalWeight", fWeight);
        }

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (courseIdRaw != null) fields.add(new PreviewFieldDto(english ? "Course ID" : "Mã học phần", courseIdRaw));
        if (courseName != null) fields.add(new PreviewFieldDto(english ? "Course Name" : "Tên học phần", courseName));
        if (dept != null) fields.add(new PreviewFieldDto(english ? "Department" : "Khoa", dept.deptName()));
        if (credits != null) fields.add(new PreviewFieldDto(english ? "Credits" : "Số tín chỉ", String.valueOf(credits)));
        if (semester != null) fields.add(new PreviewFieldDto(english ? "Semester" : "Học kỳ", semester));
        if (lecturerName != null) fields.add(new PreviewFieldDto(english ? "Lecturer" : "Giảng viên", lecturerName));
        if (mWeight != null && fWeight != null) {
            fields.add(new PreviewFieldDto(english ? "Grade Weights" : "Tỉ lệ điểm", mWeight + "% / " + fWeight + "%"));
        }

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "create_course",
                "CREATE",
                "LOW",
                english ? "Add Course Registration" : "Thêm đăng ký học phần",
                english
                        ? "Pre-filled course creation form popup for review and submission."
                        : "Biểu mẫu thêm đăng ký học phần điền sẵn thông tin để kiểm tra và lưu.",
                null,
                List.of("grades"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareCreateContract(JsonNode args, boolean english) {
        String sidRaw = optUpper(args, "studentId");
        String semester = optStr(args, "semester");
        Long tuition = optLongNullable(args, "tuitionAmount");
        Long scholarship = optLongNullable(args, "scholarshipDeduction");
        Long paid = optLongNullable(args, "paidAmount");

        StudentResponse student = sidRaw != null ? redisQueryService.getStudent(sidRaw, english) : null;
        if (tuition != null && tuition < 0) {
            return WriteProposalResult.fail(english
                    ? "Tuition amount must be non-negative"
                    : "Tổng học phí phải >= 0");
        }
        if (scholarship != null && scholarship < 0) {
            return WriteProposalResult.fail(english
                    ? "Scholarship deduction must be non-negative"
                    : "Miễn giảm học bổng phải >= 0");
        }
        if (paid != null && paid < 0) {
            return WriteProposalResult.fail(english
                    ? "Paid amount must be non-negative"
                    : "Số tiền đã đóng phải >= 0");
        }
        if (tuition != null) {
            long effScholarship = scholarship != null ? scholarship : 0L;
            long effPaid = paid != null ? paid : 0L;
            if (effScholarship + effPaid > tuition) {
                return WriteProposalResult.fail(english
                        ? "Paid amount plus scholarship deduction cannot exceed tuition amount"
                        : "Số tiền đã đóng + miễn giảm không được lớn hơn tổng học phí");
            }
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (student != null) {
            canonical.put("studentId", student.studentId());
            canonical.put("studentFullName", student.fullName());
        }
        if (semester != null) canonical.put("semester", semester);
        if (tuition != null) canonical.put("tuitionAmount", tuition);
        if (scholarship != null) canonical.put("scholarshipDeduction", scholarship);
        if (paid != null) canonical.put("paidAmount", paid);

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (student != null) fields.add(new PreviewFieldDto(english ? "Student" : "Sinh viên", student.studentId() + " — " + student.fullName()));
        if (semester != null) fields.add(new PreviewFieldDto(english ? "Semester" : "Học kỳ", semester));
        if (tuition != null) fields.add(new PreviewFieldDto(english ? "Tuition" : "Tổng học phí", formatVnd(tuition)));
        if (scholarship != null) fields.add(new PreviewFieldDto(english ? "Scholarship" : "Miễn giảm", formatVnd(scholarship)));
        if (paid != null) fields.add(new PreviewFieldDto(english ? "Paid" : "Đã đóng", formatVnd(paid)));

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "create_contract",
                "CREATE",
                "MEDIUM",
                english ? "Create Tuition Contract" : "Tạo hợp đồng học phí mới",
                english ? "Pre-filled ACID tuition contract form popup." : "Biểu mẫu tạo hợp đồng học phí mới (giao dịch ACID YugabyteDB).",
                null,
                List.of("contracts"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareUpdateContract(JsonNode args, boolean english) {
        long contractId = reqLong(args, "contractId");
        ContractResponse existing = redisQueryService.findContract(contractId, english);
        UpdateContractRequest req = buildUpdateContractRequest(args, existing);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }
        long tuition = req.tuitionAmount() != null ? req.tuitionAmount() : 0L;
        long scholarship = req.scholarshipDeduction() != null ? req.scholarshipDeduction() : 0L;
        long paid = req.paidAmount() != null ? req.paidAmount() : 0L;
        if (scholarship + paid > tuition) {
            return WriteProposalResult.fail(english
                    ? "Paid amount plus scholarship deduction cannot exceed tuition amount"
                    : "Số tiền đã đóng + miễn giảm không được lớn hơn tổng học phí");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("contractId", contractId);
        canonical.put("contractCode", existing.contractCode());
        canonical.put("studentId", existing.studentId());
        canonical.put("fullName", existing.fullName());
        if (existing.deptId() != null) {
            canonical.put("deptId", existing.deptId());
        }
        if (existing.deptName() != null) {
            canonical.put("deptName", existing.deptName());
        }
        canonical.put("semester", (req.semester() != null && !req.semester().isBlank()) ? req.semester() : existing.semester());
        canonical.put("tuitionAmount", tuition);
        canonical.put("scholarshipDeduction", scholarship);
        canonical.put("paidAmount", paid);
        if (existing.dueDate() != null) {
            canonical.put("dueDate", String.valueOf(existing.dueDate()));
        }

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Contract" : "Hợp đồng", existing.contractCode() + " (" + existing.studentId() + ")"),
                new PreviewFieldDto(english ? "Semester" : "Học kỳ", existing.semester()),
                new PreviewFieldDto(english ? "Tuition" : "Tổng học phí", formatVnd(tuition)),
                new PreviewFieldDto(english ? "Scholarship" : "Miễn giảm", formatVnd(scholarship)),
                new PreviewFieldDto(english ? "Paid" : "Đã đóng", formatVnd(paid)),
                new PreviewFieldDto(
                        english ? "Status" : "Trạng thái",
                        english ? "Auto-derived after save" : "Tự cập nhật sau khi lưu"
                )
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_contract",
                "UPDATE",
                "MEDIUM",
                english ? "Update Tuition Contract " + existing.contractCode() : "Cập nhật hợp đồng " + existing.contractCode(),
                english ? "Updates tuition contract terms directly in YugabyteDB." : "Cập nhật thông tin hợp đồng học phí trực tiếp vào YugabyteDB.",
                null,
                List.of("contracts"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareUpdateContractPayment(JsonNode args, boolean english) {
        long contractId = reqLong(args, "contractId");
        ContractResponse existing = redisQueryService.findContract(contractId, english);
        String status = Objects.requireNonNull(reqStr(args, "paymentStatus").toUpperCase(Locale.ROOT));
        Long paidArg = optLongNullable(args, "paidAmount");

        UpdateContractPaymentRequest req = new UpdateContractPaymentRequest(status, paidArg);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }

        long tuitionAmt = existing.tuitionAmount() != null ? existing.tuitionAmount() : 0L;
        long scholarshipAmt = existing.scholarshipDeduction() != null ? existing.scholarshipDeduction() : 0L;
        long existingPaid = existing.paidAmount() != null ? existing.paidAmount() : 0L;
        long netPayable = Math.max(0, tuitionAmt - scholarshipAmt);
        if ("PAID".equals(status)) {
            paidArg = netPayable;
        } else if (paidArg == null && ("PENDING".equals(status) || "OVERDUE".equals(status))) {
            paidArg = 0L;
        }
        long candidatePaid = paidArg != null ? paidArg : existingPaid;
        if (scholarshipAmt + candidatePaid > tuitionAmt) {
            return WriteProposalResult.fail(english
                    ? "Paid amount plus scholarship deduction cannot exceed tuition amount"
                    : "Số tiền đã đóng + miễn giảm không được lớn hơn tổng học phí");
        }

        long effectivePaid = paidArg != null ? paidArg : existingPaid;
        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("contractId", contractId);
        canonical.put("contractCode", existing.contractCode());
        canonical.put("studentId", existing.studentId());
        canonical.put("fullName", existing.fullName());
        if (existing.deptId() != null) {
            canonical.put("deptId", existing.deptId());
        }
        if (existing.deptName() != null) {
            canonical.put("deptName", existing.deptName());
        }
        if (existing.semester() != null) {
            canonical.put("semester", existing.semester());
        }
        canonical.put("paymentStatus", status);
        canonical.put("tuitionAmount", tuitionAmt);
        canonical.put("scholarshipDeduction", scholarshipAmt);
        canonical.put("paidAmount", effectivePaid);
        if (existing.dueDate() != null) {
            canonical.put("dueDate", String.valueOf(existing.dueDate()));
        }

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Contract" : "Hợp đồng", existing.contractCode() + " — " + existing.fullName()),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", diffLabel(existing.paymentStatus(), status)),
                new PreviewFieldDto(english ? "Paid Amount" : "Đã thanh toán", formatVnd(effectivePaid)),
                new PreviewFieldDto(english ? "Amount Due" : "Còn lại", formatVnd(Math.max(0L, netPayable - effectivePaid)))
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_contract_payment",
                "UPDATE",
                "MEDIUM",
                english ? "Update Payment Status" : "Cập nhật thanh toán học phí",
                english ? "Records tuition payment update via ACID transaction." : "Ghi nhận trạng thái thanh toán học phí (ACID YugabyteDB).",
                null,
                List.of("contracts"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareCreateAcademicYear(JsonNode args, boolean english) {
        String name = optStr(args, "name");
        Integer startYear = optInteger(args, "startYear");
        Integer endYear = optInteger(args, "endYear");

        if (name != null && name.matches("\\d{4}\\s*-\\s*\\d{4}")) {
            String[] parts = name.split("-");
            if (startYear == null) {
                startYear = Integer.parseInt(parts[0].trim());
            }
            if (endYear == null) {
                endYear = Integer.parseInt(parts[1].trim());
            }
            name = startYear + " - " + endYear;
        } else if (startYear != null) {
            if (endYear == null) {
                endYear = startYear + 1;
            }
            if (name == null) {
                name = startYear + " - " + endYear;
            }
        }

        if (startYear != null && endYear != null && endYear <= startYear) {
            return WriteProposalResult.fail(english
                    ? "End year must be greater than start year"
                    : "Năm kết thúc phải lớn hơn năm bắt đầu");
        }
        if (name != null && redisQueryService.academicYearExists(name)) {
            return WriteProposalResult.fail(english
                    ? "Academic year already exists: " + name
                    : "Năm học '" + name + "' đã tồn tại trong hệ thống!");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (name != null) canonical.put("name", name);
        if (startYear != null) canonical.put("startYear", startYear);
        if (endYear != null) canonical.put("endYear", endYear);

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (name != null) fields.add(new PreviewFieldDto(english ? "Academic Year" : "Năm học", name));
        if (startYear != null) fields.add(new PreviewFieldDto(english ? "Start Year" : "Năm bắt đầu", String.valueOf(startYear)));
        if (endYear != null) fields.add(new PreviewFieldDto(english ? "End Year" : "Năm kết thúc", String.valueOf(endYear)));

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "create_academic_year",
                "CREATE",
                "LOW",
                english ? "Create Academic Year" : "Tạo năm học mới",
                english ? "Pre-filled academic year creation form popup." : "Biểu mẫu tạo năm học mới và khởi tạo HK1, HK2.",
                null,
                List.of("contracts", "grades"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareSimulateFailure(JsonNode args, boolean english) {
        int nodeId = reqInt(args, "nodeId");
        boolean down = reqBoolean(args, "down");
        if (nodeId < 1 || nodeId > 4) {
            return WriteProposalResult.fail(english
                    ? "Node ID must be between 1 and 4"
                    : "Node ID phải nằm trong khoảng từ 1 đến 4");
        }

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto("Node", "Node 0" + nodeId),
                new PreviewFieldDto(english ? "Action" : "Thao tác", down
                        ? (english ? "Simulate Disconnect (SIMULATED_DOWN)" : "Ngắt kết nối giả lập (SIMULATED_DOWN)")
                        : (english ? "Restore Node (UP)" : "Khôi phục kết nối (UP)"))
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "simulate_node_failure",
                "SIMULATE",
                "HIGH",
                english ? "Simulate Cluster Node Failover" : "Giả lập sự cố Node cụm phân tán",
                english
                        ? "Toggles simulated node health in ClusterMonitorService and broadcasts WebSocket telemetry."
                        : "Thay đổi trạng thái giả lập của Node 0" + nodeId + " và phát sự kiện WebSocket tới mọi client.",
                down
                        ? (english ? "Will mark Node 0" + nodeId + " as SIMULATED_DOWN and trigger failover view." : "Thao tác sẽ đánh dấu Node 0" + nodeId + " ngừng hoạt động giả lập.")
                        : null,
                List.of("cluster"),
                fields,
                Map.of("nodeId", nodeId, "down", down)
        ));
    }

    // =========================================================================
    // DTO Builders & Validation Helpers
    // =========================================================================

    private CreateStudentRequest buildCreateStudentRequest(JsonNode args, boolean english) {
        String fullName = reqStr(args, "fullName").trim();
        LocalDate dob = parseDate(reqStr(args, "dob"), english);
        String gender = reqStr(args, "gender").toUpperCase(Locale.ROOT);
        Integer deptId = reqInt(args, "deptId");
        String status = optUpper(args, "academicStatus");
        if (status == null || status.isBlank()) {
            status = "ACTIVE";
        }
        return new CreateStudentRequest(null, fullName, dob, gender, deptId, status);
    }

    private UpdateStudentRequest buildUpdateStudentRequest(JsonNode args, StudentResponse existing, boolean english) {
        String fullName = optStr(args, "fullName");
        String dobRaw = optStr(args, "dob");
        String gender = optUpper(args, "gender");
        Integer deptId = optInteger(args, "deptId");
        String status = optUpper(args, "academicStatus");

        return new UpdateStudentRequest(
                fullName != null ? fullName.trim() : existing.fullName(),
                dobRaw != null ? parseDate(dobRaw, english) : existing.dob(),
                gender != null ? gender : existing.gender(),
                deptId != null ? deptId : existing.deptId(),
                status != null ? status : existing.academicStatus()
        );
    }

    private UpdateGradeRequest buildUpdateGradeRequest(JsonNode args, AgentGradeSnapshotItem existing) {
        BigDecimal midterm = optDecimalNullable(args, "midtermScore");
        if (midterm == null) {
            midterm = existing.midtermScore();
        }
        if (midterm == null) {
            throw new IllegalArgumentException("Thiếu điểm số bắt buộc: midtermScore");
        }
        BigDecimal finalScore = optDecimalNullable(args, "finalScore");
        if (finalScore == null) {
            finalScore = existing.finalScore();
        }
        if (finalScore == null) {
            throw new IllegalArgumentException("Thiếu điểm số bắt buộc: finalScore");
        }
        String status = optUpper(args, "gradeStatus");
        if (status == null || status.isBlank()) {
            status = existing.gradeStatus() != null ? existing.gradeStatus() : "SAVED";
        }
        return new UpdateGradeRequest(midterm, finalScore, status);
    }

    private CreateContractRequest buildCreateContractRequest(JsonNode args) {
        String studentId = reqStr(args, "studentId").toUpperCase(Locale.ROOT);
        String semester = reqStr(args, "semester").trim();
        Long tuition = reqLong(args, "tuitionAmount");
        long scholarship = optLong(args, "scholarshipDeduction", 0L);
        long paid = optLong(args, "paidAmount", 0L);
        return new CreateContractRequest(studentId, semester, tuition, scholarship, paid);
    }

    private UpdateContractRequest buildUpdateContractRequest(JsonNode args, ContractResponse existing) {
        String semester = optStr(args, "semester");
        Long tuition = optLongNullable(args, "tuitionAmount");
        Long scholarship = optLongNullable(args, "scholarshipDeduction");
        Long paid = optLongNullable(args, "paidAmount");

        return new UpdateContractRequest(
                semester != null ? semester.trim() : null,
                tuition != null ? tuition : existing.tuitionAmount(),
                scholarship != null ? scholarship : existing.scholarshipDeduction(),
                paid != null ? paid : existing.paidAmount()
        );
    }

    private CreateAcademicYearRequest buildCreateAcademicYearRequest(JsonNode args) {
        String name = reqStr(args, "name").trim();
        Integer startYear = optInteger(args, "startYear");
        Integer endYear = optInteger(args, "endYear");
        if (startYear == null && name.matches("\\d{4}\\s*-\\s*\\d{4}")) {
            String[] parts = name.split("-");
            startYear = Integer.parseInt(parts[0].trim());
            if (endYear == null) {
                endYear = Integer.parseInt(parts[1].trim());
            }
        }
        if (startYear == null) {
            startYear = 2025;
        }
        if (endYear == null) {
            endYear = startYear + 1;
        }
        return new CreateAcademicYearRequest(name, startYear, endYear);
    }

    private <T> void validateDto(T dto) {
        String err = validateDtoMessage(dto);
        if (err != null) {
            throw new BusinessRuleException(err, err);
        }
    }

    private <T> String validateDtoMessage(T dto) {
        Set<ConstraintViolation<T>> violations = validator.validate(dto);
        if (violations == null || violations.isEmpty()) {
            return null;
        }
        return violations.stream()
                .map(ConstraintViolation::getMessage)
                .findFirst()
                .orElse("Dữ liệu không hợp lệ");
    }

    private JsonNode parseArgs(String argsJson) {
        if (argsJson == null || argsJson.isBlank()) {
            return objectMapper.createObjectNode();
        }
        try {
            JsonNode node = objectMapper.readTree(argsJson);
            return node != null && node.isObject() ? node : objectMapper.createObjectNode();
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid JSON tool arguments");
        }
    }

    private @NonNull String reqStr(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull() || val.asText().isBlank()) {
            throw new IllegalArgumentException("Thiếu tham số bắt buộc: " + field);
        }
        return Objects.requireNonNull(val.asText().trim());
    }

    private String optStr(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull() || val.asText().isBlank()) {
            return null;
        }
        return val.asText().trim();
    }

    private String optUpper(JsonNode node, String field) {
        String s = optStr(node, field);
        return s != null ? s.toUpperCase(Locale.ROOT) : null;
    }

    private int reqInt(JsonNode node, String field) {
        Integer v = optInteger(node, field);
        if (v == null) {
            throw new IllegalArgumentException("Thiếu số nguyên bắt buộc: " + field);
        }
        return v;
    }

    private int optInt(JsonNode node, String field, int defaultVal) {
        Integer v = optInteger(node, field);
        return v != null ? v : defaultVal;
    }

    private Integer optInteger(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull()) return null;
        if (val.isNumber()) return val.intValue();
        String s = val.asText("").trim();
        if (s.isEmpty()) return null;
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Giá trị số nguyên không hợp lệ cho " + field);
        }
    }

    private long reqLong(JsonNode node, String field) {
        Long v = optLongNullable(node, field);
        if (v == null) {
            throw new IllegalArgumentException("Thiếu giá trị số bắt buộc: " + field);
        }
        return v.longValue();
    }

    private long optLong(JsonNode node, String field, long defaultVal) {
        Long v = optLongNullable(node, field);
        return v != null ? v : defaultVal;
    }

    private Long optLongNullable(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull()) return null;
        if (val.isNumber()) return val.longValue();
        String s = val.asText("").trim();
        if (s.isEmpty()) return null;
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Giá trị số không hợp lệ cho " + field);
        }
    }

    private BigDecimal optDecimalNullable(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull()) {
            return null;
        }
        String text = val.asText("").trim();
        if (!val.isNumber() && text.isEmpty()) {
            return null;
        }
        try {
            return val.isNumber() ? val.decimalValue() : new BigDecimal(text);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Điểm số không hợp lệ cho " + field);
        }
    }

    private boolean reqBoolean(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull()) {
            throw new IllegalArgumentException("Thiếu giá trị boolean bắt buộc: " + field);
        }
        if (val.isBoolean()) return val.booleanValue();
        String s = val.asText("").trim().toLowerCase(Locale.ROOT);
        if ("true".equals(s) || "1".equals(s)) return true;
        if ("false".equals(s) || "0".equals(s)) return false;
        throw new IllegalArgumentException("Giá trị boolean không hợp lệ cho " + field);
    }

    private LocalDate parseDate(String raw, boolean english) {
        try {
            return LocalDate.parse(raw);
        } catch (Exception e) {
            throw new IllegalArgumentException(english
                    ? "Invalid date format (expected YYYY-MM-DD): " + raw
                    : "Định dạng ngày không hợp lệ (cần YYYY-MM-DD): " + raw);
        }
    }

    private Object cell(Object v) {
        if (v == null) return "";
        if (v instanceof Number || v instanceof Boolean) return v;
        return v.toString();
    }

    private List<Object> exportRow(Object... values) {
        List<Object> row = new ArrayList<>(values.length);
        for (Object v : values) {
            row.add(cell(v));
        }
        return row;
    }

    private ExportDatasetDto toDataset(
            String toolName,
            String title,
            String sheetName,
            List<String> columns,
            List<List<Object>> rows
    ) {
        if (rows == null || rows.isEmpty()) {
            return null;
        }
        return new ExportDatasetDto(toolName, title, sheetName, columns, rows);
    }

    private ExportDatasetDto buildDepartmentsExport(DepartmentListResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (DepartmentResponse d : res.items()) {
            rows.add(exportRow(d.deptId(), d.deptCode(), d.deptName(), d.facultyHead(), d.baseNodeAffinity()));
        }
        return toDataset(
                "list_departments",
                english ? "Departments List" : "Danh sách Khoa",
                english ? "Departments" : "Khoa",
                english
                        ? List.of("Dept ID", "Dept Code", "Dept Name", "Faculty Head", "Base Node")
                        : List.of("ID Khoa", "Mã khoa", "Tên khoa", "Trưởng khoa", "Node cơ sở"),
                rows
        );
    }

    private ExportDatasetDto buildStudentSummaryExport(StudentSummaryResponse res, boolean english) {
        List<List<Object>> rows = List.of(
                exportRow(res.totalStudents(), res.activeStudents(), res.onLeaveStudents(), res.graduatedStudents())
        );
        return toDataset(
                "get_student_summary",
                english ? "Student Headcount Summary" : "Thống kê số lượng sinh viên",
                english ? "StudentSummary" : "ThongKeSV",
                english
                        ? List.of("Total Students", "Active", "On Leave", "Graduated")
                        : List.of("Tổng sinh viên", "Đang học", "Bảo lưu", "Đã tốt nghiệp"),
                rows
        );
    }

    private ExportDatasetDto buildStudentsExport(String toolName, List<StudentResponse> students, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (StudentResponse s : students) {
            rows.add(exportRow(
                    s.studentId(),
                    s.fullName(),
                    s.dob(),
                    formatGender(s.gender(), english),
                    s.deptName(),
                    s.gpa(),
                    s.gpaTrend(),
                    s.academicStatus()
            ));
        }
        boolean detail = "get_student_detail".equals(toolName);
        return toDataset(
                toolName,
                detail
                        ? (english ? "Student Detail" : "Hồ sơ sinh viên")
                        : (english ? "Students List" : "Danh sách sinh viên"),
                detail
                        ? (english ? "StudentDetail" : "ChiTietSV")
                        : (english ? "Students" : "SinhVien"),
                english
                        ? List.of("Student ID", "Full Name", "DOB", "Gender", "Department", "GPA", "GPA Trend", "Status")
                        : List.of("MSSV", "Họ tên", "Ngày sinh", "Giới tính", "Khoa", "GPA", "Xu hướng GPA", "Trạng thái"),
                rows
        );
    }

    private ExportDatasetDto buildCoursesExport(CourseListResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (CourseResponse c : res.items()) {
            rows.add(exportRow(
                    c.courseId(),
                    c.courseName(),
                    c.credits(),
                    c.semester(),
                    c.lecturerName(),
                    c.deptName(),
                    c.enrolledCount(),
                    c.status(),
                    c.startDate(),
                    c.endDate()
            ));
        }
        return toDataset(
                "list_courses",
                english ? "Courses List" : "Danh sách học phần",
                english ? "Courses" : "HocPhan",
                english
                        ? List.of("Course ID", "Course Name", "Credits", "Semester", "Lecturer", "Department", "Enrolled", "Status", "Start Date", "End Date")
                        : List.of("Mã học phần", "Tên học phần", "Tín chỉ", "Học kỳ", "Giảng viên", "Khoa", "SL đăng ký", "Trạng thái", "Ngày bắt đầu", "Ngày kết thúc"),
                rows
        );
    }

    private ExportDatasetDto buildCourseGradesExport(CourseGradesResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (GradeEntryResponse g : res.items()) {
            rows.add(exportRow(
                    g.studentId(),
                    g.fullName(),
                    g.courseId() != null ? g.courseId() : res.courseId(),
                    g.courseName() != null ? g.courseName() : res.courseName(),
                    g.semester() != null ? g.semester() : res.semester(),
                    g.midtermScore(),
                    g.finalScore(),
                    g.totalScore(),
                    g.letterGrade(),
                    g.academicRank(),
                    g.gradeStatus()
            ));
        }
        String courseCode = res.courseId() != null ? res.courseId() : "Course";
        return toDataset(
                "get_course_grades",
                (english ? "Course Grades " : "Bảng điểm học phần ") + courseCode,
                "Diem_" + courseCode,
                english
                        ? List.of("Student ID", "Full Name", "Course ID", "Course Name", "Semester", "Midterm", "Final", "Total", "Letter", "Rank", "Status")
                        : List.of("MSSV", "Họ tên", "Mã HP", "Tên học phần", "Học kỳ", "Điểm quá trình", "Điểm thi", "Điểm tổng kết", "Điểm chữ", "Xếp loại", "Trạng thái"),
                rows
        );
    }

    private ExportDatasetDto buildTranscriptExport(TranscriptResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        if (res.semesters() != null) {
            for (SemesterTranscriptItem sem : res.semesters()) {
                if (sem.courses() == null) continue;
                for (GradeEntryResponse g : sem.courses()) {
                    rows.add(exportRow(
                            res.studentId(),
                            res.fullName(),
                            g.semester() != null ? g.semester() : sem.semester(),
                            g.courseId(),
                            g.courseName(),
                            g.credits(),
                            g.midtermScore(),
                            g.finalScore(),
                            g.totalScore(),
                            g.letterGrade(),
                            g.academicRank(),
                            g.gradeStatus()
                    ));
                }
            }
        }
        String sid = res.studentId() != null ? res.studentId() : "Student";
        return toDataset(
                "get_student_transcript",
                (english ? "Transcript " : "Bảng điểm ") + sid,
                "BangDiem_" + sid,
                english
                        ? List.of("Student ID", "Full Name", "Semester", "Course ID", "Course Name", "Credits", "Midterm", "Final", "Total", "Letter", "Rank", "Status")
                        : List.of("MSSV", "Họ tên", "Học kỳ", "Mã HP", "Tên học phần", "Tín chỉ", "Điểm quá trình", "Điểm thi", "Điểm tổng kết", "Điểm chữ", "Xếp loại", "Trạng thái"),
                rows
        );
    }

    private ExportDatasetDto buildContractSummaryExport(ContractSummaryResponse res, boolean english) {
        List<List<Object>> rows = List.of(
                exportRow(res.totalReceivable(), res.totalCollected(), res.totalDebt(), res.totalScholarship())
        );
        return toDataset(
                "get_contract_summary",
                english ? "Tuition Contract Summary" : "Tổng quan hợp đồng học phí",
                english ? "ContractSummary" : "TongQuanHocPhi",
                english
                        ? List.of("Total Receivable (VND)", "Total Collected (VND)", "Total Debt (VND)", "Total Scholarship (VND)")
                        : List.of("Tổng phải thu (VND)", "Đã thu (VND)", "Còn nợ (VND)", "Miễn giảm học bổng (VND)"),
                rows
        );
    }

    private ExportDatasetDto buildContractsExport(PagedResponse<ContractResponse> res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (ContractResponse c : res.items()) {
            rows.add(exportRow(
                    c.contractCode(),
                    c.studentId(),
                    c.fullName(),
                    c.deptName(),
                    c.semester(),
                    c.tuitionAmount(),
                    c.scholarshipDeduction(),
                    c.paidAmount(),
                    c.amountDue(),
                    c.paymentStatus(),
                    c.dueDate()
            ));
        }
        return toDataset(
                "search_contracts",
                english ? "Tuition Contracts" : "Danh sách hợp đồng học phí",
                english ? "Contracts" : "HopDongHocPhi",
                english
                        ? List.of("Contract Code", "Student ID", "Full Name", "Department", "Semester", "Tuition (VND)", "Scholarship (VND)", "Paid (VND)", "Amount Due (VND)", "Status", "Due Date")
                        : List.of("Mã hợp đồng", "MSSV", "Họ tên", "Khoa", "Học kỳ", "Học phí (VND)", "Học bổng (VND)", "Đã đóng (VND)", "Còn nợ (VND)", "Trạng thái", "Hạn nộp"),
                rows
        );
    }

    private ExportDatasetDto buildTuitionCalcExport(Map<String, Object> res, boolean english) {
        List<List<Object>> rows = List.of(
                exportRow(
                        res.get("studentId"),
                        res.get("semester"),
                        res.get("credits"),
                        res.get("pricePerCredit"),
                        res.get("tuitionAmount")
                )
        );
        return toDataset(
                "calculate_tuition",
                english ? "Estimated Tuition" : "Học phí dự kiến",
                english ? "TuitionCalc" : "DuKienHocPhi",
                english
                        ? List.of("Student ID", "Semester", "Total Credits", "Price/Credit (VND)", "Estimated Tuition (VND)")
                        : List.of("MSSV", "Học kỳ", "Tổng tín chỉ", "Đơn giá/TC (VND)", "Học phí dự kiến (VND)"),
                rows
        );
    }

    private ExportDatasetDto buildAcademicYearsExport(List<AcademicYearDto> years, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        for (AcademicYearDto y : years) {
            if (y.semesters() == null || y.semesters().isEmpty()) {
                rows.add(exportRow(y.name(), y.startYear(), y.endYear(), "", "", ""));
            } else {
                for (var sem : y.semesters()) {
                    rows.add(exportRow(y.name(), y.startYear(), y.endYear(), sem.code(), sem.name(), sem.semesterNum()));
                }
            }
        }
        return toDataset(
                "list_academic_years",
                english ? "Academic Years & Semesters" : "Danh sách năm học và học kỳ",
                english ? "AcademicYears" : "NamHoc",
                english
                        ? List.of("Academic Year", "Start Year", "End Year", "Semester Code", "Semester Name", "Semester No")
                        : List.of("Năm học", "Năm bắt đầu", "Năm kết thúc", "Mã học kỳ", "Tên học kỳ", "Học kỳ số"),
                rows
        );
    }

    private ExportDatasetDto buildAnalyticsStatsExport(AnalyticsStatsResponse res, boolean english) {
        List<List<Object>> rows = List.of(
                exportRow(
                        res.pageViewsToday(),
                        res.uniqueVisitorsToday(),
                        res.totalStudents(),
                        res.averageGpa(),
                        res.cacheHits(),
                        res.cacheMisses(),
                        res.hitRatio()
                )
        );
        return toDataset(
                "get_analytics_stats",
                english ? "System Analytics Statistics" : "Thống kê hệ thống",
                english ? "AnalyticsStats" : "ThongKeHeThong",
                english
                        ? List.of("Page Views Today", "Unique Visitors", "Total Students", "Average GPA", "Cache Hits", "Cache Misses", "Hit Ratio")
                        : List.of("Lượt xem hôm nay", "Khách truy cập", "Tổng sinh viên", "GPA trung bình", "Cache Hits", "Cache Misses", "Tỷ lệ Hit"),
                rows
        );
    }

    private ExportDatasetDto buildOnlineUsersExport(OnlinePresenceResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        if (res.users() != null) {
            for (OnlineUserItem u : res.users()) {
                rows.add(exportRow(u.studentId(), u.fullName(), u.deptName(), u.minutesAgo()));
            }
        }
        return toDataset(
                "get_online_users",
                english ? "Online Users" : "Người dùng trực tuyến",
                english ? "OnlineUsers" : "NguoiTrucTuyen",
                english
                        ? List.of("Student ID", "Full Name", "Department", "Minutes Ago")
                        : List.of("MSSV", "Họ tên", "Khoa", "Phút trước"),
                rows
        );
    }

    private ExportDatasetDto buildLeaderboardExport(LeaderboardResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        if (res.items() != null) {
            for (LeaderboardItem item : res.items()) {
                rows.add(exportRow(item.rank(), item.studentId(), item.fullName(), item.deptName(), item.gpa(), item.gpaTrend()));
            }
        }
        return toDataset(
                "get_gpa_leaderboard",
                english ? "Top GPA Leaderboard" : "Bảng xếp hạng GPA",
                english ? "GpaLeaderboard" : "BXH_GPA",
                english
                        ? List.of("Rank", "Student ID", "Full Name", "Department", "GPA", "GPA Trend")
                        : List.of("Hạng", "MSSV", "Họ tên", "Khoa", "GPA", "Xu hướng GPA"),
                rows
        );
    }

    private ExportDatasetDto buildClusterNodesExport(ClusterNodesResponse res, boolean english) {
        List<List<Object>> rows = new ArrayList<>();
        if (res.nodes() != null) {
            for (ClusterNodeItem n : res.nodes()) {
                rows.add(exportRow(
                        n.nodeId(),
                        n.hostname(),
                        n.tailscaleIp(),
                        n.status(),
                        n.uptime(),
                        n.cpuPercent(),
                        n.ramPercent(),
                        n.latencyMs(),
                        n.ysql() != null ? n.ysql().role() : "",
                        n.redis() != null ? n.redis().role() : ""
                ));
            }
        }
        return toDataset(
                "get_cluster_nodes",
                english ? "4-Node Cluster Status" : "Trạng thái cụm 4 Node",
                english ? "ClusterNodes" : "Cum4Node",
                english
                        ? List.of("Node", "Hostname", "Tailscale IP", "Status", "Uptime", "CPU (%)", "RAM (%)", "Latency (ms)", "YSQL Role", "Redis Role")
                        : List.of("Node", "Hostname", "Tailscale IP", "Trạng thái", "Uptime", "CPU (%)", "RAM (%)", "Độ trễ (ms)", "YSQL Role", "Redis Role"),
                rows
        );
    }

    private String serializeBounded(Object value) {
        try {
            String json = objectMapper.writeValueAsString(value);
            if (json.length() > MAX_READ_JSON_CHARS) {
                return json.substring(0, MAX_READ_JSON_CHARS) + "... [truncated]";
            }
            return json;
        } catch (Exception e) {
            return "{\"ok\":true}";
        }
    }

    private String errorJson(String message) {
        try {
            return objectMapper.writeValueAsString(Map.of("ok", false, "error", message != null ? message : "Error"));
        } catch (Exception e) {
            return "{\"ok\":false,\"error\":\"Error\"}";
        }
    }

    private String newActionId() {
        return "act-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    }

    private String formatVnd(long amount) {
        return NumberFormat.getInstance(Locale.forLanguageTag("vi-VN")).format(amount) + " đ";
    }

    private String formatGender(String gender, boolean english) {
        if ("MALE".equals(gender)) return english ? "Male" : "Nam";
        if ("FEMALE".equals(gender)) return english ? "Female" : "Nữ";
        return gender != null ? gender : "";
    }

    private String diffLabel(String before, String after) {
        if (before != null && before.equals(after)) {
            return after;
        }
        return (before != null ? before : "—") + " → " + after;
    }

    private LlmToolDefinition tool(String name, String description, Map<String, Object> schema) {
        return new LlmToolDefinition(name, description, schema);
    }

    private Map<String, Object> schema(Map<String, Object> props, List<String> required) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "object");
        m.put("properties", props);
        if (!required.isEmpty()) {
            m.put("required", required);
        }
        return m;
    }

    private Map<String, Object> strProp(String desc) {
        return Map.of("type", "string", "description", desc);
    }

    private Map<String, Object> intProp(String desc) {
        return Map.of("type", "integer", "description", desc);
    }

    private Map<String, Object> numProp(String desc) {
        return Map.of("type", "number", "description", desc);
    }

    private Map<String, Object> boolProp(String desc) {
        return Map.of("type", "boolean", "description", desc);
    }

    private Map<String, Object> enumProp(String desc, List<String> values) {
        return Map.of("type", "string", "description", desc, "enum", values);
    }
}
