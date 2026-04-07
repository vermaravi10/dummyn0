"use client";

import { useEffect, useMemo, useState } from "react";
import {
  applyTextFromUI,
  applyStyleFromUI,
  getLatestVisualSelectedStyle,
  getPendingVisualEditFiles,
  getVisualEditHistory,
  getSelectedNodeId,
  setSelectedNodeId,
  onPendingVisualEditFilesChange,
  onSelectedNodeChange,
  onVisualEditHistoryChange,
  resetVisualEditHistoryEntry,
  saveVisualEdits,
  type VisualEditHistoryEntry,
  type VisualStyleInput,
} from "@/ast/visual-edit";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp, History, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { notify } from "@/lib/notify";

export function VisualEditPanel() {
  const emptyBaseline = {
    textContent: "",
    fontSize: "",
    fontWeight: "",
    padding: "",
    paddingTop: "",
    paddingRight: "",
    paddingBottom: "",
    paddingLeft: "",
    margin: "",
    marginTop: "",
    marginRight: "",
    marginBottom: "",
    marginLeft: "",
    color: "",
    backgroundColor: "",
  };
  const [textContent, setTextContent] = useState("");
  const [fontSize, setFontSize] = useState("");
  const [fontWeight, setFontWeight] = useState("");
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
  const [isSavingVisualEdits, setIsSavingVisualEdits] = useState(false);
  const [pendingVisualFiles, setPendingVisualFiles] = useState<string[]>(() =>
    getPendingVisualEditFiles(),
  );
  const [lastSelected, setLastSelected] = useState<string | null>(() =>
    getSelectedNodeId(),
  );
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<VisualEditHistoryEntry[]>(
    () => getVisualEditHistory(),
  );
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [baselineValues, setBaselineValues] = useState(emptyBaseline);

  const applySelectionSnapshot = (detail?: {
    nodeId?: string;
    styleSnapshot?: {
      color?: string;
      backgroundColor?: string;
      fontSize?: string;
      fontWeight?: string;
      paddingTop?: string;
      paddingRight?: string;
      paddingBottom?: string;
      paddingLeft?: string;
      marginTop?: string;
      marginRight?: string;
      marginBottom?: string;
      marginLeft?: string;
    };
    textContent?: string;
  }) => {
    const snapshot = detail?.styleSnapshot ?? {};
    setColor(snapshot.color ?? "");
    setBackgroundColor(snapshot.backgroundColor ?? "");
    setFontSize(snapshot.fontSize ?? "");
    setFontWeight(snapshot.fontWeight ?? "");
    setPaddingTop(snapshot.paddingTop ?? "");
    setPaddingRight(snapshot.paddingRight ?? "");
    setPaddingBottom(snapshot.paddingBottom ?? "");
    setPaddingLeft(snapshot.paddingLeft ?? "");
    setPadding(
      buildBoxShorthand(
        snapshot.paddingTop,
        snapshot.paddingRight,
        snapshot.paddingBottom,
        snapshot.paddingLeft,
      ),
    );
    setMarginTop(snapshot.marginTop ?? "");
    setMarginRight(snapshot.marginRight ?? "");
    setMarginBottom(snapshot.marginBottom ?? "");
    setMarginLeft(snapshot.marginLeft ?? "");
    setMargin(
      buildBoxShorthand(
        snapshot.marginTop,
        snapshot.marginRight,
        snapshot.marginBottom,
        snapshot.marginLeft,
      ),
    );
    const nextText = detail?.textContent ?? "";
    setTextContent(nextText);
    setBaselineValues({
      textContent: nextText,
      fontSize: snapshot.fontSize ?? "",
      fontWeight: snapshot.fontWeight ?? "",
      padding: buildBoxShorthand(
        snapshot.paddingTop,
        snapshot.paddingRight,
        snapshot.paddingBottom,
        snapshot.paddingLeft,
      ),
      paddingTop: snapshot.paddingTop ?? "",
      paddingRight: snapshot.paddingRight ?? "",
      paddingBottom: snapshot.paddingBottom ?? "",
      paddingLeft: snapshot.paddingLeft ?? "",
      margin: buildBoxShorthand(
        snapshot.marginTop,
        snapshot.marginRight,
        snapshot.marginBottom,
        snapshot.marginLeft,
      ),
      marginTop: snapshot.marginTop ?? "",
      marginRight: snapshot.marginRight ?? "",
      marginBottom: snapshot.marginBottom ?? "",
      marginLeft: snapshot.marginLeft ?? "",
      color: snapshot.color ?? "",
      backgroundColor: snapshot.backgroundColor ?? "",
    });
  };

  const buildBoxShorthand = (
    top?: string,
    right?: string,
    bottom?: string,
    left?: string,
  ): string => {
    const values = [top, right, bottom, left].map((v) => (v || "").trim());
    if (values.some((v) => !v)) return "";
    return values.join(" ");
  };

  useEffect(() => {
    return onSelectedNodeChange(setLastSelected);
  }, []);

  useEffect(() => {
    return onPendingVisualEditFilesChange((files) => {
      setPendingVisualFiles(files);
    });
  }, []);

  useEffect(() => {
    return onVisualEditHistoryChange((entries) => {
      setHistoryEntries(entries);
      setSelectedHistoryId((prev) => {
        if (!entries.length) return null;
        if (prev && entries.some((entry) => entry.id === prev)) return prev;
        return entries[entries.length - 1]?.id ?? null;
      });
    });
  }, []);

  useEffect(() => {
    const handler = (
      event: Event,
    ): void => {
      const custom = event as CustomEvent<{
        nodeId?: string;
        styleSnapshot?: {
          color?: string;
          backgroundColor?: string;
          fontSize?: string;
          fontWeight?: string;
          paddingTop?: string;
          paddingRight?: string;
          paddingBottom?: string;
          paddingLeft?: string;
          marginTop?: string;
          marginRight?: string;
          marginBottom?: string;
          marginLeft?: string;
        };
        textContent?: string;
      }>;
      applySelectionSnapshot(custom.detail);
    };
    window.addEventListener("n0:visual-selected-style", handler);
    return () => window.removeEventListener("n0:visual-selected-style", handler);
  }, []);

  useEffect(() => {
    const latest = getLatestVisualSelectedStyle();
    if (!latest) return;
    const runtimeSelected = getSelectedNodeId();
    if (latest.nodeId && runtimeSelected && latest.nodeId !== runtimeSelected) return;
    applySelectionSnapshot(latest);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const files = getPendingVisualEditFiles();
      setPendingVisualFiles((prev) => {
        if (
          prev.length === files.length &&
          prev.every((path, index) => path === files[index])
        ) {
          return prev;
        }
        return files;
      });
    }, 400);

    return () => window.clearInterval(interval);
  }, []);

  const canApply = useMemo(() => {
    const hasSelection = Boolean(lastSelected);
    const normalize = (value: string) => value.trim();
    const currentValues = [
      textContent,
      fontSize,
      fontWeight,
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
    ];
    const baselineList = [
      baselineValues.textContent,
      baselineValues.fontSize,
      baselineValues.fontWeight,
      baselineValues.padding,
      baselineValues.paddingTop,
      baselineValues.paddingRight,
      baselineValues.paddingBottom,
      baselineValues.paddingLeft,
      baselineValues.margin,
      baselineValues.marginTop,
      baselineValues.marginRight,
      baselineValues.marginBottom,
      baselineValues.marginLeft,
      baselineValues.color,
      baselineValues.backgroundColor,
    ];
    const hasChanges = currentValues.some(
      (value, index) => normalize(value) !== normalize(baselineList[index] ?? ""),
    );
    return hasSelection && hasChanges;
  }, [
    lastSelected,
    baselineValues,
    textContent,
    fontSize,
    fontWeight,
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

  const selectedHistoryEntry = useMemo(() => {
    if (!historyEntries.length) return null;
    if (!selectedHistoryId) return historyEntries[historyEntries.length - 1] ?? null;
    return (
      historyEntries.find((entry) => entry.id === selectedHistoryId) ??
      historyEntries[historyEntries.length - 1] ??
      null
    );
  }, [historyEntries, selectedHistoryId]);

  const toColorValue = (value: string): string => {
    const trimmed = value.trim();
    const isHex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
    if (isHex) return trimmed;

    const rgbMatch = trimmed.match(
      /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/i,
    );
    if (rgbMatch) {
      const r = Math.max(0, Math.min(255, Number(rgbMatch[1])));
      const g = Math.max(0, Math.min(255, Number(rgbMatch[2])));
      const b = Math.max(0, Math.min(255, Number(rgbMatch[3])));
      const toHex = (n: number) => n.toString(16).padStart(2, "0");
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    return "#111827";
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

  const handleApply = () => {
    let selected = getSelectedNodeId();
    if (!selected && lastSelected) {
      setSelectedNodeId(lastSelected);
      selected = lastSelected;
    }
    setLastSelected(selected);

    const payloadPaddingTop = linkPadding ? "" : paddingTop;
    const payloadPaddingRight = linkPadding ? "" : paddingRight;
    const payloadPaddingBottom = linkPadding ? "" : paddingBottom;
    const payloadPaddingLeft = linkPadding ? "" : paddingLeft;

    const payloadMarginTop = linkMargin ? "" : marginTop;
    const payloadMarginRight = linkMargin ? "" : marginRight;
    const payloadMarginBottom = linkMargin ? "" : marginBottom;
    const payloadMarginLeft = linkMargin ? "" : marginLeft;

    const stylePayload: VisualStyleInput = {
      fontSize,
      fontWeight,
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
    };
    const normalize = (value: string | undefined) => (value ?? "").trim();
    const changedStylePayload = Object.fromEntries(
      Object.entries(stylePayload).filter(([key, value]) => {
        const next = normalize(value);
        const baseline = normalize(
          baselineValues[key as keyof typeof baselineValues] as string,
        );
        return next.length > 0 && next !== baseline;
      }),
    ) as VisualStyleInput;

    const hasStyleChanges = Object.keys(changedStylePayload).length > 0;
    const hasTextChange =
      normalize(textContent) !== normalize(baselineValues.textContent) &&
      normalize(textContent).length > 0;

    if (!hasStyleChanges && !hasTextChange) {
      notify.warning("No new style changes to apply.");
      return;
    }

    const applyFailures: string[] = [];
    let appliedCount = 0;

    if (hasStyleChanges) {
      const styleResult = applyStyleFromUI(changedStylePayload);
      if (styleResult.applied) {
        appliedCount += 1;
      } else if (styleResult.reason) {
        applyFailures.push(styleResult.reason);
      }
    }
    if (hasTextChange) {
      const textResult = applyTextFromUI(textContent);
      if (textResult.applied) {
        appliedCount += 1;
      } else if (textResult.reason) {
        applyFailures.push(textResult.reason);
      }
    }

    if (appliedCount > 0) {
      notify.success("Changes applied. Click Save Changes to update preview.");
    } else if (applyFailures.length > 0) {
      notify.error(`Apply failed: ${applyFailures[0]}`);
    } else {
      notify.warning("No changes were applied.");
    }

    window.setTimeout(() => {
      setPendingVisualFiles(getPendingVisualEditFiles());
      setLastSelected(getSelectedNodeId());
    }, 120);
  };

  const handleSaveVisualEdits = async () => {
    if (pendingVisualFiles.length === 0 || isSavingVisualEdits) return;
    try {
      setIsSavingVisualEdits(true);
      await saveVisualEdits();
      notify.success("Visual edits saved and preview updated");
      window.setTimeout(() => {
        setSelectedNodeId(null);
        setLastSelected(null);
      }, 250);
    } catch (error) {
      notify.error("Failed to save visual edits");
      console.error("[visual-edit] save failed", error);
    } finally {
      setIsSavingVisualEdits(false);
    }
  };

  const handleResetHistoryEntry = (entryId: string): void => {
    const didReset = resetVisualEditHistoryEntry(entryId);
    if (didReset) {
      notify.success("Change reset. Save changes to publish.");
    } else {
      notify.error("Unable to reset this change");
    }
  };

  return (
    <div className="relative isolate h-full max-h-full w-full overflow-y-auto overflow-x-hidden rounded-2xl border border-[#D6E1EE] bg-[#F6F4FA] p-3 text-sm shadow-xl [scrollbar-width:thin] [scrollbar-color:#C5CFDC_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#C5CFDC] [&::-webkit-scrollbar-track]:bg-transparent">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 -right-14 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(255,186,132,0.82)_0%,_rgba(255,186,132,0.44)_38%,_rgba(255,186,132,0)_74%)] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(178,154,255,0.78)_0%,_rgba(178,154,255,0.4)_40%,_rgba(178,154,255,0)_76%)] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-[36%] left-[38%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,_rgba(218,195,255,0.46)_0%,_rgba(218,195,255,0.24)_42%,_rgba(218,195,255,0)_76%)] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl bg-[linear-gradient(180deg,_rgba(255,255,255,0.44)_0%,_rgba(255,255,255,0.2)_100%)]"
      />

      <div className="relative z-10 mb-3 rounded-xl border border-[#E3ECF5] bg-[#F8FAFC] p-3">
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

      <div className="relative z-10 space-y-3">
        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
            Text
          </h4>
          <textarea
            value={textContent}
            onChange={(event) => setTextContent(event.target.value)}
            rows={3}
            className="w-full rounded-lg border border-[#E3ECF5] px-3 py-2 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
            placeholder="Update selected element text"
          />
        </section>

        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
            Typography
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[#7B8794]">
              Font Size
            </p>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[#7B8794]">
              Font Weight
            </p>
            <input
              value={fontSize}
              onChange={(event) => setFontSize(event.target.value)}
              className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
              placeholder="font size (16px)"
            />
            <input
              value={fontWeight}
              onChange={(event) => setFontWeight(event.target.value)}
              className="h-9 rounded-lg border border-[#E3ECF5] px-3 text-sm text-[#192028] outline-none placeholder:text-[#9CA3AF] focus:border-[#C8D6E8]"
              placeholder="font weight (600)"
            />
          </div>
        </section>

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
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-[#7B8794]">
            Font Color
          </p>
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
            <p className="col-span-2 mt-0.5 text-[11px] font-medium uppercase tracking-wide text-[#7B8794]">
              Background Color
            </p>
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
              {linkPadding ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
              {linkPadding ? "Expand" : "Collapse"}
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
              {linkMargin ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
              {linkMargin ? "Expand" : "Collapse"}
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

        <button
          type="button"
          onClick={handleApply}
          disabled={!canApply}
          className="h-9 w-full rounded-lg bg-[#192028] px-4 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply Changes
        </button>

        <section className="rounded-xl border border-[#E3ECF5] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6A6E72]">
              <History className="h-3.5 w-3.5" />
              Edit History
            </h4>
            <div className="inline-flex items-center gap-2">
              <span className="text-xs text-[#6A6E72]">{historyEntries.length} total</span>
              <button
                type="button"
                onClick={() => setIsHistoryCollapsed((value) => !value)}
                className="inline-flex items-center rounded-md border border-[#E3ECF5] bg-white p-1 text-[#6A6E72] hover:bg-[#F8FAFC]"
                aria-label={isHistoryCollapsed ? "Expand history" : "Collapse history"}
                title={isHistoryCollapsed ? "Expand history" : "Collapse history"}
              >
                {isHistoryCollapsed ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {isHistoryCollapsed ? (
            <p className="rounded-lg border border-dashed border-[#E3ECF5] px-3 py-2 text-xs text-[#6A6E72]">
              History collapsed.
            </p>
          ) : historyEntries.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#E3ECF5] px-3 py-2 text-xs text-[#6A6E72]">
              No visual edits yet.
            </p>
          ) : (
            <>
              <div className="max-h-44 space-y-2 overflow-y-auto overflow-x-hidden pr-1 [scrollbar-width:thin] [scrollbar-color:#C5CFDC_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#C5CFDC] [&::-webkit-scrollbar-track]:bg-transparent">
                {historyEntries
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedHistoryId(entry.id)}
                      className={cn(
                        "w-full rounded-lg border px-2 py-2 text-left",
                        selectedHistoryEntry?.id === entry.id
                          ? "border-[#C8D6E8] bg-[#F4F8FD]"
                          : "border-[#E3ECF5] bg-white hover:bg-[#F8FAFC]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium text-[#192028]">
                          {entry.filePath}
                        </p>
                        <div className="inline-flex items-center gap-1">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                              entry.status === "saved"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700",
                            )}
                          >
                            {entry.status}
                          </span>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              handleResetHistoryEntry(entry.id);
                            }}
                            className="inline-flex items-center rounded-md border border-[#E3ECF5] bg-white p-1 text-[#6A6E72] hover:bg-[#F8FAFC]"
                            aria-label="Reset this change"
                            title="Reset this change"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-[#6A6E72]">
                        {entry.nodeId}
                      </p>
                      <p className="mt-1 text-[11px] text-[#6A6E72]">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </p>
                      {entry.revertedAt ? (
                        <p className="mt-1 text-[11px] text-[#6A6E72]">
                          Reset {new Date(entry.revertedAt).toLocaleTimeString()}
                        </p>
                      ) : null}

                      {selectedHistoryEntry?.id === entry.id ? (
                        <div className="mt-2 rounded-md border border-[#E3ECF5] bg-[#F8FAFC] p-2">
                          <p className="mb-1.5 text-[11px] text-[#6A6E72]">
                            {entry.savedAt
                              ? `Saved ${new Date(entry.savedAt).toLocaleTimeString()}`
                              : "Not saved"}
                          </p>
                          <div className="max-h-28 space-y-1 overflow-y-auto">
                            {Object.entries(entry.changes).map(([key, value]) => (
                              <div
                                key={key}
                                className="grid grid-cols-[92px_1fr] items-start gap-2 text-[11px]"
                              >
                                <span className="font-mono text-[#6A6E72]">{key}</span>
                                <span className="break-words font-mono text-[#192028]">
                                  {value}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </button>
                  ))}
              </div>
            </>
          )}
        </section>

        <button
          type="button"
          onClick={handleSaveVisualEdits}
          disabled={pendingVisualFiles.length === 0 || isSavingVisualEdits}
          className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#192028] px-4 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSavingVisualEdits ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            `Save Changes (${pendingVisualFiles.length})`
          )}
        </button>
      </div>
    </div>
  );
}
