"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Workspace, WorkspaceFormData } from "./types";
import { WorkspaceForm } from "./WorkspaceForm";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DeleteWorkspaceDialog } from "./DeleteWorkspaceDialog";
import { LeaveWorkspaceDialog } from "./LeaveWorkspaceDialog";
import { notify } from "@/lib/notify";
import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";

export type WorkspaceDetailsSaveData = WorkspaceFormData & {
  avatarFile?: File | null;
};

interface WorkspaceDetailsProps {
  workspace: Workspace;
  onSave?: (data: WorkspaceDetailsSaveData) => Promise<boolean> | boolean;
  onLeave?: () => void;
  onDelete?: () => void;
}

export function WorkspaceDetails({
  workspace,
  onSave,
  onLeave,
  onDelete,
}: WorkspaceDetailsProps) {
  const originalData: WorkspaceFormData = useMemo(
    () => ({
      name: workspace.name,
      description: workspace.description || "",
    }),
    [workspace.name, workspace.description]
  );

  const [formData, setFormData] = useState<WorkspaceFormData>(originalData);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [isHoveringIcon, setIsHoveringIcon] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [hasAvatarLoadError, setHasAvatarLoadError] = useState(false);
  const [avatarRenderNonce, setAvatarRenderNonce] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setFormData(originalData);
    setSelectedAvatarFile(null);
    setAvatarPreviewUrl(null);
  }, [originalData]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  useEffect(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setHasAvatarLoadError(false);
    setAvatarRenderNonce(0);
  }, [avatarPreviewUrl, workspace.iconUrl]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  const hasChanges = useMemo(() => {
    return (
      formData.name !== originalData.name ||
      formData.description !== originalData.description ||
      Boolean(selectedAvatarFile)
    );
  }, [formData, originalData, selectedAvatarFile]);

  const handleCancel = () => {
    setFormData(originalData);
    setSelectedAvatarFile(null);
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    setAvatarPreviewUrl(null);
  };

  const handleUpdate = async () => {
    if (!onSave || isSaving) return;
    setIsSaving(true);
    try {
      const didSave = await onSave({
        ...formData,
        avatarFile: selectedAvatarFile,
      });
      if (didSave === false) return;
      setSelectedAvatarFile(null);
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
      setAvatarPreviewUrl(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    onDelete?.();
    setDeleteDialogOpen(false);
  };

  const handleLeave = () => {
    setLeaveDialogOpen(true);
  };

  const handleLeaveConfirm = () => {
    notify?.success("Workspace leaved successfully", {
      variant: "solid",
    });
    onLeave?.();
    setLeaveDialogOpen(false);
  };

  const handleIconClick = () => {
    if (!isSaving) {
      fileInputRef.current?.click();
    }
  };

  const validateFile = (file: File): boolean => {
    const validTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
    ];

    if (!validTypes.includes(file.type)) {
      notify?.error("Please select a valid image file (JPEG, PNG, GIF, or WebP)");
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      notify?.error("Image size should be less than 5MB");
      return false;
    }

    return true;
  };

  const setAvatarFile = (file: File) => {
    if (!validateFile(file)) return;
    setSelectedAvatarFile(file);
    setAvatarPreviewUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return URL.createObjectURL(file);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isSaving) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setIsDraggingOver(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isSaving && e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);

    if (isSaving) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      setAvatarFile(file);
    }
  };

  const baseDisplayedIconUrl = (avatarPreviewUrl || workspace.iconUrl || "").trim();
  const displayedIconUrl = baseDisplayedIconUrl || null;
  const shouldShowImage = Boolean(displayedIconUrl) && !hasAvatarLoadError;

  return (
    <div className="flex flex-col max-h-[80%] min-h-full">
      <div className="space-y-4 flex-1">
        <h1 className="text-lg font-semibold text-[var(--n0-text-primary)]">Workspace</h1>

        <div className="flex justify-start">
          <div
            className={cn(
              "relative w-12 h-12 rounded-lg cursor-pointer",
              isDraggingOver &&
                "ring-2 ring-[#722F37] ring-offset-2 scale-105 transition-all duration-150"
            )}
            onMouseEnter={() => setIsHoveringIcon(true)}
            onMouseLeave={() => {
              setIsHoveringIcon(false);
              setIsDraggingOver(false);
            }}
            onClick={handleIconClick}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !isSaving) {
                e.preventDefault();
                handleIconClick();
              }
            }}
            aria-label="Upload workspace icon"
          >
            <div
              className={cn(
                "w-full h-full rounded-lg flex items-center justify-center text-white font-medium text-xl overflow-hidden",
                isHoveringIcon && "blur-sm opacity-60 transition-all duration-150",
                !isHoveringIcon && "transition-none"
              )}
              style={{
                backgroundColor: shouldShowImage ? "transparent" : workspace.iconColor,
              }}
            >
              {shouldShowImage ? (
                <img
                  key={`${workspace.id}:${avatarRenderNonce}`}
                  src={displayedIconUrl ?? undefined}
                  alt={`${workspace.name} icon`}
                  className="w-full h-full object-cover"
                  onLoad={() => setHasAvatarLoadError(false)}
                  onError={() => {
                    if (avatarPreviewUrl) {
                      setHasAvatarLoadError(true);
                      return;
                    }

                    if (retryTimerRef.current) {
                      clearTimeout(retryTimerRef.current);
                      retryTimerRef.current = null;
                    }

                    setHasAvatarLoadError(true);
                  }}
                />
              ) : (
                workspace.icon
              )}
            </div>

            {(isHoveringIcon || isDraggingOver) && !isSaving && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#722F37] z-10 transition-opacity duration-100">
                <Upload className="w-5 h-5 text-white stroke-[2.5]" />
              </div>
            )}

            {isSaving && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#722F37] z-10">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={isSaving}
            />
          </div>
        </div>

        <WorkspaceForm
          initialData={formData}
          onDataChange={setFormData}
          nameMaxLength={100}
          descriptionMaxLength={300}
        />

        <Separator />
        <div className="space-y-2 flex gap-4 justify-between">
          <div className="flex flex-col gap-2 justify-center items-start">
            <h3 className="text-xs font-semibold text-[var(--n0-text-primary)]">
              Leave Workspace
            </h3>
            <p className="text-xs text-[var(--n0-text-secondary)]">
              Transfer ownership to leave the workspace, as you are the sole
              owner.
            </p>
          </div>
          <div>
            <Button
              variant="outline"
              onClick={handleLeave}
              size={"sm"}
              className="border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)]"
            >
              Leave Workspace
            </Button>
          </div>
        </div>

        {workspace.isOwner && (
          <div className="space-y-2 gap-4 flex justify-between">
            <div className="flex flex-col gap-2 justify-center items-start">
              <h3 className="text-xs font-semibold text-[var(--n0-text-primary)]">
                Delete Workspace
              </h3>
              <p className="text-xs text-[var(--n0-text-secondary)]">
                This will permanently delete the workspace and its content. This
                action is irreversible.
              </p>
            </div>
            <div>
              <Button
                variant="delete"
                size={"sm"}
                onClick={handleDelete}
                className="w-[142px] border-[var(--n0-border-danger)] text-[var(--n0-text-danger)] bg-white hover:bg-[var(--n0-bg-hover)]"
              >
                Delete Workspace
              </Button>
            </div>
          </div>
        )}
      </div>

      <DeleteWorkspaceDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        workspaceName={workspace.name}
        onConfirm={handleDeleteConfirm}
      />

      <LeaveWorkspaceDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        workspaceName={workspace.name}
        onConfirm={handleLeaveConfirm}
        memberCount={1}
      />

      {hasChanges && (
        <>
          <div className="flex fixed border rounded-t-lg bottom-0 items-center justify-center left-0 right-0 bg-[white] md:hidden gap-3 p-4">
            <Button variant="secondary" className="w-full" onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleUpdate}
              className="w-full"
              disabled={isSaving}
            >
              Update
            </Button>
          </div>

          <div className="hidden md:flex gap-3 pt-12 justify-end mb-[20px]">
            <Button
              variant="secondary"
              onClick={handleCancel}
              className="border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)]"
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleUpdate}
              className="bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] text-white"
              disabled={isSaving}
            >
              Update
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
