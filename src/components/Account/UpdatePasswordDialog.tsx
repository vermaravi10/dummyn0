"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { validatePassword } from "@/lib/validation";
import { notify } from "@/lib/notify";

interface UpdatePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MOCK_CURRENT_PASSWORD = "Current@123";

export function UpdatePasswordDialog({
  open,
  onOpenChange,
}: UpdatePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const currentError =
    currentPassword.length > 0 && currentPassword !== MOCK_CURRENT_PASSWORD
      ? "Invalid password."
      : "";
  const newPasswordError =
    newPassword.length > 0 && !validatePassword(newPassword)
      ? "New password must be at least 8 characters and include uppercase, lowercase, a number, and a special character."
      : "";
  const confirmError =
    confirmPassword.length > 0 && confirmPassword !== newPassword
      ? "Password doesn't match"
      : "";

  const canSubmit = useMemo(
    () =>
      Boolean(currentPassword && newPassword && confirmPassword) &&
      !currentError &&
      !newPasswordError &&
      !confirmError,
    [confirmError, confirmPassword, currentError, currentPassword, newPassword, newPasswordError]
  );

  useEffect(() => {
    if (!open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }, [open]);

  const handleSubmit = () => {
    if (!canSubmit) return;
    notify.success("Password updated successfully");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="max-w-md w-[calc(100%-2rem)] p-0 z-[1111] !rounded-[20px] border border-[var(--n0-border-primary)] shadow-2xl"
      >
        <DialogHeader className="relative px-6 pt-6">
          <DialogTitle className="text-lg font-semibold text-[var(--n0-text-primary)]">
            Update Password
          </DialogTitle>
          <DialogDescription className="sr-only">
            Update your account password.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close update password dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">Current Password</label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter Password"
              className={`h-11 rounded-lg ${currentError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"}`}
            />
            {currentError ? (
              <p className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                {currentError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">New Password</label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter Password"
              className={`h-11 rounded-lg ${newPasswordError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"}`}
            />
            {newPasswordError ? (
              <p className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                {newPasswordError}
              </p>
            ) : (
              <p className="flex items-start gap-1 text-xs text-[var(--n0-text-secondary)]">
                <AlertCircle className="h-3.5 w-3.5 mt-[1px]" />
                Passwords need at least 8 characters, including an uppercase
                letter, a lowercase letter, and a special character like !@#$.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">Update Password</label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Enter Password"
              className={`h-11 rounded-lg ${confirmError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"}`}
            />
            {confirmError ? (
              <p className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                {confirmError}
              </p>
            ) : null}
          </div>
        </div>

        <DialogFooter className="px-6 pb-5 pt-1">
          <div className="ml-auto flex items-center gap-3">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} disabled={!canSubmit}>
              Update
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

