"use client";

import { useState } from "react";
import {
  applyStyleFromUI,
  getSelectedNodeId,
  onSelectedNodeChange,
} from "@/ast/visual-edit";
import { useEffect } from "react";

export function VisualEditPanel() {
  const [padding, setPadding] = useState("16px");
  const [paddingTop, setPaddingTop] = useState("");
  const [paddingRight, setPaddingRight] = useState("");
  const [paddingBottom, setPaddingBottom] = useState("");
  const [paddingLeft, setPaddingLeft] = useState("");
  const [margin, setMargin] = useState("");
  const [marginTop, setMarginTop] = useState("");
  const [marginRight, setMarginRight] = useState("");
  const [marginBottom, setMarginBottom] = useState("");
  const [marginLeft, setMarginLeft] = useState("");
  const [color, setColor] = useState("");
  const [backgroundColor, setBackgroundColor] = useState("");
  const [lastSelected, setLastSelected] = useState<string | null>(() =>
    getSelectedNodeId(),
  );

  useEffect(() => {
    return onSelectedNodeChange(setLastSelected);
  }, []);

  const handleApply = () => {
    const selected = getSelectedNodeId();
    setLastSelected(selected);
    applyStyleFromUI({
      padding,
      paddingTop,
      paddingRight,
      paddingBottom,
      paddingLeft,
      margin,
      marginTop,
      marginRight,
      marginBottom,
      marginLeft,
      color,
      backgroundColor,
    });
  };

  return (
    <div className="rounded-xl border border-[#E3ECF5] bg-white/90 px-3 py-2 text-xs shadow-sm">
      <div className="mb-2 text-[#6A6E72]">
        Selected: {lastSelected || "None"}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          value={padding}
          onChange={(event) => setPadding(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="padding"
        />
        <input
          value={margin}
          onChange={(event) => setMargin(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="margin"
        />
        <input
          value={paddingTop}
          onChange={(event) => setPaddingTop(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="paddingTop"
        />
        <input
          value={paddingRight}
          onChange={(event) => setPaddingRight(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="paddingRight"
        />
        <input
          value={paddingBottom}
          onChange={(event) => setPaddingBottom(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="paddingBottom"
        />
        <input
          value={paddingLeft}
          onChange={(event) => setPaddingLeft(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="paddingLeft"
        />
        <input
          value={marginTop}
          onChange={(event) => setMarginTop(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="marginTop"
        />
        <input
          value={marginRight}
          onChange={(event) => setMarginRight(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="marginRight"
        />
        <input
          value={marginBottom}
          onChange={(event) => setMarginBottom(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="marginBottom"
        />
        <input
          value={marginLeft}
          onChange={(event) => setMarginLeft(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="marginLeft"
        />
        <input
          value={color}
          onChange={(event) => setColor(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="color"
        />
        <input
          value={backgroundColor}
          onChange={(event) => setBackgroundColor(event.target.value)}
          className="h-7 rounded-md border border-[#E3ECF5] px-2 text-xs text-[#192028]"
          placeholder="backgroundColor"
        />
      </div>
      <div className="mt-2 flex justify-end">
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
