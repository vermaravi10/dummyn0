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
  nameMaxLength = 50,
  descriptionMaxLength = 300,
}: WorkspaceFormProps) {
  const [activeField, setActiveField] = useState<"name" | "description" | null>(
    null
  );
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
        <div className="relative">
          <Input
            id="workspace-name"
            value={formData?.name}
            onChange={handleNameChange}
            onFocus={() => setActiveField("name")}
            onBlur={() => setActiveField(null)}
            maxLength={nameMaxLength}
            className="w-full rounded-lg border-[var(--n0-border-primary)] pr-16 focus:outline-none focus:ring-0 focus:border-[var(--n0-input-border-active)] focus-visible:outline-none focus-visible:ring-0 focus-visible:border-[var(--n0-input-border-active)]"
            placeholder="Enter workspace name"
          />
          <span
            className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs ${
              activeField === "name"
                ? "text-[var(--n0-text-primary)]"
                : "text-[var(--n0-text-secondary)]"
            }`}
          >
            {formData.name.length}/{nameMaxLength}
          </span>
        </div>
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
            onFocus={() => setActiveField("description")}
            onBlur={() => setActiveField(null)}
            maxLength={descriptionMaxLength}
            rows={5}
            className="w-full pr-28 resize-none rounded-lg border-[var(--n0-border-primary)] focus:outline-none focus:ring-0 focus:border-[var(--n0-input-border-active)] focus-visible:outline-none focus-visible:ring-0 focus-visible:border-[var(--n0-input-border-active)]"
            placeholder="Enter Description"
          />
          <span
            className={`absolute right-3 bottom-3 text-xs ${
              activeField === "description"
                ? "text-[var(--n0-text-primary)]"
                : "text-[var(--n0-text-secondary)]"
            }`}
          >
            {formData.description.length}/{descriptionMaxLength}
          </span>
        </div>
      </div>
    </div>
  );
}

