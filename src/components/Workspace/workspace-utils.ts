import type { WorkspaceDetail, WorkspaceSummary } from "@/lib/api/workspaces";
import type { Workspace } from "./types";

const WORKSPACE_COLORS = ["#D32822", "#2F80ED", "#7D4AEA", "#0E9F6E", "#B45309"];

const getWorkspaceInitial = (name: string) => name.trim().charAt(0).toUpperCase();

export const toWorkspaceUiModel = (
  workspace: WorkspaceSummary,
  index: number,
  userId?: string | null
): Workspace => ({
  id: workspace.id,
  name: workspace.name,
  description: workspace.description || "",
  icon: getWorkspaceInitial(workspace.name),
  iconUrl: workspace.avatarUrl,
  iconColor: WORKSPACE_COLORS[index % WORKSPACE_COLORS.length],
  isOwner: Boolean(userId) && workspace.owner_id === userId,
  createdAt: workspace.created_at,
});

export const mergeWorkspaceDetails = (
  current: Workspace,
  details: WorkspaceDetail,
  userId?: string | null
): Workspace => {
  const nextName = details.name || current.name;
  return {
    ...current,
    id: details.id || current.id,
    name: nextName,
    description:
      typeof details.description === "string"
        ? details.description
        : (current.description ?? ""),
    icon: getWorkspaceInitial(nextName),
    iconUrl: details.avatarUrl ?? undefined,
    isOwner: details.owner_id
      ? typeof userId === "string" && userId.trim().length > 0
        ? details.owner_id === userId
        : current.isOwner
      : current.isOwner,
    createdAt: details.created_at ?? current.createdAt,
  };
};
