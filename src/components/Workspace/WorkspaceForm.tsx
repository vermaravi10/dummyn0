"use client";

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceFormData } from "./types";

interface WorkspaceFormProps {
  initialData?: WorkspaceFormData;
  onDataChange?: (data: WorkspaceFormData) => void;
  nameMaxLength?: number;
  descriptionMaxLength?: number;
}

export function WorkspaceForm({
  initialData,
  onDataChange,
  nameMaxLength = 100,
  descriptionMaxLength = 300,
}: WorkspaceFormProps) {
  const [formData, setFormData] = useState<WorkspaceFormData>({
    name: initialData?.name || "",
    description: initialData?.description || "",
  });

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    }
  }, [initialData]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e?.target?.value?.slice(0, nameMaxLength);
    const newData = { ...formData, name: value };
    setFormData(newData);
    onDataChange?.(newData);
  };

  const handleDescriptionChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const value = e?.target?.value?.slice(0, descriptionMaxLength);
    const newData = { ...formData, description: value };
    setFormData(newData);
    onDataChange?.(newData);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="workspace-name"
          className="text-sm font-medium text-[var(--n0-text-primary)]"
        >
          Workspace Name
        </label>
        <Input
          id="workspace-name"
          value={formData?.name}
          onChange={handleNameChange}
          maxLength={nameMaxLength}
          className="w-full rounded-lg border-[var(--n0-border-primary)]"
          placeholder="Enter workspace name"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="workspace-description"
          className="text-sm font-medium text-[var(--n0-text-primary)]"
        >
          Workspace Description
        </label>
        <div className="relative">
          <Textarea
            id="workspace-description"
            value={formData?.description}
            onChange={handleDescriptionChange}
            maxLength={descriptionMaxLength}
            rows={4}
            className="w-full pr-28 resize-none rounded-lg border-[var(--n0-border-primary)]"
            placeholder="Description"
          />
          <span className="absolute right-3 bottom-3 text-xs text-[var(--n0-text-secondary)]">
            {descriptionMaxLength} Character
          </span>
        </div>
      </div>
    </div>
  );
}

