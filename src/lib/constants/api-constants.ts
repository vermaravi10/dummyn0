export const PROJECT_STATUSES = {
  generating: "generating",
  ready: "ready",
  error: "error",
  draft: "draft",
} as const;

export const WORKSPACE_MEMBER_ROLES = {
  owner: "owner",
  admin: "admin",
  editor: "editor",
  viewer: "viewer",
} as const;

export const WORKSPACE_MEMBER_STATUSES = {
  active: "active",
  pending: "pending",
  cancelled: "cancelled",
} as const;
