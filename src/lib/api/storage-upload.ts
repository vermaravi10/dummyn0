import { ApiError } from "./client";
import { STORAGE_ENDPOINTS } from "@/lib/api/endpoint";
import { getValidAccessToken, supabaseAnonKey } from "@/lib/api/supabase-session";

type GeneratedFile = {
  content: string;
};

type UploadInput = {
  projectId: string;
  versionNumber: number;
  files: Record<string, GeneratedFile>;
};

const contentTypeByExtension: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".ts": "application/typescript",
  ".tsx": "application/typescript",
  ".jsx": "application/javascript",
  ".json": "application/json",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

const getContentType = (filePath: string) => {
  if (typeof filePath !== "string") return "text/plain";
  const match = filePath.toLowerCase().match(/\.[a-z0-9]+$/);
  if (!match) return "text/plain";
  return contentTypeByExtension[match[0]] ?? "text/plain";
};
const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch (error) {
    console.error("Failed to parse response JSON in safeJson", error);
    return null;
  }
};

export const uploadGeneratedFilesToStorage = async ({
  projectId,
  versionNumber,
  files,
}: UploadInput) => {
  if (!projectId || !Number.isFinite(versionNumber)) {
    throw new ApiError(400, "Missing projectId or versionNumber");
  }
  const entries = Object.entries(files ?? {});
  if (entries.length === 0) {
    return [] as string[];
  }

  let token: string;
  try {
    token = await getValidAccessToken();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "No active session", err);
  }

  const uploaded: string[] = [];
  for (const [filePath, file] of entries) {
    if (!file || typeof file.content === "undefined") {
      throw new ApiError(400, `Missing content for file ${filePath}`);
    }

    const normalizedFilePath = filePath
      .replace(/^\/+/, "")
      .replace(/\.\//g, "")
      .replace(/\.\.\//g, "");
    const storagePath = `projects/${encodeURIComponent(String(projectId))}/v${encodeURIComponent(String(versionNumber))}/${normalizedFilePath}`;

    const res = await fetch(STORAGE_ENDPOINTS.object("project-code", storagePath), {
      method: "POST",
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": getContentType(filePath),
        "x-upsert": "false",
      },
      body: file.content,
    });

    if (!res.ok) {
      const payload = await safeJson(res);
      const message =
        (payload as any)?.message ||
        (payload as any)?.error ||
        `Failed to upload ${storagePath}`;
      throw new ApiError(res.status, message, { storagePath, payload });
    }
    uploaded.push(storagePath);
  }

  return uploaded;
};
