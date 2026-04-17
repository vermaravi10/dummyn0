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

export const resolveApiBaseUrlForPath = (path: string) => {
  const normalizedPath = path.trim();
  const isWorkspacePath = normalizedPath.startsWith("/api/workspaces");
  const isProjectsPath =
    normalizedPath.startsWith("/api/projects") ||
    normalizedPath.startsWith("/projects");

  if (isWorkspacePath) {
    return resolveWorkspaceProjectsApiBaseUrl();
  }

  if (isProjectsPath) {
    return resolveProjectsApiBaseUrl();
  }

  return resolveAuthApiBaseUrl();
};
