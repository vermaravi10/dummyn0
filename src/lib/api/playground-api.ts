// API functions for Playground LLM interactions

const ORCHESTRATOR_BASE_URL =
  process.env.NEXT_PUBLIC_ORCHESTRATOR_BASE_URL || "/api/ai";
const STREAM_API_URL = `${ORCHESTRATOR_BASE_URL}/stream`;

export interface SubmitPromptRequest {
  project_id: string;
  conversation_id?: string;
  prompt: string;
  model_family?: string;
  model_name?: string;
}

export interface SubmitPromptResponse {
  conversation_id: string;
  sse_url: string;
}

/**
 * Submit a prompt to the LLM and get SSE connection URL

 * Request Body: {"prompt": "user prompt here", "model_family": "Anthropic", "model_name": "claude-opus-4-5-20251101", "project_id": "..."}
 */
export async function submitPrompt(
  request: SubmitPromptRequest
): Promise<SubmitPromptResponse> {
  try {
    const conversationId =
      request.conversation_id || `conversation_${Date.now()}`;

    return {
      conversation_id: conversationId,
      sse_url: STREAM_API_URL,
    };
  } catch (error) {
    console.error("Failed to submit prompt:", error);
    throw error;
  }
}

