import JSZip from "jszip";
import { ApiError } from "./client";
import { STORAGE_ENDPOINTS } from "@/lib/api/endpoint";
import { getValidAccessToken, supabaseAnonKey } from "@/lib/api/supabase-session";

type DownloadParams = {
  projectId: string;
  versionNumber: number;
};

type StorageListItem = {
  name: string;
  metadata?: {
    size?: number;
    mimetype?: string;
  } | null;
};


const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const isFile = (item: StorageListItem) =>
  Boolean(item?.name && item.metadata && (item.metadata.size ?? 0) >= 0);

export async function downloadProjectVersionZip({
  projectId,
  versionNumber
}: DownloadParams): Promise<Blob> {
  if (!projectId || !Number.isFinite(versionNumber)) {
    throw new ApiError(400, "Missing projectId or versionNumber");
  }

  let token: string;
  try {
    token = await getValidAccessToken();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "No active session", err);
  }

  const prefix = `projects/${projectId}/v${versionNumber}`;
  const normalizePrefix = (value: string) => (value.endsWith("/") ? value : `${value}/`);

  const listFolder = async (folderPrefix: string) => {
    const listPrefix = normalizePrefix(folderPrefix);
    const listRes = await fetch(STORAGE_ENDPOINTS.list("project-code"), {
      method: "POST",
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefix: listPrefix, limit: 1000 }),
    });
    const listPayload = (await safeJson(listRes)) as StorageListItem[] | null;
    if (!listRes.ok) {
      const text = listPayload === null ? await listRes.text().catch(() => null) : null;
      throw new ApiError(listRes.status, "Failed to list project files", listPayload ?? text ?? undefined);
    }
    return { items: listPayload ?? [], listPrefix };
  };

  const collectFiles = async (folderPrefix: string, acc: string[]) => {
    const { items, listPrefix } = await listFolder(folderPrefix);
    for (const item of items) {
      if (!item?.name) continue;
      if (isFile(item)) {
        acc.push(`${listPrefix}${item.name}`);
        continue;
      }
      await collectFiles(`${listPrefix}${item.name}`, acc);
    }
  };

  const files: string[] = [];
  await collectFiles(prefix, files);

  if (files.length === 0) {
    throw new ApiError(404, "No files found for this project version");
  }

  const zip = new JSZip();
  const rootPrefix = normalizePrefix(prefix);
  for (const fullPath of files) {
    const relativePath = fullPath.startsWith(rootPrefix)
      ? fullPath.slice(rootPrefix.length)
      : fullPath;
    const fileRes = await fetch(STORAGE_ENDPOINTS.object("project-code", fullPath), {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!fileRes.ok) {
      const payload = await safeJson(fileRes);
      throw new ApiError(fileRes.status, `Failed to download ${relativePath}`, payload);
    }
    const blob = await fileRes.blob();
    zip.file(relativePath, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const fileName = `project-${projectId}-v${versionNumber}.zip`;
   if (typeof document !== "undefined" && typeof URL !== "undefined") {
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
   }

  return zipBlob;
}
