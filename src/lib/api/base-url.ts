const trimTrailingSlash = (value: string) =>
  value.endsWith("/") ? value.slice(0, -1) : value;

const normalize = (value: string | undefined) => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimTrailingSlash(trimmed);
};

export const resolveAuthApiBaseUrl = () =>
  normalize(process.env.NEXT_PUBLIC_AUTH_API_BASE_URL) ||
  normalize(process.env.NEXT_PUBLIC_API_BASE_URL);

export const resolveWorkspaceProjectsApiBaseUrl = () =>
  normalize(process.env.NEXT_PUBLIC_WORKSPACE_API_BASE_URL) ||
  normalize(process.env.NEXT_PUBLIC_API_BASE_URL) ||
  resolveAuthApiBaseUrl();

export const resolveProjectsApiBaseUrl = () =>
  normalize(process.env.NEXT_PUBLIC_PROJECTS_API_BASE_URL) ||
  normalize(process.env.NEXT_PUBLIC_API_BASE_URL) ||
  resolveAuthApiBaseUrl();

export const resolveAiApiBaseUrl = () =>
  normalize(process.env.NEXT_PUBLIC_AI_API_BASE_URL) ||
  resolveProjectsApiBaseUrl().replace(/\/(?:api\/)?projects$/i, "");

/** Versioning/publish APIs live on the root API host, not under /auth or /projects. */
export const resolveVersioningApiBaseUrl = () =>
  normalize(process.env.NEXT_PUBLIC_API_BASE_URL) ||
  normalize(process.env.NEXT_PUBLIC_VERSIONING_API_BASE_URL) ||
  resolveAiApiBaseUrl();

const normalizePathInput = (path: unknown) =>
  typeof path === "string" ? path.trim() : "";

export const resolveApiBaseUrlForPath = (path: string) => {
  const normalizedPath = normalizePathInput(path);
  const isAccessPath = normalizedPath.startsWith("/access");
  const isAiPath =
    normalizedPath.startsWith("/api/ai") || normalizedPath.startsWith("/ai");
  const isWorkspacePath =
    normalizedPath.startsWith("/api/workspaces") ||
    normalizedPath.startsWith("/workspaces");
  const isProjectsPath =
    normalizedPath.startsWith("/api/projects") ||
    normalizedPath.startsWith("/projects");
  const isVersioningPath = normalizedPath.startsWith("/versioning");

  if (isVersioningPath) {
    return resolveVersioningApiBaseUrl();
  }

  if (isAccessPath) {
    return resolveWorkspaceProjectsApiBaseUrl();
  }

  if (isAiPath) {
    return resolveAiApiBaseUrl();
  }

  if (isWorkspacePath) {
    return resolveWorkspaceProjectsApiBaseUrl();
  }

  if (isProjectsPath) {
    return resolveProjectsApiBaseUrl();
  }

  return resolveAuthApiBaseUrl();
};

const trimLeadingSlash = (value: string) =>
  value.startsWith("/") ? value.slice(1) : value;

const splitPathAndQuery = (value: string) => {
  const queryStart = value.indexOf("?");
  if (queryStart === -1) return { pathname: value, query: "" };
  return {
    pathname: value.slice(0, queryStart),
    query: value.slice(queryStart),
  };
};

export const buildApiUrl = (path: string) => {
  const safePath = normalizePathInput(path);
  const baseUrl = resolveApiBaseUrlForPath(safePath);
  if (!baseUrl) {
    console.log("[API URL]", { inputPath: safePath, resolvedUrl: safePath, baseUrl: null });
    return safePath;
  }

  const { pathname, query } = splitPathAndQuery(safePath);
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const trimmedBase = trimTrailingSlash(baseUrl);

  try {
    const parsedBase = new URL(trimmedBase);
    const basePath = trimTrailingSlash(parsedBase.pathname || "");
    if (
      basePath &&
      basePath !== "/" &&
      (normalizedPath === basePath || normalizedPath.startsWith(`${basePath}/`))
    ) {
      const remainder = trimLeadingSlash(normalizedPath.slice(basePath.length));
      const resolvedUrl = !remainder
        ? `${trimmedBase}${query}`
        : `${trimmedBase}/${remainder}${query}`;
      console.log("[API URL]", { inputPath: safePath, resolvedUrl, baseUrl: trimmedBase });
      return resolvedUrl;
    }
  } catch {
    // Base URL parsing failed; fall back to direct concatenation.
  }

  const resolvedUrl = `${trimmedBase}${normalizedPath}${query}`;
  console.log("[API URL]", { inputPath: safePath, resolvedUrl, baseUrl: trimmedBase });
  return resolvedUrl;
};
