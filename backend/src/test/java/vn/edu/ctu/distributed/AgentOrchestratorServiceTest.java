package vn.edu.ctu.distributed;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import vn.edu.ctu.distributed.agent.AgentOrchestratorService;
import vn.edu.ctu.distributed.agent.AgentRedisQueryService;
import vn.edu.ctu.distributed.agent.AgentRedisSyncScheduler;
import vn.edu.ctu.distributed.agent.AgentToolRegistry;
import vn.edu.ctu.distributed.agent.llm.LlmClient;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionRequest;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionResponse;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmToolCall;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.config.AgentProperties;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.ClusterWebSocketHandler;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.service.ContractService;
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.service.StudentService;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatMessageDto;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatRequest;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExecuteAgentActionRequest;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExecuteAgentActionResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentListResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.DepartmentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentResponse;
import vn.edu.ctu.distributed.web.dto.StudentDtos.StudentSummaryResponse;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AgentOrchestratorServiceTest {

    private LlmClient llmClient;
    private StudentService studentService;
    private GradeService gradeService;
    private ContractService contractService;
    private ClusterMonitorService clusterMonitorService;
    private AcademicYearService academicYearService;
    private ClusterWebSocketHandler clusterWebSocketHandler;
    private AgentRedisQueryService redisQueryService;
    private AgentRedisSyncScheduler redisSyncScheduler;
    private AgentOrchestratorService orchestrator;

    @BeforeEach
    void setUp() {
        llmClient = mock(LlmClient.class);
        when(llmClient.providerName()).thenReturn("agy-remote");
        when(llmClient.modelName()).thenReturn("gemini-4-hydrogen-medium");
        when(llmClient.isConfigured()).thenReturn(true);

        studentService = mock(StudentService.class);
        gradeService = mock(GradeService.class);
        contractService = mock(ContractService.class);
        clusterMonitorService = mock(ClusterMonitorService.class);
        academicYearService = mock(AcademicYearService.class);
        clusterWebSocketHandler = mock(ClusterWebSocketHandler.class);
        redisQueryService = mock(AgentRedisQueryService.class);
        redisSyncScheduler = mock(AgentRedisSyncScheduler.class);

        ClusterNodeProperties clusterProps = new ClusterNodeProperties();
        clusterProps.setNodeId(1);

        AgentProperties agentProps = new AgentProperties();
        agentProps.setProvider("agy-remote");
        agentProps.setMaxToolIterations(5);
        agentProps.setMaxHistoryMessages(20);

        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

        AgentToolRegistry registry = new AgentToolRegistry(
                studentService,
                gradeService,
                contractService,
                clusterMonitorService,
                academicYearService,
                clusterWebSocketHandler,
                redisQueryService,
                redisSyncScheduler,
                validator,
                objectMapper
        );

        orchestrator = new AgentOrchestratorService(llmClient, registry, agentProps, clusterProps);
    }

    @Test
    void shouldRunMultiStepReadToolLoopWithoutCreatingPendingActions() {
        when(redisQueryService.listDepartments()).thenReturn(new DepartmentListResponse(List.of(
                new DepartmentResponse(1, "CNTT", "Công nghệ Thông tin", "PGS. An", 1)
        )));
        when(redisQueryService.getStudentSummary()).thenReturn(new StudentSummaryResponse(15, 12, 2, 1));

        when(llmClient.complete(any()))
                .thenReturn(new LlmCompletionResponse("", List.of(
                        new LlmToolCall("call-1", "list_departments", "{}"),
                        new LlmToolCall("call-2", "get_student_summary", "{}")
                )))
                .thenReturn(new LlmCompletionResponse("Hiện có 15 sinh viên (12 đang học).", List.of()));

        AgentChatResponse response = orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Thống kê sinh viên?")), "students"),
                false
        );

        assertEquals("Hiện có 15 sinh viên (12 đang học).", response.reply());
        assertEquals(2, response.toolTraces().size());
        assertEquals("READ", response.toolTraces().get(0).mode());
        assertTrue(response.pendingActions().isEmpty());
        assertEquals(2, response.exportDatasets().size());
        assertEquals("list_departments", response.exportDatasets().get(0).toolName());
        assertEquals(List.of("ID Khoa", "Mã khoa", "Tên khoa", "Trưởng khoa", "Node cơ sở"),
                response.exportDatasets().get(0).columns());
        assertEquals(1, response.exportDatasets().get(0).rows().size());
        assertEquals("get_student_summary", response.exportDatasets().get(1).toolName());
        assertEquals(List.of(15L, 12L, 2L, 1L), response.exportDatasets().get(1).rows().get(0));
        verify(llmClient, times(2)).complete(any());
        verifyNoInteractions(studentService, gradeService, contractService, academicYearService, clusterMonitorService);
    }

    @Test
    void shouldInterceptWriteProposalWithoutCallingDomainServiceDuringChat() {
        DepartmentResponse cntt = new DepartmentResponse(1, "CNTT", "Công nghệ Thông tin", "PGS. An", 1);
        when(redisQueryService.listDepartments()).thenReturn(new DepartmentListResponse(List.of(cntt)));
        when(redisQueryService.findDepartment(1, false)).thenReturn(cntt);
        when(redisQueryService.generateNextStudentId()).thenReturn("SV20260016");

        String createArgs = """
                {"fullName":"Trần Minh Khôi","dob":"2004-06-15","gender":"MALE","deptId":1}
                """;
        when(llmClient.complete(any()))
                .thenReturn(new LlmCompletionResponse("", List.of(
                        new LlmToolCall("call-0", "list_departments", "{}")
                )))
                .thenReturn(new LlmCompletionResponse("", List.of(
                        new LlmToolCall("call-1", "create_student", createArgs)
                )));

        AgentChatResponse response = orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Thêm sinh viên Trần Minh Khôi...")), "students"),
                false
        );

        assertEquals(1, response.pendingActions().size());
        assertTrue(response.exportDatasets().isEmpty());
        assertEquals("create_student", response.pendingActions().get(0).actionType());
        assertEquals("CREATE", response.pendingActions().get(0).operation());
        assertEquals("LOW", response.pendingActions().get(0).riskLevel());
        assertEquals("SV20260016", response.pendingActions().get(0).arguments().get("previewStudentId"));
        assertTrue(response.reply().contains("biểu mẫu"));
        verifyNoInteractions(studentService, gradeService, contractService, academicYearService, clusterMonitorService);
    }

    @Test
    void shouldAllowPartialCreateStudentAndCreateCourseProposalsForPopupPreFill() {
        DepartmentResponse cntt = new DepartmentResponse(1, "CNTT", "Công nghệ Thông tin", "PGS. An", 1);
        when(redisQueryService.findDepartment(1, false)).thenReturn(cntt);
        when(redisQueryService.generateNextStudentId()).thenReturn("SV20260017");

        when(llmClient.complete(any())).thenReturn(new LlmCompletionResponse("", List.of(
                new LlmToolCall("call-1", "create_student", """
                        {"fullName":"Lê Hoàng Nam","deptId":1}
                        """)
        )));

        AgentChatResponse partialStudentResp = orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Thêm sinh viên Lê Hoàng Nam khoa CNTT")), "students"),
                false
        );

        assertEquals(1, partialStudentResp.pendingActions().size());
        assertEquals("create_student", partialStudentResp.pendingActions().get(0).actionType());
        assertEquals("Lê Hoàng Nam", partialStudentResp.pendingActions().get(0).arguments().get("fullName"));
        assertEquals("SV20260017", partialStudentResp.pendingActions().get(0).arguments().get("previewStudentId"));
        assertNull(partialStudentResp.pendingActions().get(0).arguments().get("dob"));

        when(redisQueryService.courseExists("CS502")).thenReturn(false);
        when(llmClient.complete(any())).thenReturn(new LlmCompletionResponse("", List.of(
                new LlmToolCall("call-2", "create_course", """
                        {"courseId":"CS502","courseName":"Cơ sở dữ liệu phân tán nâng cao","credits":3,"deptId":1}
                        """)
        )));

        AgentChatResponse courseResp = orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Thêm học phần CS502 Cơ sở dữ liệu phân tán nâng cao 3 tín chỉ")), "grades"),
                false
        );

        assertEquals(1, courseResp.pendingActions().size());
        assertEquals("create_course", courseResp.pendingActions().get(0).actionType());
        assertEquals("CREATE", courseResp.pendingActions().get(0).operation());
        assertEquals("CS502", courseResp.pendingActions().get(0).arguments().get("courseId"));
        verifyNoInteractions(studentService, gradeService, contractService, academicYearService, clusterMonitorService);
    }

    @Test
    void shouldFeedPreValidationFailureBackToLlmInsteadOfReturningCard() {
        String underageArgs = """
                {"fullName":"Nguyễn Bé","dob":"2015-01-01","gender":"MALE","deptId":1}
                """;
        when(llmClient.complete(any()))
                .thenReturn(new LlmCompletionResponse("", List.of(
                        new LlmToolCall("call-1", "create_student", underageArgs)
                )))
                .thenReturn(new LlmCompletionResponse("Sinh viên chưa đủ 18 tuổi, vui lòng kiểm tra lại ngày sinh.", List.of()));

        AgentChatResponse response = orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Thêm bé 2015")), "students"),
                false
        );

        assertTrue(response.pendingActions().isEmpty());
        assertEquals("WRITE_PROPOSED", response.toolTraces().get(0).mode());
        assertFalse(response.toolTraces().get(0).success());
        assertTrue(response.reply().contains("18"));
        verify(llmClient, times(2)).complete(any());
        verifyNoInteractions(studentService, gradeService, contractService, academicYearService, clusterMonitorService);
    }

    @Test
    void shouldExecuteConfirmedActionOnceAndRejectUnknownActions() {
        StudentResponse createdDto = new StudentResponse(
                "SV20260016", "Trần Minh Khôi", LocalDate.of(2004, 6, 15),
                "MALE", 1, "Công nghệ Thông tin", BigDecimal.ZERO, BigDecimal.ZERO, "ACTIVE", Instant.now()
        );
        when(studentService.createStudent(any())).thenReturn(createdDto);

        ExecuteAgentActionResponse execResp = orchestrator.executeAction(
                new ExecuteAgentActionRequest("create_student", Map.of(
                        "fullName", "Trần Minh Khôi",
                        "dob", "2004-06-15",
                        "gender", "MALE",
                        "deptId", 1
                )),
                false
        );

        assertEquals("EXECUTED", execResp.status());
        assertEquals("create_student", execResp.actionType());
        assertTrue(execResp.affectedTabs().contains("students"));
        verify(studentService, times(1)).createStudent(any());
        verify(redisSyncScheduler, times(1)).forceSyncNowSafely();

        assertThrows(
                BusinessRuleException.class,
                () -> orchestrator.executeAction(new ExecuteAgentActionRequest("drop_all_tables", Map.of()), false)
        );
    }

    @Test
    void shouldIncludeBusinessOnlyPolicyAndOmitTechnicalArchitectureFromSystemPrompt() {
        when(llmClient.complete(any()))
                .thenReturn(new LlmCompletionResponse("Tôi chỉ hỗ trợ thông tin nghiệp vụ đào tạo.", List.of()));

        orchestrator.chat(
                new AgentChatRequest(List.of(new AgentChatMessageDto("USER", "Hệ thống dùng công nghệ gì?")), "students"),
                false
        );

        ArgumentCaptor<LlmCompletionRequest> reqCaptor = ArgumentCaptor.forClass(LlmCompletionRequest.class);
        verify(llmClient, times(1)).complete(reqCaptor.capture());

        String systemPrompt = reqCaptor.getValue().messages().get(0).content();
        assertTrue(systemPrompt.contains("Business-Only Scope & Confidentiality"));
        assertTrue(systemPrompt.contains("ONLY share and discuss academic and business information"));
        assertFalse(systemPrompt.contains("YugabyteDB"));
        assertFalse(systemPrompt.contains("Redis"));
        assertFalse(systemPrompt.contains("WebSocket"));
        assertFalse(systemPrompt.contains("sp_calculate_student_gpa"));
        assertFalse(systemPrompt.contains("Sentinel"));
    }
}
