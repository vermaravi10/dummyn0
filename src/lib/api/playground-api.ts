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

/**
 * Submit a suggestion selection
 */
export async function submitSuggestion(
  projectId: string,
  conversationId: string,
  suggestionId: string,
  option: string
): Promise<void> {
  try {
    await fetch(`${STREAM_API_URL}/playground/suggestion`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        project_id: projectId,
        conversation_id: conversationId,
        suggestion_id: suggestionId,
        option,
      }),
    });
  } catch (error) {
    console.error("Failed to submit suggestion:", error);
    throw error;
  }
}

/**
 * Submit multi-select selections
 */
export async function submitMultiselect(
  projectId: string,
  conversationId: string,
  multiselectId: string,
  selectedIds: string[]
): Promise<void> {
  try {
    await fetch(`${STREAM_API_URL}/playground/multiselect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        project_id: projectId,
        conversation_id: conversationId,
        multiselect_id: multiselectId,
        selected_ids: selectedIds,
      }),
    });
  } catch (error) {
    console.error("Failed to submit multiselect:", error);
    throw error;
  }
}

/**
 * Stop the current stream
 */
export async function stopStream(
  projectId: string,
  conversationId: string
): Promise<void> {
  try {
    await fetch(`${STREAM_API_URL}/playground/stream/stop`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        project_id: projectId,
        conversation_id: conversationId,
      }),
    });
  } catch (error) {
    console.error("Failed to stop stream:", error);
    throw error;
  }
}

/**
 * Submit question answers to backend (POST /message)
 * According to LLM contract - sends all question responses
 */
export interface SubmitQuestionAnswersRequest {
  project_id: string;
  chat_id: string;
  responses: Array<{
    q_id: string;
    content: {
      label: string;
      answer?: string; // open_ended
      selectedOption?: string; // mcq
      selectedOptions?: string[]; // multi_select / suggestion
      answers?: Array<{ label: string; answer: string | string[] }>; // form
    };
    skipped: boolean;
  }>;
  prompt?: string; // Optional text input from chat textarea
}

export async function submitQuestionAnswers(
  request: SubmitQuestionAnswersRequest
): Promise<void> {
  try {
    const response = await fetch(`${STREAM_API_URL}/message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Failed to submit question answers: ${response.status} - ${errorText}`
      );
    }
  } catch (error) {
    console.error("Failed to submit question answers:", error);
    throw error;
  }
}
