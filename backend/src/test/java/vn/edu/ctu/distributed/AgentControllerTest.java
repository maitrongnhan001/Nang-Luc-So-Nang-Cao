package vn.edu.ctu.distributed;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import vn.edu.ctu.distributed.agent.AgentOrchestratorService;
import vn.edu.ctu.distributed.common.AgentServiceException;
import vn.edu.ctu.distributed.common.GlobalExceptionHandler;
import vn.edu.ctu.distributed.common.TraceIdFilter;
import vn.edu.ctu.distributed.web.controller.AgentController;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentStatusResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExecuteAgentActionResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExportDatasetDto;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AgentController.class)
@Import({GlobalExceptionHandler.class, TraceIdFilter.class})
class AgentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AgentOrchestratorService orchestratorService;

    @Test
    void shouldReturnStatusEnvelopeWithoutCacheMeta() throws Exception {
        when(orchestratorService.getStatus()).thenReturn(
                new AgentStatusResponse(true, "agy-remote", "gemini-4-hydrogen-medium", 1)
        );

        mockMvc.perform(get("/api/agent/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.configured").value(true))
                .andExpect(jsonPath("$.data.provider").value("agy-remote"))
                .andExpect(jsonPath("$.data.model").value("gemini-4-hydrogen-medium"))
                .andExpect(jsonPath("$.meta").doesNotExist())
                .andExpect(jsonPath("$.traceId").isNotEmpty());
    }

    @Test
    void shouldReturnChatAndExecuteEnvelopesAndRejectUnknownFields() throws Exception {
        ExportDatasetDto sampleExport = new ExportDatasetDto(
                "list_departments",
                "Danh sách Khoa",
                "Khoa",
                List.of("ID Khoa", "Mã khoa"),
                List.of(List.of(1, "CNTT"))
        );
        when(orchestratorService.chat(any(), anyBoolean())).thenReturn(
                new AgentChatResponse(
                        "Xin chào!",
                        List.of(),
                        List.of(),
                        List.of(sampleExport),
                        "agy-remote",
                        "gemini-4-hydrogen-medium",
                        120.5,
                        1
                )
        );

        mockMvc.perform(post("/api/agent/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"messages":[{"role":"USER","content":"Chào bạn"}],"activeTab":"students"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.reply").value("Xin chào!"))
                .andExpect(jsonPath("$.data.exportDatasets[0].toolName").value("list_departments"))
                .andExpect(jsonPath("$.data.exportDatasets[0].sheetName").value("Khoa"))
                .andExpect(jsonPath("$.data.exportDatasets[0].rows[0][1]").value("CNTT"))
                .andExpect(jsonPath("$.meta").doesNotExist());

        mockMvc.perform(post("/api/agent/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"messages":[{"role":"USER","content":"hi"}],"unknownField":"bad"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("VALIDATION_FAILED"));

        when(orchestratorService.executeAction(any(), anyBoolean())).thenReturn(
                new ExecuteAgentActionResponse("EXECUTED", "create_student", "OK", List.of("students"), Map.of("studentId", "SV20260016"), 1)
        );

        mockMvc.perform(post("/api/agent/actions/execute")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"actionType":"create_student","arguments":{"fullName":"Test"}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("EXECUTED"))
                .andExpect(jsonPath("$.meta").doesNotExist());
    }

    @Test
    void shouldLocalizeAgentServiceExceptionByAcceptLanguage() throws Exception {
        when(orchestratorService.chat(any(), anyBoolean())).thenThrow(
                new AgentServiceException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "AGENT_UNAVAILABLE",
                        "Không tìm thấy agy CLI cục bộ.",
                        "Local agy CLI was not found."
                )
        );

        mockMvc.perform(post("/api/agent/chat")
                        .header("Accept-Language", "vi")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"messages":[{"role":"USER","content":"hi"}]}
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("AGENT_UNAVAILABLE"))
                .andExpect(jsonPath("$.error.message").value("Không tìm thấy agy CLI cục bộ."));

        mockMvc.perform(post("/api/agent/chat")
                        .header("Accept-Language", "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"messages":[{"role":"USER","content":"hi"}]}
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error.code").value("AGENT_UNAVAILABLE"))
                .andExpect(jsonPath("$.error.message").value("Local agy CLI was not found."));
    }
}
