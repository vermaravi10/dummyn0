"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CircleHelp, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

type AiCustomizeContext = "favicon" | "title" | "description" | "share-image";

interface AICustomizeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: AiCustomizeContext;
}

export function AICustomizeModal({
  open,
  onOpenChange,
  context,
}: AICustomizeModalProps) {
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setText("");
      setImagePreview(null);
    }
  }, [open, context]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImagePreview(url);
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCancel = () => {
    onOpenChange(false);
  };

  const handleGenerate = () => {
    // In future we can send `text` and `image` to an API.
    onOpenChange(false);
  };

  const hasContent = text.trim().length > 0 || !!imagePreview;

  const label =
    context === "favicon"
      ? "Define Fav-icon"
      : context === "title"
        ? "Define Title"
        : context === "description"
          ? "Define Description"
          : "Define Share Image";

  const placeholder =
    context === "favicon"
      ? "Describe your fav-icon or add reference for ease"
      : "Describe what you want to generate";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        overlayClassName="z-[1399] bg-black/30 backdrop-blur-sm"
        className={cn(
          "z-[1400] w-[calc(100vw-1.25rem)] sm:w-[calc(100vw-2.5rem)] max-w-xl rounded-[28px] border border-[var(--n0-border-primary)] bg-white p-5 sm:p-6 shadow-2xl",
          "flex flex-col gap-5 sm:gap-6",
        )}
      >
        <DialogTitle className="text-lg sm:text-xl font-semibold text-[var(--n0-text-primary)]">
          Customise with AI
        </DialogTitle>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[var(--n0-text-primary)]">
              {label}
            </span>
            <CircleHelp className="h-4 w-4 text-[var(--n0-text-secondary)]" />
          </div>
        </div>

        <div className="relative mt-1 rounded-2xl border border-[var(--n0-border-primary)] bg-[#F9FAFB] px-3 py-3 sm:px-4 sm:py-4">
          {imagePreview && (
            <div className="absolute left-3 top-3 flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-[#D8DEE8] bg-white shadow-sm">
              <img
                src={imagePreview}
                alt="Reference"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute right-0 top-0 m-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/60"
                aria-label="Remove reference image"
              >
                <X className="h-2.5 w-2.5 text-white" />
              </button>
            </div>
          )}

          <Textarea
            rows={5}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={placeholder}
            className={cn(
              "mt-0 w-full resize-none rounded-xl border-none bg-transparent px-2 pt-2 pb-10 text-sm text-[var(--n0-text-primary)] outline-none focus-visible:ring-0",
              imagePreview && "pl-20",
            )}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-[#D8DEE8] bg-white text-[var(--n0-text-secondary)] hover:border-[#C8D6F2] hover:bg-[#F4F6FB]"
            aria-label="Add reference image"
          >
            <Plus className="h-4 w-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <div className="mt-1 flex flex-col-reverse gap-2 sm:mt-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button
            type="button"
            variant="secondary"
            className="h-10 flex-1 rounded-full text-sm sm:flex-none sm:min-w-[120px]"
            onClick={handleCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!hasContent}
            className="h-10 flex-1 rounded-full text-sm sm:flex-none sm:min-w-[140px]"
            onClick={handleGenerate}
          >
            Generate
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}


