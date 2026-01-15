import { ApiError } from "./client";
import { ApiResult } from "./types";
import { AUTH_ENDPOINTS, REST_ENDPOINTS, SUPABASE_TABLES } from "./endpoint";
import { getValidAccessToken, supabaseAnonKey } from "./supabase-session";
import { handleSupabaseRestError } from "./supabase-errors";
import { useUserStore } from "@/stores/user.store";

export type PeopleRole = "Owner" | "Admin" | "Editor" | "Viewer";
export type PeopleStatus = "Active" | "Pending" | "Cancelled";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: PeopleRole;
  status: PeopleStatus;
};
const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};
type WorkspaceRow = { workspace_id: string };
type WorkspaceMemberRow = {
  id: string;
  role: PeopleRole;
  status: PeopleStatus;
  user_id: string;
  profile?: { full_name?: string | null; email?: string | null } | null;
};

const getUserId = async () => {
  if (typeof window !== "undefined") {
    const { useUserStore } = await import("@/stores/user.store");
    const stored = useUserStore.getState().userId;
    if (stored) {
      return stored;
    }
  }
  const token = await getValidAccessToken();
  const res = await fetch(AUTH_ENDPOINTS.user, {
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
    },
  });
  const payload = (await safeJson(res)) as { id?: string; email?: string | null } | null;
  if (!res.ok || !payload?.id) {
    throw new ApiError(res.status, "No active session", payload);
  }
  if (typeof window !== "undefined") {
    const { useUserStore } = await import("@/stores/user.store");
    useUserStore.getState().setUser({
      userId: payload.id,
      email: payload.email ?? null,
    });
  }
  return payload.id;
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
const getWorkspaceId = async () => {
  const userId = await getUserId();
  const rows = await restFetch<WorkspaceRow[]>(
    `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers)}?select=workspace_id&user_id=eq.${userId}&limit=1`,
    { method: "GET" }
  );
  return rows[0]?.workspace_id ?? null;}

export const peopleApi = {
  async list() {
    const workspaceId = await getWorkspaceId();
    if (!workspaceId) {
      throw new ApiError(404, "Workspace not found");
    }

    const rows = await restFetch<WorkspaceMemberRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers)}?select=id,role,status,user_id,profile:profile(full_name,email)&workspace_id=eq.${workspaceId}`,
      { method: "GET" }
    );

    const members = rows.map((row) => {
      const name = row.profile?.full_name || row.profile?.email || "Member";
      return {
        id: row.id,
        name,
        email: row.profile?.email || "",
        role: row.role,
        status: row.status,
      } satisfies Member;
    });

    return { data: members } satisfies ApiResult<Member[]>;
  },
  async updateRole(id: string, role: PeopleRole) {
    const rows = await restFetch<WorkspaceMemberRow[]>(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers)}?id=eq.${id}&select=id,role,status,user_id,profile:profile(full_name,email)`,
      { method: "PATCH", body: { role }, headers: { Prefer: "return=representation" } }
    );
    const row = rows[0];
    if (!row) {
      throw new ApiError(404, "Member not found");
    }
    const member: Member = {
      id: row.id,
      name: row.profile?.full_name || row.profile?.email || "Member",
      email: row.profile?.email || "",
      role: row.role,
      status: row.status,
    };
    return { data: member } satisfies ApiResult<Member>;
  },
  async remove(id: string) {
    await restFetch(
      `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaceMembers)}?id=eq.${id}`,
      { method: "DELETE" }
    );
    return { data: null } satisfies ApiResult<null>;
  },
};
