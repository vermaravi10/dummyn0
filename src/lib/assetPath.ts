export function assetPath(path: string) {
  const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/n0/ui";
  const basePath = rawBasePath.trim().replace(/\/+$/, "");

  if (!path.startsWith("/")) {
    return `${basePath}/${path}`;
  }

  return `${basePath}${path}`;
}
