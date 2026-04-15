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
import axios from "axios";
import { cn } from "@/lib/utils";
import { resolveApiBaseUrlForPath } from "@/lib/api/base-url";

interface WorkspaceDetailsProps {
  workspace: Workspace;
  onSave?: (data: WorkspaceFormData) => void;
  onLeave?: () => void;
  onDelete?: () => void;
  onIconUpdate?: (workspaceId: string, iconUrl: string) => void;
}

export function WorkspaceDetails({
  workspace,
  onSave,
  onLeave,
  onDelete,
  onIconUpdate,
}: WorkspaceDetailsProps) {
  // Store original data for comparison
  const originalData: WorkspaceFormData = useMemo(
    () => ({
      name: workspace.name,
      description: workspace.description || "",
    }),
    [workspace.name, workspace.description]
  );

  const [formData, setFormData] = useState<WorkspaceFormData>(originalData);
  const [DeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [isHoveringIcon, setIsHoveringIcon] = useState(false);
  const [isUploadingIcon, setIsUploadingIcon] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset form data when workspace changes
  useEffect(() => {
    setFormData(originalData);
  }, [originalData]);

  // Check if there are changes
  const hasChanges = useMemo(() => {
    return (
      formData?.name !== originalData?.name ||
      formData?.description !== originalData?.description
    );
  }, [formData, originalData]);

  const handleCancel = () => {
    setFormData(originalData);
  };

  const handleUpdate = () => {
    onSave?.(formData);
    // After successful update, the workspace prop should update from parent
    // For now, we'll just call the callback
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
    if (!isUploadingIcon) {
      fileInputRef?.current?.click();
    }
  };

  // Process uploaded file (used by both file input and drag-drop)
  const processFile = async (file: File) => {
    if (!file) return;

    // Validate file
    const validTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
    ];
    if (!validTypes.includes(file?.type)) {
      notify?.error(
        "Please select a valid image file (JPEG, PNG, GIF, or WebP)"
      );
      return;
    }

    if (file?.size > 5 * 1024 * 1024) {
      notify?.error("Image size should be less than 5MB");
      return;
    }

    setIsUploadingIcon(true);

    try {
      const formData = new FormData();
      formData.append("icon", file);
      formData.append("workspaceId", workspace?.id);

      const apiPath = `/api/workspaces/${workspace?.id}/icon`;
      const apiUrl = `${resolveApiBaseUrlForPath(apiPath)}${apiPath}`;
      const response = await axios.post(apiUrl, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      });

      const iconUrl =
        response?.data?.iconUrl ||
        response?.data?.icon ||
        response?.data?.data?.iconUrl;

      if (iconUrl) {
        onIconUpdate?.(workspace?.id, iconUrl);
        notify?.success("Workspace icon updated successfully");
      } else {
        throw new Error("No icon URL returned from API");
      }
    } catch (error: any) {
      const errorMsg =
        error?.response?.data?.message ||
        (error?.response?.status === 413
          ? "File size is too large"
          : error?.response?.status === 400
          ? "Invalid file format"
          : error?.response?.status === 401 || error?.response?.status === 403
          ? "Permission denied"
          : error?.message || "Failed to upload icon");
      notify?.error(errorMsg);
    } finally {
      setIsUploadingIcon(false);
      if (fileInputRef?.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  // Drag and drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!isUploadingIcon) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    // Only hide if we're leaving the drop zone, not just a child element
    const relatedTarget = e?.relatedTarget as HTMLElement;
    if (!relatedTarget || !e?.currentTarget?.contains(relatedTarget)) {
      setIsDraggingOver(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!isUploadingIcon && e?.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setIsDraggingOver(false);

    if (isUploadingIcon) return;

    const file = e?.dataTransfer?.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  return (
    <div className="flex flex-col max-h-[80%] min-h-full">
      <div className="space-y-4 flex-1">
        {/* Title */}
        <h1 className="text-lg font-semibold text-[var(--n0-text-primary)]">Workspace</h1>

        {/* Workspace Icon with Upload */}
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
              if ((e?.key === "Enter" || e?.key === " ") && !isUploadingIcon) {
                e?.preventDefault();
                handleIconClick();
              }
            }}
            aria-label="Upload workspace icon"
          >
            {/* Icon */}
            <div
              className={cn(
                "w-full h-full rounded-lg flex items-center justify-center text-white font-medium text-xl overflow-hidden",
                isHoveringIcon &&
                  "blur-sm opacity-60 transition-all duration-150",
                !isHoveringIcon && "transition-none"
              )}
              style={{
                backgroundColor: workspace?.iconUrl
                  ? "transparent"
                  : workspace?.iconColor,
              }}
            >
              {workspace?.iconUrl ? (
                <img
                  src={workspace.iconUrl}
                  alt={`${workspace?.name} icon`}
                  className="w-full h-full object-cover"
                />
              ) : (
                workspace?.icon
              )}
            </div>

            {/* Upload Overlay - Shows on hover or drag */}
            {(isHoveringIcon || isDraggingOver) && !isUploadingIcon && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#722F37] z-10 transition-opacity duration-100">
                <Upload className="w-5 h-5 text-white stroke-[2.5]" />
              </div>
            )}

            {/* Loading */}
            {isUploadingIcon && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#722F37] z-10">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden  "
              disabled={isUploadingIcon}
            />
          </div>
        </div>

        {/* Form */}
        <WorkspaceForm
          initialData={formData}
          onDataChange={setFormData}
          nameMaxLength={100}
          descriptionMaxLength={300}
        />

        {/* Leave Workspace Section */}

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
              // disabled={workspace.isOwner}
              className="  border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)]"
            >
              Leave Workspace
            </Button>
          </div>
        </div>

        {/* Delete Workspace Section */}
        {workspace?.isOwner && (
          <div className="space-y-2 gap-4  flex justify-between">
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

      {/* Delete Workspace Dialog */}
      <DeleteWorkspaceDialog
        open={DeleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        workspaceName={workspace?.name}
        onConfirm={handleDeleteConfirm}
      />

      {/* Leave Workspace Dialog */}
      <LeaveWorkspaceDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        workspaceName={workspace?.name}
        onConfirm={handleLeaveConfirm}
        memberCount={1}
      />

      {/* Footer with Cancel and Update buttons - only show when there are changes */}
      {hasChanges && (
        <>
          {/* Mobile buttons - full width split layout */}
          <div className=" flex fixed border rounded-t-lg bottom-0 items-center justify-center left-0 right-0 bg-[white] md:hidden gap-3 p-4">
            <Button
              variant="secondary"
              className="w-full"
              onClick={handleCancel}
            >
              Cancel
            </Button>
            <Button variant="default" onClick={handleUpdate} className="w-full">
              Update
            </Button>
          </div>

          {/* Desktop/Tablet buttons - right aligned */}
          <div className="hidden md:flex gap-3 pt-12 justify-end mb-[20px]">
            <Button
              variant="secondary"
              onClick={handleCancel}
              className="border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)]"
            >
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleUpdate}
              className="bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] text-white"
            >
              Update
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

