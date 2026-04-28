import { ApiError } from "@/lib/api/client";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceDetail,
  WorkspaceKnowledge,
  WorkspaceRow,
  WorkspaceSummary,
} from "@/lib/api/workspaces";
import type { HttpClient } from "@/lib/api/client/http-client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import {
  requireAuthorizationHeaders,
  requireNonEmptyString,
  unwrapData,
} from "@/lib/api/services/nest/common";
import { createReadDedupe } from "@/lib/api/services/nest/read-dedupe";
import { useUserStore } from "@/stores/user.store";
const READ_DEDUPE_WINDOW_MS = 1200;
const workspaceDetailReadDedupe = createReadDedupe<WorkspaceDetail>(
  READ_DEDUPE_WINDOW_MS
);
const workspaceKnowledgeReadDedupe = createReadDedupe<WorkspaceKnowledge>(
  READ_DEDUPE_WINDOW_MS
);

const toSlug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

const resolveCurrentUserId = () => {
  const fromStore = useUserStore.getState().userId;
  if (fromStore) return fromStore;
  const token = sessionBoundary.auth.getAccessToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    ) as Record<string, unknown>;
    const userId =
      (payload.sub as string | undefined) ??
      (payload.user_id as string | undefined) ??
      null;
    return userId;
  } catch {
    return null;
  }
};

const normalizeWorkspace = (value: unknown): WorkspaceRow => {
  const row = (value ?? {}) as Record<string, unknown>;
  const id = (row.id as string | undefined) ?? "";
  const name = (row.name as string | undefined) ?? "";
  const ownerId =
    (row.owner_id as string | undefined) ??
    (row.ownerId as string | undefined) ??
    (row.owner_user_id as string | undefined) ??
    (row.ownerUserId as string | undefined) ??
    resolveCurrentUserId() ??
    "";
  if (!id || !name || !ownerId) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidWorkspaceResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return {
    id,
    name,
    owner_id: ownerId,
    created_at:
      (row.created_at as string | undefined) ??
      (row.createdAt as string | undefined),
    description:
      (row.description as string | undefined) ??
      (row.workspaceDescription as string | undefined),
    avatarUrl:
      (row.avatarUrl as string | undefined) ??
      (row.avatar_url as string | undefined) ??
      (row.iconUrl as string | undefined) ??
      (row.icon_url as string | undefined),
    slug: (row.slug as string | undefined) ?? (row.workspaceSlug as string | undefined),
  };
};

const normalizeWorkspaceDetail = (value: unknown): WorkspaceDetail =>
  normalizeWorkspace(value);

const unwrapWorkspaceEntity = (value: unknown): unknown => {
  const unwrapped = unwrapData(value as { data?: unknown });
  const record =
    unwrapped && typeof unwrapped === "object"
      ? (unwrapped as Record<string, unknown>)
      : null;
  if (record?.workspace && typeof record.workspace === "object") {
    return record.workspace;
  }
  return unwrapped;
};

const normalizeWorkspaceListPayload = (value: unknown): WorkspaceSummary[] => {
  if (Array.isArray(value)) {
    return value.map(normalizeWorkspace);
  }
  const record = (value ?? {}) as Record<string, unknown>;
  const data = record.data as unknown;
  const items = record.items as unknown;
  const workspaces = record.workspaces as unknown;
  const list = Array.isArray(data)
    ? data
    : Array.isArray(items)
    ? items
    : Array.isArray(workspaces)
    ? workspaces
    : [];
  return list.map(normalizeWorkspace);
};

const asOptionalString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

const asOptionalNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const normalizeWorkspaceKnowledge = (
  value: unknown,
  fallbackWorkspaceId?: string
): WorkspaceKnowledge => {
  const row = (value ?? {}) as Record<string, unknown>;
  const workspaceId =
    (row.workspaceId as string | undefined) ??
    (row.workspace_id as string | undefined) ??
    fallbackWorkspaceId ??
    "";
  if (!workspaceId) {
    throw new ApiError(500, NEST_API_ERROR_MESSAGES.invalidWorkspaceResponse, {
      code: NEST_API_ERROR_CODES.invalidContract,
      payload: value,
    });
  }
  return {
    workspaceId,
    content: typeof row.content === "string" ? row.content : "",
    version: asOptionalNumber(row.version),
    createdAt:
      asOptionalString(row.createdAt) ??
      asOptionalString(row.created_at),
    updatedAt:
      asOptionalString(row.updatedAt) ??
      asOptionalString(row.updated_at),
    createdBy:
      asOptionalString(row.createdBy) ??
      asOptionalString(row.created_by),
    updatedBy:
      asOptionalString(row.updatedBy) ??
      asOptionalString(row.updated_by),
  };
};

