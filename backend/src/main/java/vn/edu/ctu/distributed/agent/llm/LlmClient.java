package vn.edu.ctu.distributed.agent.llm;

import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionRequest;
import vn.edu.ctu.distributed.agent.llm.LlmModels.LlmCompletionResponse;

/**
 * Provider-agnostic interface for LLM backends (e.g. local agy CLI, OpenAI-compatible, Gemini).
 */
public interface LlmClient {

    String providerName();

    String modelName();

    boolean isConfigured();

    LlmCompletionResponse complete(LlmCompletionRequest request);
}
