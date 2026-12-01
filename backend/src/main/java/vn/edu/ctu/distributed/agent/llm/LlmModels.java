package vn.edu.ctu.distributed.agent.llm;

import java.util.List;
import java.util.Map;

/**
 * Provider-agnostic data models for conversational LLM turns and tool calls.
 */
public final class LlmModels {

    private LlmModels() {}

    public record LlmToolCall(
            String id,
            String name,
            String argumentsJson
    ) {}

    public record LlmMessage(
            String role,
            String content,
            String toolCallId,
            String toolName,
            List<LlmToolCall> toolCalls
    ) {
        public static LlmMessage system(String content) {
            return new LlmMessage("system", content, null, null, List.of());
        }

        public static LlmMessage user(String content) {
            return new LlmMessage("user", content, null, null, List.of());
        }

        public static LlmMessage assistant(String content, List<LlmToolCall> toolCalls) {
            return new LlmMessage("assistant", content, null, null, toolCalls != null ? toolCalls : List.of());
        }

        public static LlmMessage tool(String toolCallId, String toolName, String content) {
            return new LlmMessage("tool", content, toolCallId, toolName, List.of());
        }
    }

    public record LlmToolDefinition(
            String name,
            String description,
            Map<String, Object> parametersSchema
    ) {}

    public record LlmCompletionRequest(
            List<LlmMessage> messages,
            List<LlmToolDefinition> tools
    ) {}

    public record LlmCompletionResponse(
            String content,
            List<LlmToolCall> toolCalls
    ) {}
}
