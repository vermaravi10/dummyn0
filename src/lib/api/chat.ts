import { ApiError } from "./client";
import { REST_ENDPOINTS, SUPABASE_TABLES } from "@/lib/api/endpoint";
import { getValidAccessToken, supabaseAnonKey } from "@/lib/api/supabase-session";
import { handleSupabaseRestError } from "@/lib/api/supabase-errors";

type ProjectChatRow = {
  id: string;
  project_id: string;
};

export type ChatMessageRow = {
  id: string;
  chat_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata?: Record<string, unknown> | null;
  created_at?: string;
};

const safeJson = async (res: Response): Promise<any | null> => {
  return await res.json();
};

const restFetch = async <T>(
  url: string,
  opts: { method: string; body?: unknown; headers?: Record<string, string> },
) => {
  let token: string;
  try {
    token = await getValidAccessToken();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "No active session", err);
  }

  const res = await fetch(url, {
    method: opts.method,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...opts.headers,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  let payload: any | null = null;
  try {
    payload = await safeJson(res);
  } catch (err) {
    // If JSON parsing fails, still route through the standard error handler for non-OK responses
    if (!res.ok) {
      handleSupabaseRestError(res.status, null, url);
    }
    // For successful responses with invalid JSON, surface a structured ApiError
    throw new ApiError(res.status || 500, "Invalid JSON response", err);
  }

  if (!res.ok) {
    handleSupabaseRestError(res.status, payload, url);
  }
  return payload as T;
};

export const chatApi = {
  async createChat(projectId: string): Promise<ProjectChatRow> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    const rows = await restFetch<ProjectChatRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectChats)}?select=*`,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: { project_id: projectId },
      },
    );
    const chat = rows[0];
    if (!chat) {
      throw new ApiError(500, "Failed to create chat");
    }
    return chat;
  },

  async sendMessage(
    chatId: string,
    role: "user" | "assistant" | "system",
    content: string,
    metadata?: Record<string, unknown>,
  ): Promise<ChatMessageRow> {
    if (!chatId || !content) {
      throw new ApiError(400, "Missing chatId or content");
    }
    const body: Record<string, unknown> = {
      chat_id: chatId,
      role,
      content,
    };
    if (metadata) {
      body.metadata = metadata;
    }

    const rows = await restFetch<ChatMessageRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.chatMessages)}?select=*`,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body,
      },
    );
    const message = rows[0];
    if (!message) {
      throw new ApiError(500, "Failed to send message");
    }
    return message;
  },

  async getChatMessages(chatId: string): Promise<ChatMessageRow[]> {
    if (!chatId) {
      throw new ApiError(400, "Missing chatId");
    }
    return restFetch<ChatMessageRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.chatMessages)}?chat_id=eq.${chatId}&order=created_at.asc`,
      { method: "GET" },
    );
  },

  async getChatsByProject(projectId: string): Promise<ProjectChatRow[]> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    return restFetch<ProjectChatRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectChats)}?project_id=eq.${projectId}`,
      { method: "GET" },
    );
  },
};
