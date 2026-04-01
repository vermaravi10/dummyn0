"use client";

import { useMemo, useState } from "react";
import {
  applyStyleFromUI,
  getSelectedNodeId,
  onSelectedNodeChange,
} from "@/ast/visual-edit";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { Link2, Palette, Sparkles } from "lucide-react";

export function VisualEditPanel() {
  const [padding, setPadding] = useState("");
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
  const [linkPadding, setLinkPadding] = useState(true);
  const [linkMargin, setLinkMargin] = useState(true);
  const [lastSelected, setLastSelected] = useState<string | null>(() =>
    getSelectedNodeId(),
  );

  useEffect(() => {
    return onSelectedNodeChange(setLastSelected);
  }, []);

  const canApply = useMemo(() => {
    const hasSelection = Boolean(lastSelected);
    const hasValue = [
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
    ].some((value) => value.trim().length > 0);
    return hasSelection && hasValue;
  }, [
    lastSelected,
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
  ]);

  const toColorValue = (value: string): string => {
    const trimmed = value.trim();
    const isHex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
    return isHex ? trimmed : "#111827";
  };

  const applyPreset = (
    preset: "tight" | "comfortable" | "card" | "pill",
  ): void => {
    if (preset === "tight") {
      setPadding("8px");
      setMargin("0");
      return;
    }
    if (preset === "comfortable") {
      setPadding("16px");
      setMargin("8px 0");
      return;
    }
    if (preset === "card") {
      setPadding("24px");
      setMargin("0");
      setBackgroundColor("#FFFFFF");
      setColor("#192028");
      return;
    }
    setPadding("12px 20px");
    setMargin("0");
    setBackgroundColor("#192028");
    setColor("#FFFFFF");
  };

  const resetAll = (): void => {
    setPadding("");
    setPaddingTop("");
    setPaddingRight("");
    setPaddingBottom("");
    setPaddingLeft("");
    setMargin("");
    setMarginTop("");
    setMarginRight("");
    setMarginBottom("");
    setMarginLeft("");
    setColor("");
    setBackgroundColor("");
  };

  const handleApply = () => {
    const selected = getSelectedNodeId();
    setLastSelected(selected);

    const payloadPaddingTop = linkPadding ? "" : paddingTop;
    const payloadPaddingRight = linkPadding ? "" : paddingRight;
    const payloadPaddingBottom = linkPadding ? "" : paddingBottom;
    const payloadPaddingLeft = linkPadding ? "" : paddingLeft;

    const payloadMarginTop = linkMargin ? "" : marginTop;
    const payloadMarginRight = linkMargin ? "" : marginRight;
    const payloadMarginBottom = linkMargin ? "" : marginBottom;
    const payloadMarginLeft = linkMargin ? "" : marginLeft;

    applyStyleFromUI({
      padding,
      paddingTop: payloadPaddingTop,
      paddingRight: payloadPaddingRight,
      paddingBottom: payloadPaddingBottom,
      paddingLeft: payloadPaddingLeft,
      margin,
      marginTop: payloadMarginTop,
      marginRight: payloadMarginRight,
      marginBottom: payloadMarginBottom,
      marginLeft: payloadMarginLeft,
      color,
      backgroundColor,
    });
  };

  return (
    <div className="h-full max-h-full w-full overflow-y-auto rounded-2xl border border-[#E3ECF5] bg-white/95 p-3 text-sm shadow-xl backdrop-blur">
      <div className="mb-3 rounded-xl border border-[#E3ECF5] bg-[#F8FAFC] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-1 text-xs font-semibold text-[#435260]">
            <Sparkles className="h-3.5 w-3.5" />
            Visual Editor
          </div>
          <span className="rounded-md bg-white px-2 py-1 text-xs text-[#6A6E72]">
            {lastSelected ? "Selected" : "No Selection"}
          </span>
        </div>
        <p className="mt-2 truncate font-mono text-xs text-[#6A6E72]">
          {lastSelected || "Click any element in preview"}
        </p>
      </div>

      <div className="space-y-3">
        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
            Smart Presets
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {(["tight", "comfortable", "card", "pill"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-lg border border-[#E3ECF5] bg-white px-2 py-2 text-xs font-medium text-[#435260] hover:bg-[#F4F6F9]"
              >
                {preset.charAt(0).toUpperCase() + preset.slice(1)}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
            Color
          </h4>
          <div className="grid grid-cols-[36px_1fr] gap-2">
            <input
              type="color"
              value={toColorValue(color)}
              onChange={(event) => setColor(event.target.value)}
              className="h-9 w-9 cursor-pointer rounded-lg border border-[#E3ECF5] bg-white p-1"
              aria-label="Text color picker"
            />
            <input
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
              placeholder="text color (#192028)"
            />
            <input
              type="color"
              value={toColorValue(backgroundColor)}
              onChange={(event) => setBackgroundColor(event.target.value)}
              className="h-9 w-9 cursor-pointer rounded-lg border border-[#E3ECF5] bg-white p-1"
              aria-label="Background color picker"
            />
            <input
              value={backgroundColor}
              onChange={(event) => setBackgroundColor(event.target.value)}
              className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
              placeholder="background (#F8FAFC)"
            />
          </div>
        </section>

        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
              Padding
            </h4>
            <button
              type="button"
              onClick={() => setLinkPadding((value) => !value)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs",
                linkPadding
                  ? "border-[#C8D6E8] bg-[#F4F8FD] text-[#435260]"
                  : "border-[#E3ECF5] bg-white text-[#6A6E72]",
              )}
            >
              <Link2 className="h-3 w-3" />
              Link
            </button>
          </div>
          <input
            value={padding}
            onChange={(event) => setPadding(event.target.value)}
            className="mb-2 h-9 w-full rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
            placeholder="all sides (16px / 8px 12px)"
          />
          {!linkPadding ? (
            <div className="grid grid-cols-2 gap-2">
              <input value={paddingTop} onChange={(event) => setPaddingTop(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="top" />
              <input value={paddingRight} onChange={(event) => setPaddingRight(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="right" />
              <input value={paddingBottom} onChange={(event) => setPaddingBottom(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="bottom" />
              <input value={paddingLeft} onChange={(event) => setPaddingLeft(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="left" />
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
              Margin
            </h4>
            <button
              type="button"
              onClick={() => setLinkMargin((value) => !value)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs",
                linkMargin
                  ? "border-[#C8D6E8] bg-[#F4F8FD] text-[#435260]"
                  : "border-[#E3ECF5] bg-white text-[#6A6E72]",
              )}
            >
              <Link2 className="h-3 w-3" />
              Link
            </button>
          </div>
          <input
            value={margin}
            onChange={(event) => setMargin(event.target.value)}
            className="mb-2 h-9 w-full rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
            placeholder="all sides (0 / 8px auto)"
          />
          {!linkMargin ? (
            <div className="grid grid-cols-2 gap-2">
              <input value={marginTop} onChange={(event) => setMarginTop(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="top" />
              <input value={marginRight} onChange={(event) => setMarginRight(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="right" />
              <input value={marginBottom} onChange={(event) => setMarginBottom(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="bottom" />
              <input value={marginLeft} onChange={(event) => setMarginLeft(event.target.value)} className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]" placeholder="left" />
            </div>
          ) : null}
        </section>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E3ECF5] pt-3">
        <button
          type="button"
          onClick={resetAll}
          className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#435260] hover:bg-[#F4F6F9]"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={!canApply}
          className="h-9 rounded-lg bg-[#192028] px-4 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply Changes
        </button>
      </div>
    </div>
  );
}
