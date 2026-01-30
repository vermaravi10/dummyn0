import { ApiError } from "./client";
import { PROJECT_STATUSES } from "@/lib/constants/api-constants";
import {
  AUTH_ENDPOINTS,
  REST_ENDPOINTS,
  STORAGE_ENDPOINTS,
  SUPABASE_TABLES,
} from "@/lib/api/endpoint";
import {
  getValidAccessToken,
  supabaseAnonKey,
} from "@/lib/api/supabase-session";
import { useUserStore } from "@/stores/user.store";
import { useWorkspaceStore } from "@/stores/workspace.store";
import {
  handleSupabaseRestError,
  handleSupabaseStorageError,
  withPartialFailure,
} from "@/lib/api/supabase-errors";

type ProjectRow = {
  id: string;
  name: string;
  status: string;
  current_version_id?: string | null;
};

type ProjectVersionRow = {
  id: string;
  version_number: number;
  entry_point: string | null;
};

type SupabaseUser = {
  id: string;
  email?: string | null;
};

export type CreateProjectInput = {
  workspaceId: string;
  prompt: string;
  createdBy?: string;
};

export type CreateProjectVersionInput = {
  projectId: string;
  prompt: string;
  versionNumber: number;
  entryPoint?: string | null;
  readmeContents?: string;
};

export type CreateProjectResult = {
  id: string;
  chatId: string;
  prompt: string;
  name: string;
  status: string;
  currentVersion: {
    versionNumber: number;
    entryPoint: string | null;
  };
};