export const createNestWorkspaceService = (http: HttpClient) => ({
  async getUserWorkspaces(): Promise<WorkspaceSummary[]> {
    const payload = await http.get<
      WorkspaceSummary[] | { data?: WorkspaceSummary[]; items?: WorkspaceSummary[]; workspaces?: WorkspaceSummary[] }
    >(
      NEST_ENDPOINTS.workspaces.my
    );
    const data = unwrapData(payload);
    const rows = normalizeWorkspaceListPayload(data);
    return rows.sort((a, b) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      return aTime - bTime;
    });
  },

  async getWorkspace(workspaceId: string): Promise<WorkspaceDetail> {
    const id = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    return workspaceDetailReadDedupe.run(id, async () => {
      const payload = await http.post<WorkspaceDetail | { data?: WorkspaceDetail }>(
        NEST_ENDPOINTS.workspaces.get,
        { workspaceId: id }
      );
      return normalizeWorkspaceDetail(unwrapWorkspaceEntity(payload));
    });
  },

  async updateWorkspace(input: UpdateWorkspaceInput): Promise<WorkspaceDetail> {
    const id = requireNonEmptyString(
      input.id,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );

    const formData = new FormData();
    formData.append("id", id);

    if (typeof input.name === "string") {
      formData.append("name", input.name.trim());
    }
    if (typeof input.slug === "string") {
      formData.append("slug", input.slug.trim());
    }
    if (typeof input.description === "string") {
      formData.append("description", input.description);
    }
    if (input.avatar) {
      formData.append("avatar", input.avatar);
    }

    const payload = await http.post<WorkspaceDetail | { data?: WorkspaceDetail }>(
      NEST_ENDPOINTS.workspaces.update,
      formData
    );
    return normalizeWorkspaceDetail(unwrapWorkspaceEntity(payload));
  },

  async deleteWorkspace(workspaceId: string): Promise<void> {
    const id = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    await http.delete(NEST_ENDPOINTS.workspaces.byId(id));
  },

  async createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRow> {
    const name = requireNonEmptyString(
      input.name,
      NEST_API_ERROR_MESSAGES.workspaceNameRequired
    );
    const ownerUserId = resolveCurrentUserId();
    if (!ownerUserId) {
      throw new ApiError(401, NEST_API_ERROR_MESSAGES.noActiveSession, {
        code: NEST_API_ERROR_CODES.unauthorized,
      });
    }
    const slug = toSlug(name);
    if (!slug) {
      throw new ApiError(400, NEST_API_ERROR_MESSAGES.workspaceSlugGenerationFailed, {
        code: NEST_API_ERROR_CODES.requestInvalid,
      });
    }
    const payload = await http.post<WorkspaceRow | { data?: WorkspaceRow }>(
      NEST_ENDPOINTS.workspaces.create,
      {
        // ownerUserId,
        slug,
        name,
      }
    );
    return normalizeWorkspace(unwrapData(payload));
  },

  async getWorkspaceKnowledge(workspaceId: string): Promise<WorkspaceKnowledge> {
    const id = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    return workspaceKnowledgeReadDedupe.run(id, async () => {
      const payload = await http.post<unknown>(NEST_ENDPOINTS.workspaces.knowledgeGet, {
          workspaceId: id,
        }, {
          headers: requireAuthorizationHeaders(),
        });
      const record = (payload ?? {}) as Record<string, unknown>;
      const data = ("data" in record ? record.data : record) as unknown;
      return normalizeWorkspaceKnowledge(data, id);
    });
  },

  async updateWorkspaceKnowledge(
    workspaceId: string,
    content: string
  ): Promise<WorkspaceKnowledge> {
    const id = requireNonEmptyString(
      workspaceId,
      NEST_API_ERROR_MESSAGES.workspaceIdRequired
    );
    const payload = await http.post<unknown>(NEST_ENDPOINTS.workspaces.knowledgeUpdate, {
        workspaceId: id,
        content: typeof content === "string" ? content : "",
      }, {
        headers: requireAuthorizationHeaders(),
      });

    const record = (payload ?? {}) as Record<string, unknown>;
    const data = ("data" in record ? record.data : record) as unknown;
    const dataRecord = (data ?? {}) as Record<string, unknown>;
    const knowledge =
      "knowledge" in dataRecord ? dataRecord.knowledge : data;
    return normalizeWorkspaceKnowledge(knowledge, id);
  },
});
