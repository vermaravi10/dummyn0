import { ApiError } from "./client";
import { AUTH_ENDPOINTS, REST_ENDPOINTS, SUPABASE_TABLES } from "@/lib/api/endpoint";
import { getValidAccessToken, supabaseAnonKey } from "@/lib/api/supabase-session";
import { handleSupabaseRestError } from "@/lib/api/supabase-errors";

export type ProjectSummary = {
  id: string;
  name: string | null;
  created_at: string;
};

export type PromptHistoryEntry = {
  id: string;
  project_id: string;
  project_chat_id: string;
  prompt_id: string | null;
  storage_data: unknown;
  created_at: string;
  updated_at: string;
};

type SupabaseUser = {
  id: string;
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const getAccessToken = async () => {
  try {
    return await getValidAccessToken();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "Failed to load session", err);
  }
};

const restFetch = async <T>(
  url: string,
  opts: { method: string; body?: unknown; headers?: Record<string, string> }
) => {
  const token = await getAccessToken();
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

  const payload = await safeJson(res);
  if (!res.ok) {
    handleSupabaseRestError(res.status, payload, url);
  }
  return payload as T;
};

const getUserId = async () => {
  const token = await getAccessToken();
  const res = await fetch(AUTH_ENDPOINTS.user, {
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  const payload = (await safeJson(res)) as SupabaseUser | null;
  if (!res.ok || !payload?.id) {
    throw new ApiError(res.status, "No active session", payload);
  }
  return payload.id;
};

export const projectHistoryApi = {
  async getUserProjects(workspaceId?: string | null): Promise<ProjectSummary[]> {
    const userId = await getUserId();
    const workspaceFilter = workspaceId
      ? `&workspace_id=eq.${workspaceId}`
      : "";
    return restFetch<ProjectSummary[]>(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.projects
      )}?select=id,name,created_at&created_by=eq.${userId}${workspaceFilter}&order=created_at.desc`,
      { method: "GET" }
    );
  },

  async getProjectPromptHistory(projectId: string): Promise<PromptHistoryEntry[]> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    return restFetch<PromptHistoryEntry[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.promptsHistory)}?select=id,project_id,project_chat_id,prompt_id,storage_data,created_at,updated_at&project_id=eq.${projectId}&order=created_at.desc`,
      { method: "GET" }
    );
  },
};
