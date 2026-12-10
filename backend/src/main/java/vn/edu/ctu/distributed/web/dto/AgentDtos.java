package vn.edu.ctu.distributed.web.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

/**
 * Request and response DTOs for the AI Agent Side Panel endpoints (`/api/agent/**`).
 */
public final class AgentDtos {

    private AgentDtos() {}

    public record AgentStatusResponse(
            boolean configured,
            String provider,
            String model,
            int servedByNode
    ) {}

    public record AgentChatMessageDto(
            @NotBlank(message = "Vai trò tin nhắn không được để trống")
            @Pattern(regexp = "USER|ASSISTANT", message = "Vai trò phải là USER hoặc ASSISTANT")
            String role,
            @NotBlank(message = "Nội dung tin nhắn không được để trống")
            @Size(max = 4000, message = "Tin nhắn không được vượt quá 4000 ký tự")
            String content
    ) {}

    public record AgentChatRequest(
            @NotEmpty(message = "Danh sách tin nhắn không được rỗng")
            @Size(max = 30, message = "Tối đa 30 tin nhắn trong một lượt")
            @Valid
            List<AgentChatMessageDto> messages,
            String activeTab
    ) {}

    public record ToolTraceDto(
            String toolName,
            String mode,
            boolean success,
            String summary
    ) {}

    public record PreviewFieldDto(
            String label,
            String value
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PendingActionDto(
            String actionId,
            String actionType,
            String operation,
            String riskLevel,
            String title,
            String description,
            String warningMessage,
            List<String> affectedTabs,
            List<PreviewFieldDto> previewFields,
            Map<String, Object> arguments
    ) {}

    public record ExportDatasetDto(
            String toolName,
            String title,
            String sheetName,
            List<String> columns,
            List<List<Object>> rows
    ) {}

    public record AgentChatResponse(
            String reply,
            List<ToolTraceDto> toolTraces,
            List<PendingActionDto> pendingActions,
            List<ExportDatasetDto> exportDatasets,
            String provider,
            String model,
            double latencyMs,
            int servedByNode
    ) {
        public AgentChatResponse {
            toolTraces = toolTraces != null ? toolTraces : List.of();
            pendingActions = pendingActions != null ? pendingActions : List.of();
            exportDatasets = exportDatasets != null ? exportDatasets : List.of();
        }

        public AgentChatResponse(
                String reply,
                List<ToolTraceDto> toolTraces,
                List<PendingActionDto> pendingActions,
                String provider,
                String model,
                double latencyMs,
                int servedByNode
        ) {
            this(reply, toolTraces, pendingActions, List.of(), provider, model, latencyMs, servedByNode);
        }
    }

    public record ExecuteAgentActionRequest(
            @NotBlank(message = "Loại hành động không được để trống")
            String actionType,
            @NotNull(message = "Tham số hành động là bắt buộc")
            Map<String, Object> arguments
    ) {}

    public record ExecuteAgentActionResponse(
            String status,
            String actionType,
            String summary,
            List<String> affectedTabs,
            Object resultData,
            int servedByNode
    ) {}
}