export type CreateProjectVersionResult = {
  versionId: string;
  versionNumber: number;
  entryPoint: string | null;
  storagePath: string;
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

const storageUpload = async (
  bucket: string,
  path: string,
  contents: string
) => {
  const token = await getAccessToken();
  const res = await fetch(STORAGE_ENDPOINTS.object(bucket, path), {
    method: "POST",
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/markdown",
      "x-upsert": "false",
    },
    body: contents,
  });

  if (!res.ok) {
    const payload = await safeJson(res);
    handleSupabaseStorageError(res.status, payload, `${bucket}/${path}`);
  }
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const getUserId = async () => {
  if (typeof window !== "undefined") {
    const stored = useUserStore.getState().userId;
    if (stored) return stored;
  }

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
  if (typeof window !== "undefined") {
    useUserStore.getState().setUser({
      userId: payload.id,
      email: payload.email ?? null,
    });
  }
  return payload.id;
};

const getWorkspaceIdForOwner = async (userId: string) => {
  const rows = await restFetch<{ id: string }[] | null>(
    `${REST_ENDPOINTS.table(
      SUPABASE_TABLES.workspaces
    )}?select=id&owner_id=eq.${userId}&limit=1`,
    { method: "GET" }
  );
  if (!Array.isArray(rows) || rows?.length === 0) {
    return null;
  }
  return rows[0].id ?? null;
};

const fetchProjectChatId = async (projectId: string) => {
  const rows = await restFetch<{ id: string }[] | null>(
    `${REST_ENDPOINTS.table(
      SUPABASE_TABLES.projectChats
    )}?select=id&project_id=eq.${projectId}&limit=1`,
    { method: "GET" }
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  return rows[0].id ?? null;
};

export const projectApi = {
  async getProjectChatId(projectId: string): Promise<string | null> {
    if (!projectId) {
      throw new ApiError(400, "Missing projectId");
    }
    return fetchProjectChatId(projectId);
  },
  async createProjectFromPrompt(prompt: string): Promise<CreateProjectResult> {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new ApiError(400, "Prompt is required");
    }
    const userId = await getUserId();
    const storedWorkspaceId =
      typeof window !== "undefined"
        ? useWorkspaceStore.getState().currentWorkspaceId
        : null;
    const workspaceId =
      storedWorkspaceId ?? (await getWorkspaceIdForOwner(userId));
    if (!workspaceId) {
      throw new ApiError(404, "Workspace not found");
    }
    const res = projectApi.createProject({ workspaceId, prompt: trimmed });
    console.log(res, 'project response');
    return res;
  },

  async createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
    const { workspaceId, prompt, createdBy } = input;
    if (!workspaceId || !prompt) {
      throw new ApiError(400, "Missing required fields", {
        workspaceId,
        prompt,
      });
    }
    const creatorId = createdBy ?? (await getUserId());

    const completed: string[] = [];
    const runStep = async <T>(
      stage: string,
      fn: () => Promise<T>
    ): Promise<T> => {
      try {
        const result = await fn();
        completed.push(stage);
        return result;
      } catch (err) {
        withPartialFailure(
          err,
          stage,
          completed,
          "Partial failure while creating project"
        );
        throw err;
      }
    };

    const projectRows = await runStep("create_project", () =>
      restFetch<ProjectRow[]>(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            workspace_id: workspaceId,
            name: "Default",
            status: PROJECT_STATUSES.generating,
            created_by: creatorId,
          },
        }
      )
    );

    if (!Array.isArray(projectRows) || projectRows.length === 0) {
      throw new ApiError(500, "Failed to create project", projectRows);
    }

    const [project] = projectRows;

    const chatRows = await runStep("create_chat", () =>
      restFetch<{ id: string }[]>(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectChats)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            project_id: project.id,
          },
        }
      )
    );

    if (!Array.isArray(chatRows) || chatRows.length === 0) {
      throw new ApiError(500, "Failed to create project chat", chatRows);
    }

    const [chat] = chatRows;

    await runStep("insert_initial_prompt", () =>
      restFetch(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.chatMessages)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            chat_id: chat.id,
            role: "user",
            content: prompt,
            metadata: { is_initial_prompt: true },
          },
        }
      )
    );

    const versionNumber = 1;
    const basePath = `projects/${project.id}/v${versionNumber}`;
    await runStep("upload_snapshot", () =>
      storageUpload(
        "project-code",
        `${basePath}/README.md`,
        "# Placeholder Project\n"
      )
    );

    const versionRows = await runStep("insert_version", () =>
      restFetch<ProjectVersionRow[]>(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectVersions)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            project_id: project.id,
            version_number: versionNumber,
            git_commit_sha: "test_commit",
            storage_path: basePath,
            entry_point: "src/index.tsx",
          },
        }
      )
    );
    if (!Array.isArray(versionRows) || versionRows.length === 0) {
      throw new ApiError(500, "Failed to create project version", versionRows);
    }
    const [version] = versionRows;

    await runStep("update_project", () =>
      restFetch(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?id=eq.${project.id}`,
        {
          method: "PATCH",
          body: {
            current_version_id: version.id,
            status: PROJECT_STATUSES.ready,
          },
        }
      )
    );

    return {
      id: project.id,
      chatId: chat.id,
      prompt,
      name: project.name,
      status: PROJECT_STATUSES.ready,
      currentVersion: {
        versionNumber,
        entryPoint: version.entry_point,
      },
    };
  },

  async createProjectVersion(
    input: CreateProjectVersionInput
  ): Promise<CreateProjectVersionResult> {
    const { projectId, prompt, versionNumber, entryPoint, readmeContents } =
      input;
    if (!projectId || !prompt || !Number.isFinite(versionNumber)) {
      throw new ApiError(400, "Missing required fields", {
        projectId,
        prompt,
        versionNumber,
      });
    }

    const completed: string[] = [];
    const runStep = async <T>(
      stage: string,
      fn: () => Promise<T>
    ): Promise<T> => {
      try {
        const result = await fn();
        completed.push(stage);
        return result;
      } catch (err) {
        withPartialFailure(
          err,
          stage,
          completed,
          "Partial failure while creating project version"
        );
        throw err;
      }
    };

    const chatId = await runStep("load_chat", async () => {
      const existingChatId = await fetchProjectChatId(projectId);
      if (!existingChatId) {
        throw new ApiError(404, "Project chat not found");
      }
      return existingChatId;
    });

    await runStep("insert_prompt_message", () =>
      restFetch(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.chatMessages)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            chat_id: chatId,
            role: "user",
            content: prompt,
            metadata: { version: versionNumber },
          },
        }
      )
    );

    const basePath = `projects/${projectId}/v${versionNumber}`;
    await runStep("upload_snapshot", () =>
      storageUpload(
        "project-code",
        `${basePath}/README.md`,
        readmeContents ?? "# Placeholder Project\n"
      )
    );

    const versionRows = await runStep("insert_version", () =>
      restFetch<ProjectVersionRow[]>(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectVersions)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            project_id: projectId,
            version_number: versionNumber,
            git_commit_sha: null,
            storage_path: basePath,
            entry_point: entryPoint ?? "src/index.tsx",
          },
        }
      )
    );
    if (!Array.isArray(versionRows) || versionRows.length === 0) {
      throw new ApiError(500, "Failed to create project version", versionRows);
    }
    const [version] = versionRows;

    await runStep("update_project", () =>
      restFetch(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?id=eq.${projectId}`,
        {
          method: "PATCH",
          body: {
            current_version_id: version.id,
            status: PROJECT_STATUSES.ready,
          },
        }
      )
    );

    return {
      versionId: version.id,
      versionNumber: version.version_number,
      entryPoint: version.entry_point,
      storagePath: basePath,
    };
  },
};
