package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.agent.AgentOrchestratorService;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatRequest;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentChatResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.AgentStatusResponse;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExecuteAgentActionRequest;
import vn.edu.ctu.distributed.web.dto.AgentDtos.ExecuteAgentActionResponse;

/**
 * REST endpoints powering the collapsible AI Agent Side Panel (`/api/agent/**`).
 * Responses never include cache `meta`.
 */
@RestController
@RequestMapping("/api/agent")
public class AgentController {

    private final AgentOrchestratorService orchestratorService;

    public AgentController(AgentOrchestratorService orchestratorService) {
        this.orchestratorService = orchestratorService;
    }

    @GetMapping("/status")
    public ApiResponse<AgentStatusResponse> getStatus() {
        return ApiResponse.ok(orchestratorService.getStatus());
    }

    @PostMapping("/chat")
    public ApiResponse<AgentChatResponse> chat(
            @Valid @RequestBody AgentChatRequest request,
            @RequestHeader(value = "Accept-Language", required = false) String acceptLanguage
    ) {
        return ApiResponse.ok(orchestratorService.chat(request, isEnglish(acceptLanguage)));
    }

    @PostMapping("/actions/execute")
    public ApiResponse<ExecuteAgentActionResponse> executeAction(
            @Valid @RequestBody ExecuteAgentActionRequest request,
            @RequestHeader(value = "Accept-Language", required = false) String acceptLanguage
    ) {
        return ApiResponse.ok(orchestratorService.executeAction(request, isEnglish(acceptLanguage)));
    }

    private boolean isEnglish(String acceptLanguage) {
        return acceptLanguage != null && acceptLanguage.trim().toLowerCase().startsWith("en");
    }
}
