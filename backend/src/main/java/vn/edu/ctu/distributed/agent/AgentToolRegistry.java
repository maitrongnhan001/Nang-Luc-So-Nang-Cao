package vn.edu.ctu.distributed.agent;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmToolDefinition;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterWebSocketHandler;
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
import vn.edu.ctu.distributed.service.AcademicYearService.CreateAcademicYearRequest;
import vn.edu.ctu.distributed.service.AnalyticsService;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.service.ContractService;
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.service.StudentService;
import vn.edu.ctu.distributed.web.dto.AgentDtos.PendingActionDto;
import vn.edu.ctu.distributed.web.dto.AgentDtos.PreviewFieldDto;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodeItem;
import vn.edu.ctu.distributed.web.dto.ContractDtos.ContractResponse;
import vn.edu.ctu.distributed.web.dto.ContractDtos.CreateContractRequest;
import vn.edu.ctu.distributed.web.dto.ContractDtos.UpdateContractPaymentRequest;
import vn.edu.ctu.distributed.web.dto.ContractDtos.UpdateContractRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CourseResponse;
import vn.edu.ctu.distributed.web.dto.GradeDtos.CreateCourseRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.UpdateGradeRequest;
import vn.edu.ctu.distributed.web.dto.GradeDtos.UpdatedGradeResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.CreateStudentRequest;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.UpdateStudentRequest;

