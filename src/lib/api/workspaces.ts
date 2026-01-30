import { ApiError } from "./client";
import { AUTH_ENDPOINTS, REST_ENDPOINTS, SUPABASE_TABLES } from "@/lib/api/endpoint";
import {
  getValidAccessToken,
  supabaseAnonKey,
} from "@/lib/api/supabase-session";
import { handleSupabaseRestError } from "@/lib/api/supabase-errors";

export type CreateWorkspaceInput = {
  name: string;
};

export type WorkspaceRow = {
  id: string;
  name: string;
  owner_id: string;
  created_at?: string;
};

export type WorkspaceSummary = WorkspaceRow;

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

export const workspaceApi = {
  async getUserWorkspaces(): Promise<WorkspaceSummary[]> {
    const userId = await getUserId();
    const rows = await restFetch<
      Array<{
        workspace: WorkspaceSummary | null;
      }>
    >(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.workspaceMembers
      )}?select=workspace:workspaces(id,name,owner_id,created_at)&user_id=eq.${userId}`,
      { method: "GET" }
    );
    const workspaces = Array.isArray(rows)
      ? rows
          .map((row) => row.workspace)
          .filter((workspace): workspace is WorkspaceSummary => Boolean(workspace))
      : [];
    return workspaces.sort((a, b) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      return aTime - bTime;
    });
  },
  async deleteWorkspace(workspaceId: string): Promise<void> {
    const trimmed = workspaceId.trim();
    if (!trimmed) {
      throw new ApiError(400, "Workspace id is required");
    }
    await restFetch(
      `${REST_ENDPOINTS.table(
        SUPABASE_TABLES.workspaces
      )}?id=eq.${trimmed}`,
      { method: "DELETE" }
    );
  },
  async createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRow> {
    const name = input.name.trim();
    if (!name) {
      throw new ApiError(400, "Workspace name is required");
    }

    const userId = await getUserId();

    const workspaceRows = await restFetch<WorkspaceRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaces)}?select=*`,
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: { name, owner_id: userId },
      }
    );

    if (!Array.isArray(workspaceRows) || workspaceRows.length === 0) {
      throw new ApiError(500, "Failed to create workspace", workspaceRows);
    }

    const [workspace] = workspaceRows;

    try {
      await restFetch(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            workspace_id: workspace.id,
            user_id: userId,
            role: "owner",
            status: "active",
          },
        }
      );
    } catch (err) {
      // Best-effort rollback of the workspace if membership creation fails
      try {
        await restFetch(
          `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaces)}?id=eq.${workspace.id}`,
          { method: "DELETE" }
        );
      } catch {
        // Ignore rollback failures; surface the original error
      }
      throw err;
    }

    return workspace;
  },
};
