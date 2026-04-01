"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import {
  attachPreviewClickHandler,
  getSelectedNodeId,
  onSelectedNodeChange,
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
}: {
  url: string;
  className?: string;
  title: string;
  style?: React.CSSProperties;
  isVisualEditEnabled?: boolean;
}) {
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadTimeout, setLoadTimeout] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const retryKeyRef = useRef(0);
  const detachClickHandlerRef = useRef<(() => void) | null>(null);
  const messageHandlerRef = useRef<
    ((event: MessageEvent) => void) | undefined
  >(undefined);

  const VISUAL_EDIT_STYLE_ID = "n0-visual-edit-overlay-style";
  const VISUAL_EDIT_SELECTED_ATTR = "data-n0-selected";

  const removeVisualEditDecorations = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const styleTag = doc.getElementById(VISUAL_EDIT_STYLE_ID);
      if (styleTag) {
        styleTag.remove();
      }
      const selectedEl = doc.querySelector(
        `[${VISUAL_EDIT_SELECTED_ATTR}='true']`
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
        `[${VISUAL_EDIT_SELECTED_ATTR}='true']`
      ) as HTMLElement | null;
      if (prev) {
        prev.removeAttribute(VISUAL_EDIT_SELECTED_ATTR);
      }
      if (!nodeId) return;
      const next = doc.querySelector(
        `[data-n0-id='${CSS.escape(nodeId)}']`
      ) as HTMLElement | null;
      if (next) {
        next.setAttribute(VISUAL_EDIT_SELECTED_ATTR, "true");
      }
    } catch (error) {
      console.warn("[visual-edit] Unable to mark selected node in iframe:", error);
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

    // Attach direct DOM click handler only when same-origin document access exists.
    if (iframeRef.current?.contentDocument) {
      detachClickHandlerRef.current = attachPreviewClickHandler(
        iframeRef.current,
        setSelectedNodeId
      );
    }

    // Always attach postMessage fallback; works even without contentDocument access.
    messageHandlerRef.current = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }
      const payload = event.data as { type?: string; nodeId?: string } | null;
      if (!payload || payload.type !== "n0.preview.click") {
        return;
      }
      if (payload.nodeId) {
        setSelectedNodeId(payload.nodeId);
      }
    };
    window.addEventListener("message", messageHandlerRef.current);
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
    };
  }, [url]);

  useEffect(() => {
    applyVisualEditDecorations();
    rebindSelectionHandlers();

    if (!isVisualEditEnabled) {
      return;
    }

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

  if (error || loadTimeout) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#F8FAFC] p-4">
        <AlertCircle className="w-8 h-8 text-[#6A6E72] mb-2" />
        <p className="text-sm text-[#6A6E72] text-center mb-2">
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
    <div className="relative w-full h-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F8FAFC] z-10">
          <div className="text-sm text-[#6A6E72]">Loading preview...</div>
        </div>
      )}
      <iframe
        key={`${url}-${retryKeyRef?.current}`}
        ref={iframeRef}
        src={url}
        className={cn("w-full h-full border-0", className)}
        style={style}
        title={title}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        onLoad={handleLoad}
        onError={handleError}
      />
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
        className
      )}
      style={{
        background: "#F8FAFC",
      }}
    >
      <div className="relative scale-80 md:scale-75">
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
            <div className="w-[375px] h-[812px] relative">
              <SafeIframe
                url={url}
                className="absolute inset-0 w-full h-full border-0"
                style={{ marginTop: "48px" }}
                title="Mobile Preview"
                isVisualEditEnabled={isVisualEditEnabled}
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

// Tablet Frame - iPad-like design
export function TabletFrame({
  url,
  className,
  isVisualEditEnabled = false,
}: DeviceFrameProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-center p-6 md:p-12 w-full h-full overflow-hidden",
        className
      )}
      style={{
        background: "#F8FAFC",
      }}
    >
      <div className="relative scale-50 md:scale-58 lg:scale-60">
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
            <div className="w-[768px] h-[1024px] relative">
              <SafeIframe
                url={url}
                className="absolute inset-0 w-full h-full border-0"
                style={{ marginTop: "32px" }}
                title="Tablet Preview"
                isVisualEditEnabled={isVisualEditEnabled}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
