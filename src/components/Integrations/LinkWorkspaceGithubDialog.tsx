"use client";

import { useMemo } from "react";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { X } from "lucide-react";
import { Button } from "../ui/button";

interface LinkWorkspaceGithubDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddOrganizations?: () => void;
  zIndexClassName?: string;
}

export function LinkWorkspaceGithubDialog({
  open,
  onOpenChange,
  onAddOrganizations,
  zIndexClassName = "z-[1410]",
}: LinkWorkspaceGithubDialogProps) {
  const { workspaces, currentWorkspaceId } = useWorkspaceStore();

  const workspaceName = useMemo(() => {
    const current = workspaces.find((w) => w.id === currentWorkspaceId);
    return current?.name || workspaces[0]?.name || "John's Workspace";
  }, [currentWorkspaceId, workspaces]);

  const initials = useMemo(() => workspaceName.trim().charAt(0).toUpperCase(), [
    workspaceName,
  ]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} bg-black/55 flex items-center justify-center p-4`}
    >
      <div className="w-full max-w-[390px] rounded-3xl border border-[var(--n0-border-primary)] bg-white shadow-2xl">
        <div className="flex items-start justify-between px-4 pt-4">
          <div>
            <p className="text-[16px] leading-[1.2] font-semibold text-[var(--n0-text-primary)]">
              Link your workspace to Github
            </p>
            <p className="mt-1.5 text-[12px] leading-[1.3] text-[var(--n0-text-secondary)]">
              Anyone in your N0 workspace can add projects to Github
              Organizations
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close link workspace dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-4">
          <div className="rounded-xl bg-[var(--n0-bg-tint)] px-3 py-3">
            <p className="text-xs font-medium text-[var(--n0-text-primary)]">Workspace</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25384C] text-xs font-semibold text-white">
                {initials}
              </span>
              <span className="text-md leading-none font-semibold text-[var(--n0-text-primary)]">
                {workspaceName}
              </span>
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              size="sm"
              className="h-8 rounded-full px-3.5 text-xs"
              onClick={onAddOrganizations}
            >
              Add Organisations
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

