import { useCodeStore } from "@/stores/code-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { buildPreviewProxyUrl } from "@/lib/preview-proxy";

type PublishOptions = {
  commitMessage?: string;
  filePaths?: string[];
};

export const publishPreviewFromFilesystem = async (
  options: PublishOptions = {},
): Promise<string | null> => {
  const projectId = usePlaygroundStore.getState().projectId;
  if (!projectId) {
    console.warn("[preview-publish] Missing project id; skipping publish");
    return null;
  }

  const snapshot = useCodeStore.getState().getFilesystemSnapshot();
  const filteredPaths = new Set(options.filePaths ?? []);
  const files = Array.from(snapshot.entries())
    .filter(([path]) =>
      filteredPaths.size > 0 ? filteredPaths.has(path) : true,
    )
    .map(([path, content]) => ({
      path,
      content,
    }));

  if (files.length === 0) {
    console.warn("[preview-publish] No files in filesystem snapshot");
    return null;
  }

  const previewBuildApiUrl =
    process.env.NEXT_PUBLIC_PREVIEW_BUILD_API_URL ||
    "http://13.126.159.245/realtime/project-runner/react-build-preview";

  const response = await fetch(previewBuildApiUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      project_id: projectId,
      files,
      commit_message: options.commitMessage ?? "Visual Changes",
    }),
  });

  const payload = (await response.json()) as {
    ok?: boolean;
    url?: string;
    error?: string;
  };

  if (!response.ok || !payload.url) {
    throw new Error(payload.error || "Failed to publish preview");
  }

  const rawUrl = payload.url;
  const proxiedBaseUrl = buildPreviewProxyUrl(projectId, rawUrl) ?? rawUrl;
  const refreshNonce = Date.now();
  const proxiedUrl = `${proxiedBaseUrl}${
    proxiedBaseUrl.includes("?") ? "&" : "?"
  }_n0_refresh=${refreshNonce}`;

  usePreviewStore.getState().setRawPreviewUrl(rawUrl);
  usePreviewStore.getState().setPreviewUrl(proxiedUrl);
  usePreviewStore.getState().setStatus("ready");
  usePreviewStore.getState().setError(null);
  usePlaygroundStore.getState().setPreviewUrl(proxiedUrl);

  return proxiedUrl;
};
