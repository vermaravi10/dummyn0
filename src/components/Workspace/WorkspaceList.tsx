"use client";

import { Workspace } from "./types";
import { WorkspaceItem } from "./WorkspaceItem";

interface WorkspaceListProps {
  workspaces: Workspace[];
  selectedWorkspaceId?: string;
  onWorkspaceSelect?: (workspace: Workspace) => void;
  showCheckmark?: boolean;
}

export function WorkspaceList({
  workspaces,
  selectedWorkspaceId,
  onWorkspaceSelect,
  showCheckmark = false,
}: WorkspaceListProps) {
  return (
    <div className="space-y-1">
      {workspaces?.map((workspace: Workspace) => (
        <WorkspaceItem
          key={workspace?.id}
          workspace={workspace}
          isSelected={workspace?.id === selectedWorkspaceId}
          onClick={() => onWorkspaceSelect?.(workspace)}
          showCheckmark={showCheckmark}
        />
      ))}
    </div>
  );
}
