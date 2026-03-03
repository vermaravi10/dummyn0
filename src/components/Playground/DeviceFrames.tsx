"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { attachPreviewClickHandler, setSelectedNodeId } from "@/ast/visual-edit";

interface DeviceFrameProps {
  url: string;
  className?: string;
}

// Shared iframe component with error handling
export function SafeIframe({
  url,
  className,
  title,
  style,
}: {
  url: string;
  className?: string;
  title: string;
  style?: React.CSSProperties;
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
    };
  }, [url]);

  const handleLoad = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setLoading(false);
    setLoadTimeout(false);
    setError(false);
    if (detachClickHandlerRef.current) {
      detachClickHandlerRef.current();
    }
    detachClickHandlerRef.current = attachPreviewClickHandler(
      iframeRef.current,
      setSelectedNodeId
    );
    if (messageHandlerRef.current) {
      window.removeEventListener("message", messageHandlerRef.current);
    }
    messageHandlerRef.current = (event: MessageEvent) => {
      console.log("[preview] message received", {
        origin: event.origin,
        data: event.data,
      });
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }
      const payload = event.data as { type?: string; nodeId?: string } | null;
      if (!payload || payload.type !== "n0.preview.click") {
        return;
      }
      if (payload.nodeId) {
        console.log("[preview] selected node", payload.nodeId);
        setSelectedNodeId(payload.nodeId);
      }
    };
    window.addEventListener("message", messageHandlerRef.current);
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
export function MobileFrame({ url, className }: DeviceFrameProps) {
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
export function TabletFrame({ url, className }: DeviceFrameProps) {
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
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