import java.math.BigDecimal;
import java.math.RoundingMode;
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
    private final ContractService contractService;
    private final AnalyticsService analyticsService;
    private final ClusterMonitorService clusterMonitorService;
    private final AcademicYearService academicYearService;
    private final ClusterWebSocketHandler clusterWebSocketHandler;
    private final StudentRepository studentRepository;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentGradeRepository gradeRepository;
    private final TuitionContractRepository contractRepository;
    private final Validator validator;
    private final ObjectMapper objectMapper;

    public AgentToolRegistry(
            StudentService studentService,
            GradeService gradeService,
            ContractService contractService,
            AnalyticsService analyticsService,
            ClusterMonitorService clusterMonitorService,
            AcademicYearService academicYearService,
            ClusterWebSocketHandler clusterWebSocketHandler,
            StudentRepository studentRepository,
            DepartmentRepository departmentRepository,
            CourseRepository courseRepository,
            EnrollmentGradeRepository gradeRepository,
            TuitionContractRepository contractRepository,
            Validator validator,
            ObjectMapper objectMapper
    ) {
        this.studentService = studentService;
        this.gradeService = gradeService;
        this.contractService = contractService;
        this.analyticsService = analyticsService;
        this.clusterMonitorService = clusterMonitorService;
        this.academicYearService = academicYearService;
        this.clusterWebSocketHandler = clusterWebSocketHandler;
        this.studentRepository = studentRepository;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.gradeRepository = gradeRepository;
        this.contractRepository = contractRepository;
        this.validator = validator;
        this.objectMapper = objectMapper;
    }

    public record ReadExecutionResult(boolean success, String jsonContent, String summary) {}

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

        // --- WRITE TOOLS (CREATE OPENS PRE-FILLED POPUP FORM; UPDATE/DELETE/SIMULATE REQUIRE CONFIRMATION CARD) ---
        defs.add(tool("create_student", "Propose opening the pre-filled New Student creation form popup (studentId is auto-generated; student must be >= 18 years old). Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "fullName", strProp("Student full name"),
                        "dob", strProp("Date of birth in YYYY-MM-DD (must be >= 18 years old)"),
                        "gender", enumProp("Student gender", List.of("MALE", "FEMALE")),
                        "deptId", intProp("Department ID from list_departments"),
                        "academicStatus", enumProp("Optional status, defaults to ACTIVE", List.of("ACTIVE", "ON_LEAVE", "GRADUATED"))
                ), List.of())));

        defs.add(tool("update_student", "Propose updating an existing student's profile (student must remain >= 18 years old).",
                schema(Map.of(
                        "studentId", strProp("Exact existing student ID"),
                        "fullName", strProp("Updated full name (defaults to existing)"),
                        "dob", strProp("Updated DOB YYYY-MM-DD (defaults to existing)"),
                        "gender", enumProp("Updated gender", List.of("MALE", "FEMALE")),
                        "deptId", intProp("Updated department ID"),
                        "academicStatus", enumProp("Updated academic status", List.of("ACTIVE", "ON_LEAVE", "GRADUATED"))
                ), List.of("studentId"))));

        defs.add(tool("delete_student", "Propose permanently deleting a student and all cascaded grades and tuition contracts.",
                schema(Map.of("studentId", strProp("Exact student ID to delete")), List.of("studentId"))));

        defs.add(tool("create_course", "Propose opening the pre-filled Add New Course form popup. Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.ofEntries(
                        Map.entry("courseId", strProp("Optional course code, e.g. CS502 (auto-generated if omitted)")),
                        Map.entry("courseName", strProp("Course name")),
                        Map.entry("deptId", intProp("Department ID from list_departments")),
                        Map.entry("credits", intProp("Course credits (1..10, default 3)")),
                        Map.entry("semester", strProp("Semester string, e.g. '2026 - 2027 HK1'")),
                        Map.entry("lecturerName", strProp("Optional lecturer name")),
                        Map.entry("registrationStartDate", strProp("Optional registration start date YYYY-MM-DD")),
                        Map.entry("startDate", strProp("Optional course start date YYYY-MM-DD")),
                        Map.entry("endDate", strProp("Optional course end date YYYY-MM-DD")),
                        Map.entry("midtermWeight", intProp("Optional integer midterm weight % (0..60, default 40; midtermWeight + finalWeight = 100)")),
                        Map.entry("finalWeight", intProp("Optional integer final weight % (40..100, default 60; midtermWeight + finalWeight = 100)"))
                ), List.of())));

        defs.add(tool("update_grade", "Propose updating midtermScore and finalScore (0..10) for an enrollmentId. Server computes totalScore, letterGrade, rank, and GPA.",
                schema(Map.of(
                        "enrollmentId", intProp("Enrollment grade ID from get_course_grades or get_student_transcript"),
                        "midtermScore", numProp("Midterm score 0.0..10.0"),
                        "finalScore", numProp("Final score 0.0..10.0"),
                        "gradeStatus", enumProp("SAVED (official) or DRAFT", List.of("SAVED", "DRAFT"))
                ), List.of("enrollmentId", "midtermScore", "finalScore"))));

        defs.add(tool("create_contract", "Propose opening the pre-filled Create Tuition Contract form popup in ACID YugabyteDB. Pass all fields explicitly mentioned by the user and omit unknown fields so the user can review/complete them in the form.",
                schema(Map.of(
                        "studentId", strProp("Existing student ID"),
                        "semester", strProp("Semester name, e.g. '2024 - 2025 HK1'"),
                        "tuitionAmount", intProp("Total tuition in integer VND (>= 0)"),
                        "scholarshipDeduction", intProp("Optional scholarship deduction in integer VND (<= tuitionAmount)"),
                        "paidAmount", intProp("Optional initial paid amount in integer VND (<= tuition - scholarship)")
                ), List.of())));

        defs.add(tool("update_contract", "Propose editing an existing tuition contract's semester, amounts, or payment status.",
                schema(Map.of(
                        "contractId", intProp("Existing contract ID"),
                        "semester", strProp("Semester name (defaults to existing)"),
                        "tuitionAmount", intProp("Total tuition in VND"),
                        "scholarshipDeduction", intProp("Scholarship deduction in VND"),
                        "paidAmount", intProp("Paid amount in VND"),
                        "paymentStatus", enumProp("Optional status", List.of("PAID", "PARTIAL", "PENDING", "OVERDUE"))
                ), List.of("contractId"))));

        defs.add(tool("update_contract_payment", "Propose updating payment status (PAID|PARTIAL|PENDING|OVERDUE) and paidAmount on a tuition contract.",
                schema(Map.of(
                        "contractId", intProp("Existing contract ID"),
                        "paymentStatus", enumProp("New payment status", List.of("PAID", "PARTIAL", "PENDING", "OVERDUE")),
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
        try {
            JsonNode args = parseArgs(argsJson);
            Object data;
            String summary;
            switch (toolName) {
                case "list_departments" -> {
                    var res = studentService.listDepartments();
                    data = res;
                    summary = res.items().size() + " khoa";
                }
                case "get_student_summary" -> {
                    var res = studentService.getSummary();
                    data = res;
                    summary = "Tổng " + res.totalStudents() + " SV";
                }
                case "search_students" -> {
                    int size = Math.min(Math.max(optInt(args, "size", 20), 1), 50);
                    var res = studentService.searchStudents(
                            optInteger(args, "deptId"),
                            optUpper(args, "status"),
                            optStr(args, "q"),
                            Math.max(optInt(args, "page", 0), 0),
                            size
                    );
                    data = res;
                    summary = res.items().size() + "/" + res.totalItems() + " sinh viên";
                }
                case "get_student_detail" -> {
                    String sid = reqStr(args, "studentId").toUpperCase(Locale.ROOT);
                    var res = studentService.getStudent(sid);
                    data = res;
                    summary = res.studentId() + " - " + res.fullName();
                }
                case "list_courses" -> {
                    var res = gradeService.listCourses(
                            optStr(args, "semester"),
                            optInteger(args, "deptId"),
                            optStr(args, "q")
                    ).data();
                    data = res;
                    summary = res.items().size() + " học phần";
                }
                case "get_course_grades" -> {
                    String cid = reqStr(args, "courseId").toUpperCase(Locale.ROOT);
                    var res = gradeService.getCourseGrades(cid).data();
                    data = res;
                    summary = res.courseId() + " (" + res.items().size() + " SV)";
                }
                case "get_student_transcript" -> {
                    String sid = reqStr(args, "studentId").toUpperCase(Locale.ROOT);
                    var res = gradeService.getStudentTranscript(sid).data();
                    data = res;
                    summary = "Bảng điểm " + res.studentId();
                }
                case "get_contract_summary" -> {
                    var res = contractService.getSummary(optStr(args, "semester"));
                    data = res;
                    summary = "Tổng phải thu " + formatVnd(res.totalReceivable());
                }
                case "search_contracts" -> {
                    int size = Math.min(Math.max(optInt(args, "size", 20), 1), 50);
                    var res = contractService.searchContracts(
                            optStr(args, "semester"),
                            optInteger(args, "deptId"),
                            optUpper(args, "paymentStatus"),
                            optStr(args, "q"),
                            Math.max(optInt(args, "page", 0), 0),
                            size
                    );
                    data = res;
                    summary = res.items().size() + "/" + res.totalItems() + " hợp đồng";
                }
                case "calculate_tuition" -> {
                    String sid = Objects.requireNonNull(reqStr(args, "studentId").toUpperCase(Locale.ROOT));
                    var res = contractService.calculateTuition(sid, optStr(args, "semester"));
                    data = res;
                    long tuitionVal = res.get("tuitionAmount") instanceof Number n ? n.longValue() : 0L;
                    summary = res.get("credits") + " tín chỉ (" + formatVnd(tuitionVal) + ")";
                }
                case "list_academic_years" -> {
                    List<AcademicYearDto> years = academicYearService.getAcademicYears();
                    data = Map.of("items", years);
                    summary = years.size() + " năm học";
                }
                case "get_analytics_stats" -> {
                    var res = analyticsService.getStats().data();
                    data = res;
                    summary = "GPA TB " + res.averageGpa() + " • " + res.totalStudents() + " SV";
                }
                case "get_online_users" -> {
                    var res = analyticsService.getOnlineUsers().data();
                    data = res;
                    summary = res.count() + " trực tuyến";
                }
                case "get_gpa_leaderboard" -> {
                    int top = Math.min(Math.max(optInt(args, "top", 10), 1), 50);
                    var res = analyticsService.getLeaderboard(optInteger(args, "deptId"), top).data();
                    data = res;
                    summary = "Top " + res.items().size() + " GPA";
                }
                case "get_cluster_nodes" -> {
                    var res = clusterMonitorService.getClusterNodes();
                    data = res;
                    summary = "RF=" + res.replicationFactor() + ", ổn định=" + res.clusterStable();
                }
                default -> {
                    return new ReadExecutionResult(false, "{\"ok\":false,\"error\":\"Unsupported read tool: " + toolName + "\"}", "Unknown tool");
                }
            }
            return new ReadExecutionResult(true, serializeBounded(data), summary);
        } catch (ResourceNotFoundException | BusinessRuleException ex) {
            return new ReadExecutionResult(false, errorJson(ex.getMessage()), ex.getMessage());
        } catch (Exception ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Tool execution failed";
            return new ReadExecutionResult(false, errorJson(msg), msg);
        }
    }

    public WriteProposalResult prepareWriteAction(String actionType, String argsJson, boolean english) {
        try {
            JsonNode args = parseArgs(argsJson);
            return switch (actionType) {
                case "create_student" -> prepareCreateStudent(args, english);
                case "update_student" -> prepareUpdateStudent(args, english);
                case "delete_student" -> prepareDeleteStudent(args, english);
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
        return switch (actionType.trim()) {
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
                Student existing = findStudent(sid, english);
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
            case "create_course" -> {
                Integer mWeight = optInteger(args, "midtermWeight");
                Integer fWeight = optInteger(args, "finalWeight");
                if (mWeight == null && fWeight == null) {
                    mWeight = 40;
                    fWeight = 60;
                } else if (mWeight == null) {
                    mWeight = 100 - fWeight;
                } else if (fWeight == null) {
                    fWeight = 100 - mWeight;
                }
                CreateCourseRequest req = new CreateCourseRequest(
                        optUpper(args, "courseId"),
                        reqStr(args, "courseName"),
                        reqInt(args, "credits"),
                        reqStr(args, "semester"),
                        reqInt(args, "deptId"),
                        optStr(args, "lecturerName"),
                        parseDate(reqStr(args, "registrationStartDate"), english),
                        parseDate(reqStr(args, "startDate"), english),
                        parseDate(reqStr(args, "endDate"), english),
                        mWeight,
                        fWeight,
                        null,
                        false
                );
                validateDto(req);
                CourseResponse created = gradeService.createCourse(req).data();
                String summary = english
                        ? "Created course " + created.courseId() + " (" + created.courseName() + ")"
                        : "Đã thêm học phần " + created.courseId() + " (" + created.courseName() + ")";
                yield new ActionExecutionOutcome(summary, List.of("grades"), created);
            }
            case "update_grade" -> {
                long enrollmentId = reqLong(args, "enrollmentId");
                EnrollmentGrade existing = findEnrollment(enrollmentId, english);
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
                TuitionContract existing = findContract(contractId, english);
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
        Department dept = deptId != null ? findDepartment(deptId, english) : null;
        if (academicStatus != null && !Set.of("ACTIVE", "ON_LEAVE", "GRADUATED").contains(academicStatus)) {
            return WriteProposalResult.fail(english
                    ? "Academic status must be ACTIVE, ON_LEAVE, or GRADUATED"
                    : "Trạng thái học vụ phải là ACTIVE, ON_LEAVE hoặc GRADUATED");
        }

        String previewId = studentService.generateNextStudentId();
        String effectiveStatus = academicStatus != null ? academicStatus : "ACTIVE";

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
        if (dept != null) fields.add(new PreviewFieldDto(english ? "Department" : "Khoa", dept.getDeptName() + " (ID " + dept.getDeptId() + ")"));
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
        Student existing = findStudent(sid, english);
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
        Department dept = findDepartment(deptId, english);
        String academicStatus = Objects.toString(req.academicStatus(), existing.getAcademicStatus());

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("studentId", sid);
        canonical.put("fullName", req.fullName());
        canonical.put("dob", String.valueOf(req.dob()));
        canonical.put("gender", req.gender());
        canonical.put("deptId", deptId);
        canonical.put("academicStatus", academicStatus);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Student ID" : "Mã SV", sid),
                new PreviewFieldDto(english ? "Full Name" : "Họ và tên", diffLabel(existing.getFullName(), req.fullName())),
                new PreviewFieldDto(english ? "Date of Birth" : "Ngày sinh", diffLabel(String.valueOf(existing.getDob()), String.valueOf(req.dob()))),
                new PreviewFieldDto(english ? "Gender" : "Giới tính", formatGender(req.gender(), english)),
                new PreviewFieldDto(english ? "Department" : "Khoa", dept.getDeptName() + " (ID " + dept.getDeptId() + ")"),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", diffLabel(existing.getAcademicStatus(), academicStatus))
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
        Student existing = findStudent(sid, english);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Student ID" : "Mã SV", existing.getStudentId()),
                new PreviewFieldDto(english ? "Full Name" : "Họ và tên", existing.getFullName()),
                new PreviewFieldDto(english ? "Department" : "Khoa", existing.getDepartment().getDeptName()),
                new PreviewFieldDto("GPA", String.valueOf(existing.getGpa()))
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
        EnrollmentGrade existing = findEnrollment(enrollmentId, english);
        UpdateGradeRequest req = buildUpdateGradeRequest(args, existing);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }

        BigDecimal expectedTotal = req.midtermScore().multiply(new BigDecimal("0.40"))
                .add(req.finalScore().multiply(new BigDecimal("0.60")))
                .setScale(1, RoundingMode.HALF_UP);
        String gradeStatus = Objects.toString(req.gradeStatus(), "SAVED");

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("enrollmentId", enrollmentId);
        canonical.put("midtermScore", req.midtermScore());
        canonical.put("finalScore", req.finalScore());
        canonical.put("gradeStatus", gradeStatus);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Student" : "Sinh viên", existing.getStudent().getStudentId() + " — " + existing.getStudent().getFullName()),
                new PreviewFieldDto(english ? "Course" : "Học phần", existing.getCourse().getCourseId() + " — " + existing.getCourse().getCourseName()),
                new PreviewFieldDto(english ? "Midterm (40%)" : "Giữa kỳ (40%)", diffLabel(String.valueOf(existing.getMidtermScore()), req.midtermScore().toPlainString())),
                new PreviewFieldDto(english ? "Final (60%)" : "Cuối kỳ (60%)", diffLabel(String.valueOf(existing.getFinalScore()), req.finalScore().toPlainString())),
                new PreviewFieldDto(english ? "Computed Total" : "Tổng kết dự kiến", expectedTotal.toPlainString()),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", gradeStatus)
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_grade",
                "UPDATE",
                "MEDIUM",
                english ? "Update Course Grade" : "Cập nhật điểm học phần",
                english
                        ? "Saves scores to YugabyteDB, recalculates GPA via sp_calculate_student_gpa, and invalidates Redis caches."
                        : "Lưu điểm vào YugabyteDB, tự tính lại GPA qua stored procedure và xoá cache Redis.",
                null,
                List.of("grades", "analytics"),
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
        String regStartRaw = optStr(args, "registrationStartDate");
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
            if (fWeight < 40) {
                return WriteProposalResult.fail(english
                        ? "Final score weight cannot be less than 40%"
                        : "Tỉ lệ điểm cuối kỳ không được dưới 40%");
            }
            if (mWeight + fWeight != 100) {
                return WriteProposalResult.fail(english
                        ? "Sum of midterm and final weights must equal 100%"
                        : "Tổng tỉ lệ giữa kỳ và cuối kỳ phải bằng đúng 100%");
            }
        }

        if (courseIdRaw != null && courseRepository.existsById(courseIdRaw)) {
            return WriteProposalResult.fail(english
                    ? "Course ID already exists: " + courseIdRaw
                    : "Mã học phần đã tồn tại: " + courseIdRaw);
        }
        Department dept = deptId != null ? findDepartment(deptId, english) : null;
        if (credits != null && (credits < 1 || credits > 10)) {
            return WriteProposalResult.fail(english
                    ? "Credits must be between 1 and 10"
                    : "Số tín chỉ phải từ 1 đến 10");
        }
        LocalDate regStart = regStartRaw != null ? parseDate(regStartRaw, english) : null;
        LocalDate startDate = startRaw != null ? parseDate(startRaw, english) : null;
        LocalDate endDate = endRaw != null ? parseDate(endRaw, english) : null;
        if (regStart != null && startDate != null && !regStart.isBefore(startDate)) {
            return WriteProposalResult.fail(english
                    ? "Registration start date must be strictly before start date"
                    : "Ngày bắt đầu đăng ký phải trước ngày bắt đầu môn học");
        }
        if (startDate != null && endDate != null && endDate.isBefore(startDate.plusMonths(1))) {
            return WriteProposalResult.fail(english
                    ? "Start date must be at least 1 month before end date"
                    : "Ngày bắt đầu môn học phải trước ngày kết thúc ít nhất 1 tháng");
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (courseIdRaw != null) canonical.put("courseId", courseIdRaw);
        if (courseName != null) canonical.put("courseName", courseName);
        if (deptId != null) canonical.put("deptId", deptId);
        if (credits != null) canonical.put("credits", credits);
        if (semester != null) canonical.put("semester", semester);
        if (lecturerName != null) canonical.put("lecturerName", lecturerName);
        if (regStart != null) canonical.put("registrationStartDate", String.valueOf(regStart));
        if (startDate != null) canonical.put("startDate", String.valueOf(startDate));
        if (endDate != null) canonical.put("endDate", String.valueOf(endDate));
        if (mWeight != null && fWeight != null) {
            canonical.put("midtermWeight", mWeight);
            canonical.put("finalWeight", fWeight);
        }

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (courseIdRaw != null) fields.add(new PreviewFieldDto(english ? "Course ID" : "Mã học phần", courseIdRaw));
        if (courseName != null) fields.add(new PreviewFieldDto(english ? "Course Name" : "Tên học phần", courseName));
        if (dept != null) fields.add(new PreviewFieldDto(english ? "Department" : "Khoa", dept.getDeptName()));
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
                english ? "Add New Course" : "Thêm học phần mới",
                english
                        ? "Pre-filled course creation form popup for review and submission."
                        : "Biểu mẫu thêm học phần mới điền sẵn thông tin để kiểm tra và lưu vào YugabyteDB.",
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

        Student student = sidRaw != null ? findStudent(sidRaw, english) : null;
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
        if (tuition != null && scholarship != null && scholarship > tuition) {
            return WriteProposalResult.fail(english
                    ? "Scholarship deduction cannot exceed tuition amount"
                    : "Số tiền học bổng không được lớn hơn tổng học phí");
        }
        if (tuition != null && paid != null) {
            long effScholarship = scholarship != null ? scholarship : 0L;
            if (paid > tuition - effScholarship) {
                return WriteProposalResult.fail(english
                        ? "Paid amount cannot exceed net payable tuition"
                        : "Số tiền đã nộp không được lớn hơn học phí phải nộp");
            }
        }

        Map<String, Object> canonical = new LinkedHashMap<>();
        if (student != null) {
            canonical.put("studentId", student.getStudentId());
            canonical.put("studentFullName", student.getFullName());
        }
        if (semester != null) canonical.put("semester", semester);
        if (tuition != null) canonical.put("tuitionAmount", tuition);
        if (scholarship != null) canonical.put("scholarshipDeduction", scholarship);
        if (paid != null) canonical.put("paidAmount", paid);

        List<PreviewFieldDto> fields = new ArrayList<>();
        if (student != null) fields.add(new PreviewFieldDto(english ? "Student" : "Sinh viên", student.getStudentId() + " — " + student.getFullName()));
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
        TuitionContract existing = findContract(contractId, english);
        UpdateContractRequest req = buildUpdateContractRequest(args, existing);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }
        long tuition = req.tuitionAmount() != null ? req.tuitionAmount() : 0L;
        long scholarship = req.scholarshipDeduction() != null ? req.scholarshipDeduction() : 0L;
        long paid = req.paidAmount() != null ? req.paidAmount() : 0L;
        if (scholarship > tuition) {
            return WriteProposalResult.fail(english
                    ? "Scholarship deduction cannot exceed tuition amount"
                    : "Số tiền học bổng không được lớn hơn tổng học phí");
        }
        long net = tuition - scholarship;
        if (paid > net) {
            return WriteProposalResult.fail(english
                    ? "Paid amount cannot exceed net payable tuition"
                    : "Số tiền đã nộp không được lớn hơn học phí phải nộp");
        }
        String paymentStatus = Objects.toString(req.paymentStatus(), existing.getPaymentStatus());

        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("contractId", contractId);
        canonical.put("semester", req.semester());
        canonical.put("tuitionAmount", tuition);
        canonical.put("scholarshipDeduction", scholarship);
        canonical.put("paidAmount", paid);
        canonical.put("paymentStatus", paymentStatus);

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Contract" : "Hợp đồng", existing.getContractCode() + " (" + existing.getStudent().getStudentId() + ")"),
                new PreviewFieldDto(english ? "Semester" : "Học kỳ", diffLabel(existing.getSemester(), req.semester())),
                new PreviewFieldDto(english ? "Tuition" : "Tổng học phí", formatVnd(tuition)),
                new PreviewFieldDto(english ? "Scholarship" : "Miễn giảm", formatVnd(scholarship)),
                new PreviewFieldDto(english ? "Paid" : "Đã đóng", formatVnd(paid)),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", paymentStatus)
        );

        return WriteProposalResult.ok(new PendingActionDto(
                newActionId(),
                "update_contract",
                "UPDATE",
                "MEDIUM",
                english ? "Update Tuition Contract " + existing.getContractCode() : "Cập nhật hợp đồng " + existing.getContractCode(),
                english ? "Updates tuition contract terms directly in YugabyteDB." : "Cập nhật thông tin hợp đồng học phí trực tiếp vào YugabyteDB.",
                null,
                List.of("contracts"),
                fields,
                canonical
        ));
    }

    private WriteProposalResult prepareUpdateContractPayment(JsonNode args, boolean english) {
        long contractId = reqLong(args, "contractId");
        TuitionContract existing = findContract(contractId, english);
        String status = Objects.requireNonNull(reqStr(args, "paymentStatus").toUpperCase(Locale.ROOT));
        Long paidArg = optLongNullable(args, "paidAmount");

        UpdateContractPaymentRequest req = new UpdateContractPaymentRequest(status, paidArg);
        String validationErr = validateDtoMessage(req);
        if (validationErr != null) {
            return WriteProposalResult.fail(validationErr);
        }

        long tuitionAmt = existing.getTuitionAmount() != null ? existing.getTuitionAmount() : 0L;
        long scholarshipAmt = existing.getScholarshipDeduction() != null ? existing.getScholarshipDeduction() : 0L;
        long existingPaid = existing.getPaidAmount() != null ? existing.getPaidAmount() : 0L;
        long netPayable = tuitionAmt - scholarshipAmt;
        if ("PAID".equals(status)) {
            paidArg = netPayable;
        } else if (paidArg != null && paidArg > netPayable) {
            return WriteProposalResult.fail(english
                    ? "Paid amount exceeds net payable amount (" + formatVnd(netPayable) + ")"
                    : "Số tiền thanh toán vượt quá số tiền phải nộp (" + formatVnd(netPayable) + ")");
        } else if (paidArg == null && ("PENDING".equals(status) || "OVERDUE".equals(status))) {
            paidArg = 0L;
        }

        long effectivePaid = paidArg != null ? paidArg : existingPaid;
        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("contractId", contractId);
        canonical.put("paymentStatus", status);
        if (paidArg != null) {
            canonical.put("paidAmount", paidArg);
        }

        List<PreviewFieldDto> fields = List.of(
                new PreviewFieldDto(english ? "Contract" : "Hợp đồng", existing.getContractCode() + " — " + existing.getStudent().getFullName()),
                new PreviewFieldDto(english ? "Status" : "Trạng thái", diffLabel(existing.getPaymentStatus(), status)),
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
        if (name != null && academicYearService.existsByName(name)) {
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

    private UpdateStudentRequest buildUpdateStudentRequest(JsonNode args, Student existing, boolean english) {
        String fullName = optStr(args, "fullName");
        String dobRaw = optStr(args, "dob");
        String gender = optUpper(args, "gender");
        Integer deptId = optInteger(args, "deptId");
        String status = optUpper(args, "academicStatus");

        return new UpdateStudentRequest(
                fullName != null ? fullName.trim() : existing.getFullName(),
                dobRaw != null ? parseDate(dobRaw, english) : existing.getDob(),
                gender != null ? gender : existing.getGender(),
                deptId != null ? deptId : existing.getDepartment().getDeptId(),
                status != null ? status : existing.getAcademicStatus()
        );
    }

    private UpdateGradeRequest buildUpdateGradeRequest(JsonNode args, EnrollmentGrade existing) {
        BigDecimal midterm = reqDecimal(args, "midtermScore");
        BigDecimal finalScore = reqDecimal(args, "finalScore");
        String status = optUpper(args, "gradeStatus");
        if (status == null || status.isBlank()) {
            status = existing.getGradeStatus() != null ? existing.getGradeStatus() : "SAVED";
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

    private UpdateContractRequest buildUpdateContractRequest(JsonNode args, TuitionContract existing) {
        String semester = optStr(args, "semester");
        Long tuition = optLongNullable(args, "tuitionAmount");
        Long scholarship = optLongNullable(args, "scholarshipDeduction");
        Long paid = optLongNullable(args, "paidAmount");
        String status = optUpper(args, "paymentStatus");

        return new UpdateContractRequest(
                semester != null ? semester.trim() : existing.getSemester(),
                tuition != null ? tuition : existing.getTuitionAmount(),
                scholarship != null ? scholarship : existing.getScholarshipDeduction(),
                paid != null ? paid : existing.getPaidAmount(),
                status != null ? status : existing.getPaymentStatus()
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

    private Student findStudent(@NonNull String studentId, boolean english) {
        return studentRepository.findById(Objects.requireNonNull(studentId)).orElseThrow(() -> new ResourceNotFoundException(
                "Không tìm thấy sinh viên với mã: " + studentId,
                english ? "Student not found: " + studentId : "Không tìm thấy sinh viên với mã: " + studentId
        ));
    }

    private Department findDepartment(int deptId, boolean english) {
        return departmentRepository.findById(Objects.requireNonNull(deptId)).orElseThrow(() -> new ResourceNotFoundException(
                "Không tìm thấy khoa với mã: " + deptId,
                english ? "Department not found: " + deptId : "Không tìm thấy khoa với mã: " + deptId
        ));
    }

    private EnrollmentGrade findEnrollment(long enrollmentId, boolean english) {
        return gradeRepository.findById(Objects.requireNonNull(enrollmentId)).orElseThrow(() -> new ResourceNotFoundException(
                "Không tìm thấy bản ghi điểm mã: " + enrollmentId,
                english ? "Enrollment grade not found: " + enrollmentId : "Không tìm thấy bản ghi điểm mã: " + enrollmentId
        ));
    }

    private TuitionContract findContract(long contractId, boolean english) {
        return contractRepository.findById(Objects.requireNonNull(contractId)).orElseThrow(() -> new ResourceNotFoundException(
                "Không tìm thấy hợp đồng học phí mã: " + contractId,
                english ? "Contract not found: " + contractId : "Không tìm thấy hợp đồng học phí mã: " + contractId
        ));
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

    private BigDecimal reqDecimal(JsonNode node, String field) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull()) {
            throw new IllegalArgumentException("Thiếu điểm số bắt buộc: " + field);
        }
        try {
            return val.isNumber() ? val.decimalValue() : new BigDecimal(val.asText().trim());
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
