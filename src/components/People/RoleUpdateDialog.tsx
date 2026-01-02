"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PeopleMember, PeopleRole } from "./types";

interface RoleUpdateDialogProps {
  open: boolean;
  member?: PeopleMember | null;
  nextRole?: PeopleRole | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RoleUpdateDialog({
  open,
  member,
  nextRole,
  onConfirm,
  onCancel,
}: RoleUpdateDialogProps) {
  const currentRole = member?.role;

  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="max-w-md w-[calc(100%-2rem)] z-[1111] p-0 !rounded-[20px] bg-white border border-[#E3ECF5] shadow-2xl overflow-hidden"
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-lg font-semibold text-[#192028] text-left">
            Are you sure you want to update the Role?
          </DialogTitle>
          <DialogDescription className="text-sm text-[#6A6E72]">
            Please confirm to change the role for this member
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pt-4">
           {member && nextRole ? (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFF] px-4 py-3 text-sm text-[#192028]">
            {currentRole} →{" "}
            <span className="font-semibold">{nextRole}</span>
          </div>) : null}
          {member && (
            <p className="mt-3 text-xs text-[#6A6E72]">
              {member.name} • {member.email}
            </p>
          )}
        </div>

        <DialogFooter className="px-6 py-4 flex justify-end gap-3">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Update Role</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
