"use client";

import { useState, useMemo, useEffect } from "react";
import { Workspace, WorkspaceFormData } from "./types";
import { WorkspaceForm } from "./WorkspaceForm";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DeleteWorkspaceDialog } from "./DeleteWorkspaceDialog";
import { LeaveWorkspaceDialog } from "./LeaveWorkspaceDialog";
import { notify } from "@/lib/notify";

interface WorkspaceDetailsProps {
  workspace: Workspace;
  onSave?: (data: WorkspaceFormData) => void;
  onLeave?: () => void;
  onDelete?: () => void;
}

export function WorkspaceDetails({
  workspace,
  onSave,
  onLeave,
  onDelete,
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

  return (
    <div className="flex flex-col max-h-[80%] min-h-full">
      <div className="space-y-4 flex-1">
        {/* Title */}
        <h1 className="text-lg font-semibold text-[#192028]">Workspace</h1>

        {/* Workspace Icon - Centered */}
        <div className="flex justify-start">
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center text-white font-medium text-xl"
            style={{ backgroundColor: workspace?.iconColor }}
          >
            {workspace?.icon}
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
            <h3 className="text-xs font-semibold text-[#192028]">
              Leave Workspace
            </h3>
            <p className="text-xs text-[#6A6E72]">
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
              className="  border-[#E3ECF5] bg-white hover:bg-[#F4F6F9]"
            >
              Leave Workspace
            </Button>
          </div>
        </div>

        {/* Delete Workspace Section */}
        {workspace?.isOwner && (
          <div className="space-y-2 gap-4  flex justify-between">
            <div className="flex flex-col gap-2 justify-center items-start">
              <h3 className="text-xs font-semibold text-[#192028]">
                Delete Workspace
              </h3>
              <p className="text-xs text-[#6A6E72]">
                This will permanently delete the workspace and its content. This
                action is irreversible.
              </p>
            </div>
            <div>
              <Button
                variant="delete"
                size={"sm"}
                onClick={handleDelete}
                className="w-[142px] border-[#D32822] text-[#D32822] bg-white hover:bg-[#F4F6F9]"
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
              className="border-[#E3ECF5] bg-white hover:bg-[#F4F6F9]"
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
