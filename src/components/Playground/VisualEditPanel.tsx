"use client";

import { useState } from "react";
import {
  applyPaddingFromUI,
  getSelectedNodeId,
  onSelectedNodeChange,
} from "@/ast/visual-edit";
import { useEffect } from "react";

export function VisualEditPanel() {
  const [padding, setPadding] = useState("16px");
  const [lastSelected, setLastSelected] = useState<string | null>(null);

  useEffect(() => {
    setLastSelected(getSelectedNodeId());
    return onSelectedNodeChange(setLastSelected);
  }, []);

  const handleApply = () => {
    const selected = getSelectedNodeId();
    setLastSelected(selected);
    applyPaddingFromUI(padding);
  };

  return (
    <div className="rounded-xl border border-[#E3ECF5] bg-white/90 px-3 py-2 text-xs shadow-sm">
      <div className="mb-2 text-[#6A6E72]">
        Selected: {lastSelected || "None"}
      </div>
      <div className="flex items-center gap-2">
        <input
          value={padding}
          onChange={(event) => setPadding(event.target.value)}
          className="h-7 w-24 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="Padding"
        />
        <button
          type="button"
          onClick={handleApply}
          className="h-7 rounded-md bg-[#192028] px-2 text-white"
        >
          Apply
        </button>
      </div>
    </div>
  );
}
