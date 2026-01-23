import { supabaseServer } from "@/lib/supabase/server";
import type { PromptHistoryStorage } from "@/lib/api/prompts-history-types";

const STREAM_URL = (process.env.NEXT_PUBLIC_SSE_ENDPOINT ?? "").trim();
const STREAM_PATH = "/stream";
const STOP_PATH = "/playground/stream/stop";
const SUGGESTION_PATH = "/playground/suggestion";
const MULTISELECT_PATH = "/playground/multiselect";
const ALLOW_INSECURE_TLS = process.env.ALLOW_INSECURE_TLS === "true";

if (ALLOW_INSECURE_TLS) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

const SNAPSHOT_EVENT_TYPES = new Set([
  "snapshot.final",
  "workspace.snapshot",
  "workspace.snapshot.final",
]);

export type OrchestrateRequest = {
  projectId: string;
  conversationId?: string;
  prompt: string;
  modelFamily?: string;
  modelName?: string;
};

export type AiEnvelope = {
  event_type?: string;
  payload?: unknown;
  timestamp?: any;
};

type PromptHistoryInsert = {
  projectId: string;
  projectChatId: string | null;
  storageData: PromptHistoryStorage;
};

const requireStreamUrl = () => {
  if (!STREAM_URL) {
    throw new Error("NEXT_PUBLIC_SSE_ENDPOINT is not set");
  }
};

const buildProviderHeaders = () => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  return headers;
};

export const aiProviderPaths = {
  stream: STREAM_PATH,
  stop: STOP_PATH,
  suggestion: SUGGESTION_PATH,
  multiselect: MULTISELECT_PATH,
};

const getProviderBaseUrl = () => {
  requireStreamUrl();
  const trimmed = STREAM_URL.trim();
  if (trimmed.endsWith(STREAM_PATH)) {
    return trimmed.slice(0, -STREAM_PATH.length);
  }
  return trimmed;
};

export async function callAiStream(
  request: OrchestrateRequest
): Promise<Response> {
  requireStreamUrl();
  return fetch(STREAM_URL, {
    method: "POST",
    headers: buildProviderHeaders(),
    body: JSON.stringify({
      prompt: request.prompt,
      model_family: request.modelFamily,
      model_name: request.modelName,
      project_id: request.projectId,
      conversation_id: request.conversationId,
    }),
  });
}

export async function proxyAiAction(
  path: string,
  body: Record<string, unknown>
): Promise<Response> {
  const baseUrl = getProviderBaseUrl();
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: buildProviderHeaders(),
    body: JSON.stringify(body),
  });
}

export function extractStorageData(
  envelope: AiEnvelope
): PromptHistoryStorage | null {
  const eventType = envelope.event_type ?? "";
  const payload = envelope.payload as { storage_data?: PromptHistoryStorage };
  if (payload?.storage_data) {
    return payload.storage_data;
  }
  if (!SNAPSHOT_EVENT_TYPES.has(eventType)) {
    return null;
  }
  return null;
}

export async function persistPromptHistory(
  params: PromptHistoryInsert
): Promise<void> {
  const { error } = await supabaseServer.from("prompts_history").insert({
    project_id: params.projectId,
    project_chat_id: params.projectChatId,
    storage_data: params.storageData,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function getProjectChatId(
  projectId: string
): Promise<string | null> {
  if (!projectId) return null;
  const { data, error } = await supabaseServer
    .from("project_chats")
    .select("id")
    .eq("project_id", projectId)
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data?.id ?? null;
}
