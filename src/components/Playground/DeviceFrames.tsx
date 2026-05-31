"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { notify } from "@/lib/notify";
import {
  getVisualNodeEditability,
  getSelectedNodeId,
  onSelectedNodeChange,
  resolveNodeIdFromFingerprint,
  setSelectedNodeId,
} from "@/ast/visual-edit";

interface DeviceFrameProps {
  url: string;
  className?: string;
  isVisualEditEnabled?: boolean;
}

// Shared iframe component with error handling
export function SafeIframe({
  url,
  className,
  title,
  style,
  isVisualEditEnabled = false,
  hideInnerScrollbars = true,
}: {
  url: string;
  className?: string;
  title: string;
  style?: React.CSSProperties;
  isVisualEditEnabled?: boolean;
  hideInnerScrollbars?: boolean;
}) {
  type PreviewRect = {
    left: number;
    top: number;
    width: number;
    height: number;
  };

  type HighlightBox = {
    left: number;
    top: number;
    width: number;
    height: number;
    tagName: string;
    editable: boolean;
  };

  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadTimeout, setLoadTimeout] = useState(false);
  const [hoverBox, setHoverBox] = useState<HighlightBox | null>(null);
  const [selectedBox, setSelectedBox] = useState<HighlightBox | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hoverThrottleRef = useRef(0);
  const retryKeyRef = useRef(0);
  const detachClickHandlerRef = useRef<(() => void) | null>(null);
  const lastNonEditableNoticeAtRef = useRef(0);
  const lastUnmappedNoticeAtRef = useRef(0);
  const messageHandlerRef = useRef<((event: MessageEvent) => void) | undefined>(
    undefined,
  );
  const nonEditableHint =
    "Dynamic elements can't be edited visually. Use chat to update this section.";

  const VISUAL_EDIT_STYLE_ID = "n0-visual-edit-overlay-style";
  const VISUAL_EDIT_SELECTED_ATTR = "data-n0-selected";
  const PREVIEW_SCROLLBAR_STYLE_ID = "n0-preview-scrollbar-style";
  // Extend iframe width slightly; parent overflow clips native scrollbar strip.
  const SCROLLBAR_GUTTER_PX = 18;

  const removeVisualEditDecorations = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const styleTag = doc.getElementById(VISUAL_EDIT_STYLE_ID);
      if (styleTag) {
        styleTag.remove();
      }
      const selectedEl = doc.querySelector(
        `[${VISUAL_EDIT_SELECTED_ATTR}='true']`,
      ) as HTMLElement | null;
      if (selectedEl) {
        selectedEl.removeAttribute(VISUAL_EDIT_SELECTED_ATTR);
      }
    } catch (error) {
      console.warn("[visual-edit] Unable to remove iframe decorations:", error);
    }
  };

  const markSelectedElement = (nodeId: string | null) => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const prev = doc.querySelector(
        `[${VISUAL_EDIT_SELECTED_ATTR}='true']`,
      ) as HTMLElement | null;
      if (prev) {
        prev.removeAttribute(VISUAL_EDIT_SELECTED_ATTR);
      }
      if (!nodeId) return;
      const next = doc.querySelector(
        `[data-n0-id='${CSS.escape(nodeId)}']`,
      ) as HTMLElement | null;
      if (next) {
        next.setAttribute(VISUAL_EDIT_SELECTED_ATTR, "true");
      }
    } catch (error) {
      console.warn(
        "[visual-edit] Unable to mark selected node in iframe:",
        error,
      );
    }
  };

  const applyVisualEditDecorations = () => {
    if (!isVisualEditEnabled) {
      removeVisualEditDecorations();
      return;
    }

    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;

      if (!doc.getElementById(VISUAL_EDIT_STYLE_ID)) {
        const styleEl = doc.createElement("style");
        styleEl.id = VISUAL_EDIT_STYLE_ID;
        styleEl.textContent = `
          [data-n0-id] {
            outline: 1px dashed rgba(67, 82, 96, 0.5) !important;
            outline-offset: 1px !important;
            position: relative !important;
            cursor: pointer !important;
          }
          [data-n0-id]::after {
            content: attr(data-n0-id);
            position: absolute;
            top: -18px;
            left: 0;
            max-width: 220px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            padding: 1px 6px;
            border-radius: 4px;
            background: rgba(25, 32, 40, 0.9);
            color: #FFFFFF;
            font: 10px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            z-index: 2147483647;
            pointer-events: none;
          }
          [${VISUAL_EDIT_SELECTED_ATTR}='true'] {
            outline: 2px solid #1D4ED8 !important;
            box-shadow: 0 0 0 2px rgba(147, 197, 253, 0.45) !important;
          }
        `;
        doc.head.appendChild(styleEl);
      }

      markSelectedElement(getSelectedNodeId());
    } catch (error) {
      console.warn("[visual-edit] Unable to apply iframe decorations:", error);
    }
  };

  const rebindSelectionHandlers = () => {
    if (detachClickHandlerRef.current) {
      detachClickHandlerRef.current();
      detachClickHandlerRef.current = null;
    }

    if (messageHandlerRef.current) {
      window.removeEventListener("message", messageHandlerRef.current);
      messageHandlerRef.current = undefined;
    }

    if (!isVisualEditEnabled) {
      return;
    }

    // Direct DOM click binding is intentionally disabled in overlay edit mode.
    // Selection should come only from boxed hit-test responses.

    // Always attach postMessage fallback; works even without contentDocument access.
    const isSourceInIframeTree = (
      root: Window | null,
      source: MessageEventSource | null,
      depth = 0,
    ): boolean => {
      if (!root || !source) return false;
      if (root === source) return true;
      if (depth > 5) return false;

      try {
        const frames = root.frames;
        for (let i = 0; i < frames.length; i += 1) {
          if (isSourceInIframeTree(frames[i], source, depth + 1)) {
            return true;
          }
        }
      } catch {
        // Ignore cross-origin frame traversal errors and continue.
      }

      return false;
    };

    const parsePreviewClickMessage = (
      raw: unknown,
    ): {
      type?: string;
      nodeId?: string;
      node_id?: string;
      fingerprint?: string;
      tagName?: string;
      rect?: PreviewRect | null;
      editable?: boolean;
      nonEditableReason?: string;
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
    } | null => {
      if (!raw) return null;
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw) as {
            type?: string;
            nodeId?: string;
            node_id?: string;
            fingerprint?: string;
            tagName?: string;
            rect?: PreviewRect | null;
            editable?: boolean;
            nonEditableReason?: string;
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
          };
        } catch {
          return null;
        }
      }
      if (typeof raw === "object") {
        return raw as {
          type?: string;
          nodeId?: string;
          node_id?: string;
          fingerprint?: string;
          tagName?: string;
          rect?: PreviewRect | null;
          editable?: boolean;
          nonEditableReason?: string;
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
        };
      }
      return null;
    };

    messageHandlerRef.current = (event: MessageEvent) => {
      const rootWindow = iframeRef.current?.contentWindow ?? null;
      if (!isSourceInIframeTree(rootWindow, event.source)) {
        return;
      }

      const payload = parsePreviewClickMessage(event.data);
      if (!payload) return;

      const eventType = payload.type ?? "";
      if (eventType === "hover-result") {
        if (!payload.rect) {
          clearHoverBox();
          return;
        }
        setHoverBox(
          toViewportHighlight(payload.rect, payload.tagName, payload.editable),
        );
        return;
      }

      if (eventType === "hit-test-result") {
        if (!payload.rect) {
          setSelectedBox(null);
          setSelectedNodeId(null);
          return;
        }
        const hitNodeId =
          payload.nodeId ??
          payload.node_id ??
          (payload.fingerprint
            ? resolveNodeIdFromFingerprint(payload.fingerprint)
            : null);
        const editability = hitNodeId
          ? getVisualNodeEditability(hitNodeId)
          : { editable: payload.editable !== false };
        const isEditable = payload.editable !== false && editability.editable;

        const nextSelected = toViewportHighlight(
          payload.rect,
          payload.tagName,
          isEditable,
        );
        setSelectedBox(nextSelected);
        if (!isEditable) {
          setSelectedNodeId(null);
          const now = Date.now();
          if (now - lastNonEditableNoticeAtRef.current > 1200) {
            notify.error(
              editability.reason ||
                payload.nonEditableReason ||
                nonEditableHint,
            );
            lastNonEditableNoticeAtRef.current = now;
          }
          return;
        }
        const iframeViewportWidth =
          iframeRef.current?.clientWidth ||
          iframeRef.current?.getBoundingClientRect().width ||
          1;
        const hitCenterX = payload.rect.left + payload.rect.width / 2;
        const preferredSide =
          hitCenterX < iframeViewportWidth / 2 ? "right" : "left";
        window.dispatchEvent(
          new CustomEvent("n0:visual-panel-side", {
            detail: { side: preferredSide },
          }),
        );
        if (hitNodeId) {
          setSelectedNodeId(hitNodeId);
          const domSnapshot = readStyleSnapshotFromIframe(hitNodeId);
          window.dispatchEvent(
            new CustomEvent("n0:visual-selected-style", {
              detail: {
                nodeId: hitNodeId,
                styleSnapshot: domSnapshot
                  ? {
                      color: domSnapshot.color,
                      backgroundColor: domSnapshot.backgroundColor,
                      fontSize: domSnapshot.fontSize,
                      fontWeight: domSnapshot.fontWeight,
                      paddingTop: domSnapshot.paddingTop,
                      paddingRight: domSnapshot.paddingRight,
                      paddingBottom: domSnapshot.paddingBottom,
                      paddingLeft: domSnapshot.paddingLeft,
                      marginTop: domSnapshot.marginTop,
                      marginRight: domSnapshot.marginRight,
                      marginBottom: domSnapshot.marginBottom,
                      marginLeft: domSnapshot.marginLeft,
                    }
                  : (payload.styleSnapshot ?? {}),
                textContent:
                  domSnapshot?.textContent ?? payload.textContent ?? "",
              },
            }),
          );
        } else {
          setSelectedNodeId(null);
          const now = Date.now();
          if (now - lastUnmappedNoticeAtRef.current > 1200) {
            notify.error(
              "Element detected, but it could not be mapped to source. Try selecting a parent element.",
            );
            lastUnmappedNoticeAtRef.current = now;
          }
        }
        return;
      }

      const isPreviewClickType =
        eventType === "n0.preview.click" ||
        eventType === "n0:preview:click" ||
        eventType === "preview.click";

      if (!isPreviewClickType) {
        return;
      }

      const nodeId =
        payload.nodeId ??
        payload.node_id ??
        (payload.fingerprint
          ? resolveNodeIdFromFingerprint(payload.fingerprint)
          : null);
      const editability = nodeId
        ? getVisualNodeEditability(nodeId)
        : { editable: payload.editable !== false };
      const isEditable = payload.editable !== false && editability.editable;
      if (!isEditable) {
        setSelectedNodeId(null);
        const now = Date.now();
        if (now - lastNonEditableNoticeAtRef.current > 1200) {
          notify.error(
            editability.reason || payload.nonEditableReason || nonEditableHint,
          );
          lastNonEditableNoticeAtRef.current = now;
        }
        return;
      }
      if (nodeId) {
        setSelectedNodeId(nodeId);
      }
    };
    window.addEventListener("message", messageHandlerRef.current);
  };

  const clearHoverBox = () => {
    setHoverBox(null);
  };

  const toViewportHighlight = (
    rect: PreviewRect,
    tagName?: string | null,
    editable = true,
  ): HighlightBox | null => {
    const iframeRect = iframeRef.current?.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    const iframeEl = iframeRef.current;
    if (!iframeRect || !containerRect) return null;
    const iframeViewportWidth = iframeEl?.clientWidth || iframeRect.width || 1;
    const iframeViewportHeight =
      iframeEl?.clientHeight || iframeRect.height || 1;
    const scaleX = iframeRect.width / iframeViewportWidth;
    const scaleY = iframeRect.height / iframeViewportHeight;
    return {
      left: iframeRect.left - containerRect.left + rect.left * scaleX,
      top: iframeRect.top - containerRect.top + rect.top * scaleY,
      width: rect.width * scaleX,
      height: rect.height * scaleY,
      tagName: (tagName || "element").toLowerCase(),
      editable,
    };
  };

  const readStyleSnapshotFromIframe = (
    nodeId: string,
  ): {
    color: string;
    backgroundColor: string;
    fontSize: string;
    fontWeight: string;
    paddingTop: string;
    paddingRight: string;
    paddingBottom: string;
    paddingLeft: string;
    marginTop: string;
    marginRight: string;
    marginBottom: string;
    marginLeft: string;
    textContent: string;
  } | null => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return null;
      const el = doc.querySelector(
        `[data-n0-id='${CSS.escape(nodeId)}']`,
      ) as HTMLElement | null;
      if (!el) return null;
      const computed = doc.defaultView?.getComputedStyle(el);
      if (!computed) return null;

      return {
        color: computed.color || "",
        backgroundColor: computed.backgroundColor || "",
        fontSize: computed.fontSize || "",
        fontWeight: computed.fontWeight || "",
        paddingTop: computed.paddingTop || "",
        paddingRight: computed.paddingRight || "",
        paddingBottom: computed.paddingBottom || "",
        paddingLeft: computed.paddingLeft || "",
        marginTop: computed.marginTop || "",
        marginRight: computed.marginRight || "",
        marginBottom: computed.marginBottom || "",
        marginLeft: computed.marginLeft || "",
        textContent: (el.textContent || "").trim(),
      };
    } catch {
      return null;
    }
  };

  const postVisualModeMessage = (
    mode: "visual-hover" | "visual-edit",
    x: number,
    y: number,
  ) => {
    iframeRef.current?.contentWindow?.postMessage({ mode, x, y }, "*");
  };

  useEffect(() => {
    // Reset state when URL changes
    setError(false);
    setLoadTimeout(false);
    setLoading(true);
    retryKeyRef.current += 1;

    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set timeout to detect if iframe doesn't load within 10 seconds
    timeoutRef.current = setTimeout(() => {
      setLoadTimeout(true);
      setLoading(false);
    }, 10000);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (detachClickHandlerRef.current) {
        detachClickHandlerRef.current();
        detachClickHandlerRef.current = null;
      }
      if (messageHandlerRef.current) {
        window.removeEventListener("message", messageHandlerRef.current);
        messageHandlerRef.current = undefined;
      }
      removeVisualEditDecorations();
      clearHoverBox();
      setSelectedBox(null);
    };
  }, [url]);

  useEffect(() => {
    applyVisualEditDecorations();
    rebindSelectionHandlers();

    if (!isVisualEditEnabled) {
      setSelectedNodeId(null);
      clearHoverBox();
      setSelectedBox(null);
      return;
    }

    // Reset stale selection; panel should open only after a valid boxed click.
    setSelectedNodeId(null);
    clearHoverBox();
    setSelectedBox(null);

    return onSelectedNodeChange((nodeId) => {
      markSelectedElement(nodeId);
    });
  }, [isVisualEditEnabled]);

  const handleLoad = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setLoading(false);
    setLoadTimeout(false);
    setError(false);

    if (hideInnerScrollbars) {
      try {
        const doc = iframeRef.current?.contentDocument;
        if (doc && !doc.getElementById(PREVIEW_SCROLLBAR_STYLE_ID)) {
          const styleEl = doc.createElement("style");
          styleEl.id = PREVIEW_SCROLLBAR_STYLE_ID;
          styleEl.textContent = `
            html, body {
              overflow: auto !important;
              overflow-x: hidden !important;
              scrollbar-width: none !important;
              -ms-overflow-style: none !important;
              scrollbar-gutter: auto !important;
            }
            * {
              scrollbar-width: none !important;
              -ms-overflow-style: none !important;
            }
            html::-webkit-scrollbar,
            body::-webkit-scrollbar,
            *::-webkit-scrollbar,
            *::-webkit-scrollbar-track,
            *::-webkit-scrollbar-thumb,
            *::-webkit-scrollbar-corner,
            *::-webkit-scrollbar-button {
              width: 0 !important;
              height: 0 !important;
              display: none !important;
              background: transparent !important;
              -webkit-appearance: none !important;
              appearance: none !important;
            }
          `;
          (doc.head || doc.documentElement).appendChild(styleEl);
        }
      } catch {
        // If iframe document cannot be accessed (e.g. cross-origin), skip silently.
      }
    }

    applyVisualEditDecorations();
    rebindSelectionHandlers();
  };

  const handleError = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setError(true);
    setLoading(false);
  };

  const handleRetry = () => {
    setError(false);
    setLoadTimeout(false);
    setLoading(true);
    retryKeyRef.current += 1;

    // Force iframe reload by changing key
    if (iframeRef.current) {
      iframeRef.current.src = url;
    }
  };

  const handleOverlayMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isVisualEditEnabled) return;
    const now = Date.now();
    if (now - hoverThrottleRef.current < 30) return;
    hoverThrottleRef.current = now;
    const iframeRect = iframeRef.current?.getBoundingClientRect();
    const iframeEl = iframeRef.current;
    if (!iframeRect || !iframeEl) return;
    const scaleX =
      iframeRect.width / (iframeEl.clientWidth || iframeRect.width || 1);
    const scaleY =
      iframeRect.height / (iframeEl.clientHeight || iframeRect.height || 1);
    postVisualModeMessage(
      "visual-hover",
      (event.clientX - iframeRect.left) / scaleX,
      (event.clientY - iframeRect.top) / scaleY,
    );
  };

  const handleOverlayMouseLeave = () => {
    clearHoverBox();
  };

  const handleOverlayClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isVisualEditEnabled) return;
    event.preventDefault();
    const iframeRect = iframeRef.current?.getBoundingClientRect();
    const iframeEl = iframeRef.current;
    if (!iframeRect || !iframeEl) return;
    const scaleX =
      iframeRect.width / (iframeEl.clientWidth || iframeRect.width || 1);
    const scaleY =
      iframeRect.height / (iframeEl.clientHeight || iframeRect.height || 1);
    postVisualModeMessage(
      "visual-edit",
      (event.clientX - iframeRect.left) / scaleX,
      (event.clientY - iframeRect.top) / scaleY,
    );
  };

  if (error || loadTimeout) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[var(--n0-bg-soft-2)] p-4">
        <AlertCircle className="w-8 h-8 text-[var(--n0-text-secondary)] mb-2" />
        <p className="text-sm text-[var(--n0-text-secondary)] text-center mb-2">
          {error
            ? "Failed to load preview. The app may have errors."
            : "Preview is taking too long to load."}
        </p>
        <button
          onClick={handleRetry}
          className="mt-2 px-3 py-1.5 text-xs bg-[#435260] text-white rounded-lg hover:bg-[#2B3947] transition-colors flex items-center gap-1.5"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--n0-bg-soft-2)] z-10">
          <div className="text-sm text-[var(--n0-text-secondary)]">
            Loading preview...
          </div>
        </div>
      )}
      <div className="absolute inset-0 overflow-hidden bg-white">
        <iframe
          key={`${url}-${retryKeyRef?.current}`}
          ref={iframeRef}
          src={url}
          className={cn(
            "border-0 absolute top-0 left-0 bottom-0 h-full",
            hideInnerScrollbars ? "" : "right-0 w-full",
            className,
          )}
          style={
            hideInnerScrollbars
              ? {
                  ...style,
                  width: `calc(100% + ${SCROLLBAR_GUTTER_PX}px)`,
                }
              : style
          }
          title={title}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
          onLoad={handleLoad}
          onError={handleError}
        />
      </div>
      <div
        className={cn(
          "absolute inset-0 z-10 bg-transparent",
          isVisualEditEnabled
            ? "pointer-events-auto cursor-crosshair"
            : "pointer-events-none",
        )}
        onMouseMove={handleOverlayMouseMove}
        onMouseLeave={handleOverlayMouseLeave}
        onClick={handleOverlayClick}
      />
      {hoverBox ? (
        <div
          className={cn(
            "pointer-events-none absolute z-30 border-2",
            hoverBox.editable
              ? "border-blue-500"
              : "border-red-500 border-dashed",
          )}
          style={{
            left: hoverBox.left,
            top: hoverBox.top,
            width: hoverBox.width,
            height: hoverBox.height,
          }}
        >
          <div
            className={cn(
              "absolute -top-6 left-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-white",
              hoverBox.editable ? "bg-blue-500" : "bg-red-500",
            )}
          >
            {hoverBox.editable
              ? hoverBox.tagName
              : `${hoverBox.tagName} dynamic - use chat`}
          </div>
        </div>
      ) : null}
      {selectedBox ? (
        <div
          className={cn(
            "pointer-events-none absolute z-30 border-2",
            selectedBox.editable
              ? "border-orange-500"
              : "border-red-500 border-dashed",
          )}
          style={{
            left: selectedBox.left,
            top: selectedBox.top,
            width: selectedBox.width,
            height: selectedBox.height,
          }}
        >
          <div
            className={cn(
              "absolute -top-6 left-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-white",
              selectedBox.editable ? "bg-orange-500" : "bg-red-500",
            )}
          >
            {selectedBox.editable
              ? `${selectedBox.tagName} ${Math.round(
                  selectedBox.width,
                )}x${Math.round(selectedBox.height)}`
              : `${selectedBox.tagName} dynamic - use chat`}
          </div>
          {selectedBox.editable ? (
            <>
              <span className="absolute -left-1 -top-1 h-2 w-2 rounded-sm bg-orange-500" />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-sm bg-orange-500" />
              <span className="absolute -bottom-1 -left-1 h-2 w-2 rounded-sm bg-orange-500" />
              <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-sm bg-orange-500" />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// No inline animations - transitions handled by parent component

// Mobile Frame - iPhone-like design with realistic bezels
export function MobileFrame({
  url,
  className,
  isVisualEditEnabled = false,
}: DeviceFrameProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-center   w-full h-full overflow-hidden",
        className,
      )}
      style={{ background: "transparent" }}
    >
      <div className="relative mx-auto origin-center scale-80 md:scale-75">
        {/* Phone Frame */}
        <div
          className="relative rounded-[3rem] p-2 shadow-2xl"
          style={{
            background: "linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%)",
            boxShadow:
              "0 20px 60px rgba(0, 0, 0, 0.3), inset 0 0 0 1px rgba(255, 255, 255, 0.1)",
          }}
        >
          {/* Notch */}
          <div
            className="absolute top-2 left-1/2 -translate-x-1/2 w-32 h-6 rounded-b-full z-10"
            style={{ background: "#1a1a1a" }}
          />

          {/* Screen */}
          <div className="relative rounded-[2.5rem] overflow-hidden bg-black">
            {/* Status Bar */}
            <div className="absolute top-0 left-0 right-0 h-12 bg-black z-20 flex items-center justify-between px-6 pt-2">
              <div className="text-white text-xs font-semibold">10:59</div>
              <div className="flex items-center gap-1">
                <div className="w-4 h-2 border border-white rounded-sm">
                  <div className="w-3 h-1.5 bg-white rounded-sm m-0.5" />
                </div>
                <div className="w-1 h-1 bg-white rounded-full" />
              </div>
            </div>

            {/* Iframe Content */}
            <div className="relative h-[812px] w-[375px] overflow-hidden bg-white">
              <SafeIframe
                url={url}
                className="absolute left-0 right-0 bottom-0 w-full border-0"
                style={{
                  top: "48px",
                  height: "calc(100% - 48px)",
                }}
                title="Mobile Preview"
                isVisualEditEnabled={isVisualEditEnabled}
                hideInnerScrollbars
              />
            </div>
          </div>

          {/* Home Indicator */}
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2 w-32 h-1 rounded-full z-10"
            style={{ background: "rgba(255, 255, 255, 0.3)" }}
          />
        </div>
      </div>
    </div>
  );
}

const TABLET_SCREEN_WIDTH = 640;
const TABLET_SCREEN_HEIGHT = 820;
const TABLET_BEZEL_PADDING = 24;
const TABLET_FRAME_WIDTH = TABLET_SCREEN_WIDTH + TABLET_BEZEL_PADDING;
const TABLET_FRAME_HEIGHT = TABLET_SCREEN_HEIGHT + TABLET_BEZEL_PADDING;

// Tablet Frame - iPad-like design
export function TabletFrame({
  url,
  className,
  isVisualEditEnabled = false,
}: DeviceFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.88);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateScale = () => {
      const { width, height } = container.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;

      const padding = 8;
      const scaleX = (width - padding) / TABLET_FRAME_WIDTH;
      const scaleY = ((height - padding) / TABLET_FRAME_HEIGHT) * 0.96;
      const nextScale = Math.min(scaleX, scaleY, 1);
      setScale(Math.max(0.55, nextScale));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "flex items-center justify-center w-full h-full overflow-hidden",
        className,
      )}
      style={{ background: "transparent" }}
    >
      <div
        className="relative mx-auto origin-center"
        style={{ transform: `scale(${scale})` }}
      >
        {/* Tablet Frame */}
        <div
          className="relative rounded-[2rem] p-3 shadow-2xl"
          style={{
            background: "linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%)",
            boxShadow:
              "0 30px 80px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(255, 255, 255, 0.1)",
          }}
        >
          {/* Screen */}
          <div className="relative rounded-[1.5rem] overflow-hidden bg-black">
            {/* Status Bar */}
            <div className="absolute top-0 left-0 right-0 h-8 bg-black z-20 flex items-center justify-between px-6 pt-1">
              <div className="text-white text-xs font-semibold">10:59</div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-3 border border-white rounded-sm">
                  <div className="w-4 h-2 bg-white rounded-sm m-0.5" />
                </div>
                <div className="w-1.5 h-1.5 bg-white rounded-full" />
              </div>
            </div>

            {/* Iframe Content */}
            <div className="relative h-[820px] w-[640px] overflow-hidden bg-white">
              <SafeIframe
                url={url}
                className="absolute left-0 right-0 bottom-0 w-full border-0"
                style={{
                  top: "32px",
                  height: "calc(100% - 32px)",
                }}
                title="Tablet Preview"
                isVisualEditEnabled={isVisualEditEnabled}
                hideInnerScrollbars
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
