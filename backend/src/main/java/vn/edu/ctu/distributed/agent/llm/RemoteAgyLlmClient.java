package vn.edu.ctu.distributed.agent.llm;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionRequest;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionResponse;
import vn.edu.ctu.distributed.common.AgentServiceException;
import vn.edu.ctu.distributed.config.AgentProperties;

import java.io.IOException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * {@link LlmClient} implementation calling the internal standalone Python Agent API
 * (`project/agent-api/app.py`) over HTTP without requiring external API keys.
 */
@Component
public class RemoteAgyLlmClient implements LlmClient {

    private static final Logger log = LoggerFactory.getLogger(RemoteAgyLlmClient.class);
    private static final Duration STATUS_TIMEOUT = Duration.ofSeconds(3);
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);

    private final AgentProperties properties;
    private final ObjectMapper lenientMapper;
    private final HttpClient httpClient;
    private volatile String discoveredModel;

    public RemoteAgyLlmClient(AgentProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.lenientMapper = objectMapper.copy()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(CONNECT_TIMEOUT)
                .build();
    }

    @Override
    public String providerName() {
        String configured = properties.getProvider();
        return (configured != null && !configured.isBlank()) ? configured.trim() : "agy-remote";
    }

    @Override
    public String modelName() {
        if (discoveredModel != null && !discoveredModel.isBlank()) {
            return discoveredModel;
        }
        String configured = properties.getRemote().getModel();
        return configured != null ? configured : "";
    }

    @Override
    public boolean isConfigured() {
        String baseUrl = normalizedBaseUrl();
        if (baseUrl == null) {
            return false;
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/api/agy/status"))
                    .timeout(STATUS_TIMEOUT)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return false;
            }
            JsonNode node = lenientMapper.readTree(resp.body());
            boolean configured = node != null && node.path("configured").asBoolean(false);
            String remoteModel = node != null ? node.path("model").asText("").trim() : "";
            if (!remoteModel.isBlank()) {
                this.discoveredModel = remoteModel;
            }
            return configured;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return false;
        } catch (Exception ex) {
            log.debug("Remote agent API status check failed for {}: {}", baseUrl, ex.getMessage());
            return false;
        }
    }

    @Override
    public LlmCompletionResponse complete(LlmCompletionRequest request) {
        String baseUrl = normalizedBaseUrl();
        if (baseUrl == null) {
            throw new AgentServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AGENT_UNAVAILABLE",
                    "Chưa cấu hình địa chỉ máy chủ Python Agent API (AGY_REMOTE_URL).",
                    "Remote Python Agent API URL (AGY_REMOTE_URL) is not configured."
            );
        }

        int timeoutSec = properties.getRemote().getTimeoutSeconds();
        Duration reqTimeout = Duration.ofSeconds(timeoutSec > 0 ? timeoutSec : 95L);

        try {
            String bodyJson = lenientMapper.writeValueAsString(request);
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/api/agy/complete"))
                    .timeout(reqTimeout)
                    .header("Content-Type", "application/json; charset=utf-8")
                    .POST(HttpRequest.BodyPublishers.ofString(bodyJson, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            int code = resp.statusCode();
            if (code >= 200 && code < 300) {
                LlmCompletionResponse parsed = lenientMapper.readValue(resp.body(), LlmCompletionResponse.class);
                if (parsed == null) {
                    throw new AgentServiceException(
                            HttpStatus.BAD_GATEWAY,
                            "AGENT_UPSTREAM_ERROR",
                            "Máy chủ Agent API nội bộ trả về phản hồi rỗng.",
                            "Internal Agent API returned an empty response."
                    );
                }
                return parsed;
            }

            throw mapHttpFailure(code, resp.body());
        } catch (AgentServiceException ex) {
            throw ex;
        } catch (HttpTimeoutException ex) {
            log.warn("Remote Agent API timed out after {}s: {}", reqTimeout.toSeconds(), ex.getMessage());
            throw new AgentServiceException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "AGENT_TIMEOUT",
                    "Máy chủ Agent API xử lý quá thời gian cho phép. Vui lòng thử lại với yêu cầu ngắn hơn.",
                    "Internal Agent API timed out before returning a response."
            );
        } catch (ConnectException ex) {
            log.warn("Cannot reach Remote Agent API at {}: {}", baseUrl, ex.getMessage());
            throw new AgentServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AGENT_UNAVAILABLE",
                    "Không thể kết nối đến máy chủ Agent API nội bộ.",
                    "Could not connect to internal Python Agent API."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AgentServiceException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "AGENT_TIMEOUT",
                    "Yêu cầu đến máy chủ Agent API bị gián đoạn.",
                    "Invocation to internal Python Agent API was interrupted."
            );
        } catch (IOException ex) {
            log.warn("Remote Agent API I/O failure ({}): {}", baseUrl, ex.getMessage());
            throw new AgentServiceException(
                    HttpStatus.BAD_GATEWAY,
                    "AGENT_UPSTREAM_ERROR",
                    "Lỗi giao tiếp với máy chủ Agent API nội bộ.",
                    "Failed to communicate with internal Python Agent API."
            );
        }
    }

    private AgentServiceException mapHttpFailure(int httpStatus, String rawBody) {
        String errorCode = null;
        String msgVi = null;
        String msgEn = null;

        if (rawBody != null && !rawBody.isBlank()) {
            try {
                JsonNode errNode = lenientMapper.readTree(rawBody);
                errorCode = errNode.path("errorCode").asText("");
                msgVi = errNode.path("messageVi").asText("");
                msgEn = errNode.path("messageEn").asText("");
            } catch (Exception ignored) {
            }
        }

        if (httpStatus == 429) {
            return new AgentServiceException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    hasText(errorCode) ? errorCode : "AGENT_RATE_LIMITED",
                    hasText(msgVi) ? msgVi : "Mô hình AI đang đạt giới hạn tần suất (rate limit). Vui lòng thử lại sau.",
                    hasText(msgEn) ? msgEn : "AI provider rate limit exceeded. Please try again shortly."
            );
        }
        if (httpStatus == 503) {
            return new AgentServiceException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    hasText(errorCode) ? errorCode : "AGENT_UNAVAILABLE",
                    hasText(msgVi) ? msgVi : "Dịch vụ agy CLI trên máy chủ agent nội bộ chưa sẵn sàng.",
                    hasText(msgEn) ? msgEn : "agy CLI on internal Agent API host is unavailable."
            );
        }
        if (httpStatus == 504) {
            return new AgentServiceException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    hasText(errorCode) ? errorCode : "AGENT_TIMEOUT",
                    hasText(msgVi) ? msgVi : "agy CLI trên máy chủ agent nội bộ xử lý quá thời gian.",
                    hasText(msgEn) ? msgEn : "agy CLI on internal Agent API host timed out."
            );
        }
        return new AgentServiceException(
                HttpStatus.BAD_GATEWAY,
                hasText(errorCode) ? errorCode : "AGENT_UPSTREAM_ERROR",
                hasText(msgVi) ? msgVi : "Lỗi giao tiếp với máy chủ Agent API nội bộ (HTTP " + httpStatus + ").",
                hasText(msgEn) ? msgEn : "Internal Agent API returned HTTP " + httpStatus + "."
        );
    }

    private String normalizedBaseUrl() {
        String raw = properties.getRemote().getBaseUrl();
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed.isBlank() ? null : trimmed;
    }

    private boolean hasText(String s) {
        return s != null && !s.isBlank();
    }
}
