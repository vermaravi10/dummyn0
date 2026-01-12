import { ApiError } from "./client";
import { ApiResult } from "./types";
import { REST_ENDPOINTS, SUPABASE_TABLES } from "./endpoint";
import { getValidAccessToken, supabaseAnonKey } from "./supabase-session";
import { handleSupabaseRestError } from "./supabase-errors";

export type PeopleRole = "Owner" | "Admin" | "Editor" | "Viewer";
export type PeopleStatus = "Active" | "Pending" | "Cancelled";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: PeopleRole;
  status: PeopleStatus;
};

type WorkspaceRow = { id: string };
type WorkspaceMemberRow = {
  id: string;
  role: PeopleRole;
  status: PeopleStatus;
  user_id: string;
  profile?: { full_name?: string | null; email?: string | null } | null;
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const restFetch = async <T>(
  url: string,
  opts: { method: string; body?: unknown; headers?: Record<string, string> }
) => {
  const token = await getValidAccessToken();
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

const getWorkspaceId = async () => {
  const userId =
    typeof window !== "undefined" ? localStorage.getItem("n0_user_id") : null;
  if (!userId) {
    throw new ApiError(401, "No active session");
  }
  const rows = await restFetch<WorkspaceRow[]>(
    `${REST_ENDPOINTS.table(SUPABASE_TABLES.workspaces)}?select=id&owner_id=eq.${userId}&limit=1`,
    { method: "GET" }
  );
  return rows[0]?.id ?? null;
};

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
