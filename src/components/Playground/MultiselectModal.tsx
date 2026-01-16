"use client";

import { useEffect, useState } from "react";
import { usePlaygroundStore } from "@/stores/playground-store";
import { submitMultiselect } from "@/lib/api/playground-api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export function MultiselectModal() {
  const { multiselect, setMultiselect, conversationId, projectId } =
    usePlaygroundStore();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds([]);
  }, [multiselect?.id]);

  if (!multiselect) return null;

  const handleToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (!projectId) {
      console.error("Project ID not available");
      return;
    }

    try {
      await submitMultiselect(
        projectId,
        conversationId || "",
        multiselect.id,
        selectedIds
      );
      setMultiselect(null);
      setSelectedIds([]);
    } catch (error) {
      console.error("Failed to submit multiselect:", error);
    }
  };

  const handleCancel = () => {
    setMultiselect(null);
    setSelectedIds([]);
  };

  return (
    <Dialog open={true} onOpenChange={handleCancel}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{multiselect.title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-4">
          {multiselect.options.map((option) => (
            <label
              key={option.id}
              className={cn(
                "flex items-center gap-3 p-3 rounded-lg border cursor-pointer",
                "hover:bg-[#F4F6F9] transition-colors",
                selectedIds.includes(option.id) &&
                  "border-[#435260] bg-[#F2F7FF]"
              )}
            >
              <Checkbox
                checked={selectedIds.includes(option.id)}
                onCheckedChange={() => handleToggle(option.id)}
              />
              <span className="text-sm text-[#192028] flex-1">
                {option.label}
              </span>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={selectedIds.length === 0}
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
