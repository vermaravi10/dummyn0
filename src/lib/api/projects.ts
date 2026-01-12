import { ApiError } from "./client";
import { PROJECT_STATUSES } from "@/lib/constants/api-constants";
import { REST_ENDPOINTS, STORAGE_ENDPOINTS, SUPABASE_TABLES } from "@/lib/api/endpoint";
import { getValidAccessToken, supabaseAnonKey } from "@/lib/api/supabase-session";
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

export type CreateProjectInput = {
  workspaceId: string;
  prompt: string;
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

const storageUpload = async (bucket: string, path: string, contents: string) => {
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

export const projectApi = {
  async createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
    const { workspaceId, prompt } = input;
    if (!workspaceId || !prompt) {
      throw new ApiError(400, "Missing required fields", { workspaceId, prompt });
    }

    const completed: string[] = [];
    const runStep = async <T>(stage: string, fn: () => Promise<T>): Promise<T> => {
      try {
        const result = await fn();
        completed.push(stage);
        return result;
      } catch (err) {
        withPartialFailure(err, stage, completed, "Partial failure while creating project");
        throw err;
      }
    };

    const [project] = await runStep("create_project", () =>
      restFetch<ProjectRow[]>(`${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?select=*`, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          workspace_id: workspaceId,
          name: "Untitled Project",
          status: PROJECT_STATUSES.generating,
        },
      })
    );

    await runStep("insert_prompt", () =>
      restFetch(REST_ENDPOINTS.table(SUPABASE_TABLES.projectPrompts), {
        method: "POST",
        body: {
          project_id: project.id,
          prompt,
          model_used: "stub",
        },
      })
    );

    const versionNumber = 1;
    const basePath = `projects/${project.id}/v${versionNumber}`;
    await runStep("upload_snapshot", () =>
      storageUpload("project-code", `${basePath}/README.md`, "# Placeholder Project\n")
    );

    const [version] = await runStep("insert_version", () =>
      restFetch<ProjectVersionRow[]>(
        `${REST_ENDPOINTS.table(SUPABASE_TABLES.projectVersions)}?select=*`,
        {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: {
            project_id: project.id,
            version_number: versionNumber,
            git_commit_sha: null,
            storage_path: basePath,
            entry_point: "src/index.tsx",
          },
        }
      )
    );

    await runStep("update_project", () =>
      restFetch(`${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?id=eq.${project.id}`, {
        method: "PATCH",
        body: {
          current_version_id: version.id,
          status: PROJECT_STATUSES.ready,
        },
      })
    );

    return {
      id: project.id,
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
    const { projectId, prompt, versionNumber, entryPoint, readmeContents } = input;
    if (!projectId || !prompt || !Number.isFinite(versionNumber)) {
      throw new ApiError(400, "Missing required fields", { projectId, prompt, versionNumber });
    }

    const completed: string[] = [];
    const runStep = async <T>(stage: string, fn: () => Promise<T>): Promise<T> => {
      try {
        const result = await fn();
        completed.push(stage);
        return result;
      } catch (err) {
        withPartialFailure(err, stage, completed, "Partial failure while creating project version");
        throw err;
      }
    };

    await runStep("insert_prompt", () =>
      restFetch(REST_ENDPOINTS.table(SUPABASE_TABLES.projectPrompts), {
        method: "POST",
        body: {
          project_id: projectId,
          prompt,
          model_used: "stub",
        },
      })
    );

    const basePath = `projects/${projectId}/v${versionNumber}`;
    await runStep("upload_snapshot", () =>
      storageUpload(
        "project-code",
        `${basePath}/README.md`,
        readmeContents ?? "# Placeholder Project\n"
      )
    );

    const [version] = await runStep("insert_version", () =>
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

    await runStep("update_project", () =>
      restFetch(`${REST_ENDPOINTS.table(SUPABASE_TABLES.projects)}?id=eq.${projectId}`, {
        method: "PATCH",
        body: {
          current_version_id: version.id,
          status: PROJECT_STATUSES.ready,
        },
      })
    );

    return {
      versionId: version.id,
      versionNumber: version.version_number,
      entryPoint: version.entry_point,
      storagePath: basePath,
    };
  },
};
