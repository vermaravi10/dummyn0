"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SettingsSidebar } from "./SettingsSidebar";
import { SettingsContent } from "./SettingsContent";
import { SettingsMenuItemId } from "./menu-config";
import { Workspace } from "@/components/Workspace/types";
import { useMemo, useRef, useState } from "react";
import { useEffect } from "react";
import { X } from "lucide-react";
import { DialogTitle } from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { notify } from "@/lib/notify";
import { appErrorMessage } from "@/lib/errors/app-error";
import { useUserStore } from "@/stores/user.store";
import {
  mergeWorkspaceDetails,
  toWorkspaceUiModel,
} from "@/components/Workspace/workspace-utils";
import { useWorkspaceStore } from "@/stores/workspace.store";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSelectedItemId?: SettingsMenuItemId;
  allowProjectKnowledge?: boolean;
  hasProjectContext?: boolean;
  workspaceListMode?: "all" | "selected-only";
}

export function SettingsModal({
  open,
  onOpenChange,
  initialSelectedItemId,
  allowProjectKnowledge = false,
  hasProjectContext = true,
  workspaceListMode = "all"
}: SettingsModalProps) {
 
  const [selectedItemId, setSelectedItemId] = useState<
    SettingsMenuItemId | "workspace" | undefined
  >();
  const [selectedWorkspace, setSelectedWorkspace] = useState<
    Workspace | undefined
  >();
  const userId = useUserStore((state) => state.userId);
  const { workspaces, currentWorkspaceId } = useWorkspaceStore();
  const latestWorkspaceRequestIdRef = useRef(0);
  const hasUserSelectedRef = useRef(false);
  const workspaceList: Workspace[] = useMemo(
    () => workspaces.map((workspace, index) => toWorkspaceUiModel(workspace, index, userId)),
    [workspaces, userId]
  );

  useEffect(() => {
    if (!open) {
      hasUserSelectedRef.current = false;
      return;
    }
    if (hasUserSelectedRef.current) return;

    const defaultWorkspace =
      workspaceList.find((workspace) => workspace.id === currentWorkspaceId) ??
      workspaceList[0];

    let nextSelection: SettingsMenuItemId | "workspace" = defaultWorkspace
      ? "workspace"
      : "workspace-knowledge";
    if (initialSelectedItemId) {
      const nextSelection =
        !allowProjectKnowledge && initialSelectedItemId === "project-knowledge"
          ? "workspace-knowledge"
          : initialSelectedItemId;
      setSelectedItemId(nextSelection);
      setSelectedWorkspace(undefined);
      return;
    }

    // if (defaultWorkspace) {
    //   const workspaceUi = toWorkspaceUiModel(defaultWorkspace, 0, userId);
    //   setSelectedWorkspace(workspaceUi);
    //   setSelectedItemId("workspace");
    //   return;
    // }

    setSelectedItemId(nextSelection);
    setSelectedWorkspace(nextSelection === "workspace" ? defaultWorkspace : undefined);
  }, [
    allowProjectKnowledge,
    currentWorkspaceId,
    initialSelectedItemId,
    open,
    workspaceList,
  ]);

  const handleItemSelect = (itemId: SettingsMenuItemId) => {
    hasUserSelectedRef.current = true;
    setSelectedItemId(itemId);
    setSelectedWorkspace(undefined);
  };

  const handleWorkspaceSelect = (workspace: Workspace | undefined) => {
    hasUserSelectedRef.current = true;
    setSelectedWorkspace(workspace);
    if (workspace) {
      setSelectedItemId("workspace");
    } else {
      setSelectedItemId(undefined);
    }
  };

  const handleWorkspaceSidebarSelect = async (
    workspace: Workspace | undefined,
  ) => {
    hasUserSelectedRef.current = true;
    setSelectedWorkspace(workspace);
    if (workspace) {
      setSelectedItemId("workspace");
      const requestId = ++latestWorkspaceRequestIdRef.current;
      const detailResult = await api.workspaces.getWorkspace(workspace.id);
      if (requestId !== latestWorkspaceRequestIdRef.current) return;
      if (!detailResult.ok) {
        notify.error(
          appErrorMessage(detailResult.error, { scope: "workspace" }),
        );
        return;
      }
      setSelectedWorkspace((previous) => {
        if (!previous || previous.id !== workspace.id) return previous;
        return mergeWorkspaceDetails(previous, detailResult.data, userId);
      });
    } else {
      setSelectedItemId(undefined);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1100] "
        showCloseButton={false}
        className="w-[96vw] max-w-[96vw] md:w-[92vw] md:max-w-6xl z-[1101] h-[80vh] p-0 rounded-lg bg-white border border-[#E7EDF5] shadow-2xl overflow-hidden flex flex-col"
      >
        <DialogTitle className="absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0">
          Settings
        </DialogTitle>
        {/* Close button only, no title */}
        <div className="absolute top-4 right-7 z-30">
          <Button
            type="button"
            variant="tertiary"
            size="icon-md"
            onClick={() => onOpenChange(false)}
            className="text-[var(--n0-text-primary)]"
            aria-label="Close settings"
          >
            <X className="w-5 h-5 text-[var(--n0-text-primary)]" />
          </Button>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          <SettingsSidebar
            selectedItemId={selectedItemId}
            selectedWorkspace={selectedWorkspace}
            onItemSelect={handleItemSelect}
            onWorkspaceSelect={handleWorkspaceSidebarSelect}
            allowProjectKnowledge={allowProjectKnowledge}
            hasProjectContext={hasProjectContext}
            workspaceListMode={workspaceListMode}
          />
          <div className="flex-1 min-h-0 overflow-hidden">
            <SettingsContent
              selectedItemId={selectedItemId}
              selectedWorkspace={selectedWorkspace}
              onWorkspaceSelect={handleWorkspaceSelect}
              onLeave={() => onOpenChange(false)}
              allowProjectKnowledge={allowProjectKnowledge}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
