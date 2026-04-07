/**
 * POST saved project files to the project-runner build endpoint; returns preview URL.
 */
import { normalizePreviewTargetUrl } from "@/lib/preview-proxy";

const DEFAULT_BUILD_URL =
  "http://13.126.159.245/realtime/project-runner/react-build-preview";

export function getCodeSaveBuildUrl(): string {
  return (
    process.env.NEXT_PUBLIC_CODE_SAVE_BUILD_URL?.trim() || DEFAULT_BUILD_URL
  );
}

export interface CodeSaveBuildFile {
  path: string;
  content: string;
}

export interface CodeSaveBuildRequest {
  project_id: string;
  files: CodeSaveBuildFile[];
  commit_message?: string;
}

export interface CodeSaveBuildResponse {
  url: string;
  error?: string;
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

  const data = (await res.json()) as CodeSaveBuildResponse;
  if (!data?.url || typeof data.url !== "string") {
    throw new Error(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Invalid response: missing url",
    );
  }
  if (!normalizePreviewTargetUrl(data.url)) {
    throw new Error(
      typeof data.error === "string" && data.error.trim()
        ? data.error
        : "Build response was not a valid preview URL",
    );
  }
  return data;
}
