/**
 * POST saved project files to the project-runner build endpoint; returns preview URL.
 */
import { normalizePreviewTargetUrl } from "@/lib/preview-proxy";

const DEFAULT_BASE_URL = "https://uiapi-alpha.n0.dev";

export function getBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    DEFAULT_BASE_URL
  );
}

export function getCodeSaveBuildUrl(): string {
  return `${getBaseUrl()}/versioning/project-runner/react-build-preview`;
}

export interface CodeSaveBuildFile {
  path: string;
  content: string;
}

export interface CodeSaveBuildRequest {
  project_id: string;
  workspace_id: string;
  files: CodeSaveBuildFile[];
  commit_message?: string;
}

export interface CodeSaveBuildResponse {
  url: string;
  error?: string;
}

interface CodeSaveBuildApiResponse {
  url?: string;
  error?: string;
  message?: string;
  data?: {
    url?: string;
  };
}

export async function postCodeSaveBuild(
  body: CodeSaveBuildRequest,
): Promise<CodeSaveBuildResponse> {
  const url = getCodeSaveBuildUrl();
  const byPath = new Map<string, string>();
  for (const f of body.files) {
    byPath.set(f.path, f.content);
  }
  const files = Array.from(byPath.entries()).map(([path, content]) => ({
    path,
    content,
  }));

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: body.project_id,
      workspace_id: body.workspace_id,
      files,
      commit_message: body.commit_message ?? "Code Changes",
    }),
  });

  if (!res.ok) {
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }

    const payload = (parsed ?? {}) as {
      error?: string | { error?: string; message?: string };
      message?: string;
    };
    const errorMessage =
      typeof payload.error === "string"
        ? payload.error
        : payload.error?.error || payload.error?.message || payload.message;

    throw new Error(errorMessage || `Build failed (${res.status})`);
  }

  const data = (await res.json()) as CodeSaveBuildApiResponse;
  const previewUrl = data.data?.url ?? data.url;
  if (!previewUrl || typeof previewUrl !== "string") {
    throw new Error(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Invalid response: missing url",
    );
  }
  if (!normalizePreviewTargetUrl(previewUrl)) {
    throw new Error(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Build response was not a valid preview URL",
    );
  }
  return {
    url: previewUrl,
    error: data.error,
  };
}
