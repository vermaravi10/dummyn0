// "use client";

// import {
//   usePlaygroundStore,
//   EditTimelineEntry,
// } from "@/stores/playground-store";
// import {
//   CheckCircle,
//   ChevronDown,
//   ChevronUp,
//   Edit,
//   FileText,
//   Shield,
//   SquareDashedBottomCode,
// } from "lucide-react";
// import dynamic from "next/dynamic";
// import { useEffect, useRef, useState } from "react";

// // Dynamic import Monaco to avoid SSR issues
// const Editor = dynamic(
//   () => import("@monaco-editor/react").then((mod) => mod.Editor),
//   {
//     ssr: false,
//     loading: () => (
//       <div className="flex items-center justify-center h-[120px] bg-[#1E1E1E]">
//         <div className="text-[#9CA3AF] text-sm">Loading editor...</div>
//       </div>
//     ),
//   }
// );

// // Simple time formatter
// const formatTimeAgo = (timestamp: number): string => {
//   const seconds = Math.floor((Date.now() - timestamp) / 1000);
//   if (seconds < 60) return `${seconds}s ago`;
//   const minutes = Math.floor(seconds / 60);
//   if (minutes < 60) return `${minutes}m ${seconds % 60}s ago`;
//   const hours = Math.floor(minutes / 60);
//   return `${hours}h ${minutes % 60}m ago`;
// };

// // Get Monaco language from file extension
// function getMonacoLanguage(path: string): string {
//   const ext = path.split(".").pop()?.toLowerCase() || "";
//   const languageMap: Record<string, string> = {
//     ts: "typescript",
//     tsx: "typescript",
//     js: "javascript",
//     jsx: "javascript",
//     json: "json",
//     css: "css",
//     scss: "scss",
//     html: "html",
//     sql: "sql",
//     md: "markdown",
//     yaml: "yaml",
//     yml: "yaml",
//     xml: "xml",
//   };
//   return languageMap[ext] || "plaintext";
// }

// // Helper functions for timeline entries
// function getIcon(type: string) {
//   switch (type) {
//     case "read":
//       return <FileText className="w-4 h-4" />;
//     case "start":
//       return <Edit className="w-4 h-4" />;
//     case "end":
//       return <CheckCircle className="w-4 h-4" />;
//     case "security_check":
//       return <Shield className="w-4 h-4" />;
//     default:
//       return <FileText className="w-4 h-4" />;
//   }
// }

// function getLabel(entry: EditTimelineEntry) {
//   switch (entry.type) {
//     case "read":
//       return "Read";
//     case "start":
//       return "Editing";
//     case "end":
//       return "Edited";
//     case "security_check":
//       return "Security Check";
//     default:
//       return entry.type;
//   }
// }

// function getFileName(path: string) {
//   return path.split("/").pop() || path;
// }

// // Typing animation component for code using Monaco Editor
// function TypingCode({
//   content,
//   filePath,
// }: {
//   content: string;
//   filePath: string;
// }) {
//   if (!filePath || typeof content !== "string") {
//     return null;
//   }

//   const [displayedContent, setDisplayedContent] = useState("");
//   const contentRef = useRef<string>("");
//   const editorRef = useRef<any>(null);

//   useEffect(() => {
//     if (!content) {
//       setDisplayedContent("");
//       contentRef.current = "";
//       return;
//     }

//     // Show content immediately - no animation
//     setDisplayedContent(content);
//     contentRef.current = content;
//   }, [content]);

//   const codeToDisplay = displayedContent || content || "";

//   return (
//     <div
//       className="mt-3 bg-white border border-[#E3ECF5] rounded-lg overflow-hidden relative"
//       style={{ pointerEvents: "none", userSelect: "none" }}
//       onMouseDown={(e) => e.preventDefault()}
//       onMouseMove={(e) => e.preventDefault()}
//       onWheel={(e) => e.preventDefault()}
//     >
//       {/* Gradient blur overlay from top to bottom - always visible */}
//       {codeToDisplay && (
//         <div
//           className="absolute inset-0 pointer-events-none z-10"
//           style={{
//             background:
//               "linear-gradient(to bottom, transparent 0%, rgba(255,255,255,0.15) 40%, rgba(255,255,255,0.5) 70%, rgba(255,255,255,0.85) 100%)",
//             backdropFilter: "blur(0.5px)",
//             WebkitBackdropFilter: "blur(0.5px)",
//           }}
//         />
//       )}

//       <div>
//         <Editor
//           height="120px"
//           language={getMonacoLanguage(filePath)}
//           value={codeToDisplay}
//           theme="vs"
//           beforeMount={(monaco: any) => {
//             // Customize light theme to match design
//             monaco.editor.defineTheme("custom-light", {
//               base: "vs",
//               inherit: true,
//               rules: [],
//               colors: {
//                 "editor.background": "#FFFFFF",
//                 "editor.foreground": "#192028",
//                 "editorLineNumber.foreground": "#9CA3AF",
//                 "editorLineNumber.activeForeground": "#192028",
//                 "editor.selectionBackground": "#E3ECF5",
//                 "editor.lineHighlightBackground": "#F7F9FF",
//                 "editorCursor.foreground": "#192028",
//               },
//             });
//           }}
//           onMount={(editor: any) => {
//             editorRef.current = editor;
//             // Apply custom light theme
//             const monaco = (window as any).monaco;
//             if (monaco) {
//               monaco.editor.setTheme("custom-light");
//             }

//             // Disable all interactions and scrolling
//             editor.updateOptions({
//               readOnly: true,
//               domReadOnly: true,
//             });

//             // Disable mouse events
//             const domNode = editor.getDomNode();
//             if (domNode) {
//               // Prevent all pointer events
//               domNode.style.pointerEvents = "none";
//               domNode.style.userSelect = "none";
//               domNode.style.cursor = "default";

//               // Disable scroll on the editor container
//               const editorContainer = domNode.querySelector(".monaco-editor");
//               if (editorContainer) {
//                 (editorContainer as HTMLElement).style.overflow = "hidden";
//                 (editorContainer as HTMLElement).style.pointerEvents = "none";
//               }

//               // Disable scroll on scrollable elements
//               const scrollableElements = domNode.querySelectorAll(
//                 ".monaco-scrollable-element"
//               );
//               scrollableElements.forEach((el: HTMLElement) => {
//                 el.style.overflow = "hidden";
//                 el.style.pointerEvents = "none";
//               });
//             }
//           }}
//           options={{
//             readOnly: true,
//             minimap: { enabled: false },
//             fontSize: 13,
//             lineNumbers: "off",
//             scrollBeyondLastLine: false,
//             automaticLayout: true,
//             wordWrap: "on",
//             folding: false,
//             lineDecorationsWidth: 0,
//             renderLineHighlight: "none",
//             scrollbar: {
//               vertical: "hidden",
//               horizontal: "hidden",
//               verticalScrollbarSize: 0,
//               horizontalScrollbarSize: 0,
//               useShadows: false,
//               alwaysConsumeMouseWheel: false,
//             },
//             cursorBlinking: "solid",
//             cursorStyle: "line",
//             padding: { top: 12, bottom: 12 },
//             domReadOnly: true,
//             contextmenu: false,
//             links: false,
//             mouseWheelZoom: false,
//             quickSuggestions: false,
//             suggestOnTriggerCharacters: false,
//             acceptSuggestionOnEnter: "off",
//             tabCompletion: "off",
//             wordBasedSuggestions: "off",
//             mouseStyle: "default",
//             disableLayerHinting: true,
//           }}
//         />
//       </div>
//     </div>
//   );
// }

// export function EditTimeline() {
//   const { editTimeline, isEditTimelineOpen, toggleEditTimeline } =
//     usePlaygroundStore();
//   console.log("🚀 ~ EditTimeline ~ editTimeline:", editTimeline);

//   // Add CSS animations for typing effects (run once)
//   useEffect(() => {
//     const styleId = "typing-animations-style";
//     if (!document.getElementById(styleId)) {
//       const style = document.createElement("style");
//       style.id = styleId;
//       style.textContent = `
//         @keyframes fadeInOut {
//           0% {
//             opacity: 0.3;
//           }
//           100% {
//             opacity: 0.6;
//           }
//         }

//         @keyframes pulse {
//           0%, 100% {
//             opacity: 0.5;
//           }
//           50% {
//             opacity: 1;
//           }
//         }

//         @keyframes shimmer {
//           0% {
//             background-position: -1000px 0;
//           }
//           100% {
//             background-position: 1000px 0;
//           }
//         }
//       `;
//       document.head.appendChild(style);
//     }
//   }, []);
//   console.log("🚀 ~ EditTimeline ~ editTimeline:", editTimeline);

//   if (editTimeline.length === 0) return null;

//   return (
//     <div className="mb-4 bg-white rounded-lg border border-[#E3ECF5]">
//       {/* Header */}
//       <button
//         onClick={toggleEditTimeline}
//         className="w-full flex items-center justify-between p-3 border-b border-[#E3ECF5] hover:bg-[#F4F6F9] transition-colors"
//       >
//         <div className="flex items-center gap-2">
//           <SquareDashedBottomCode className="w-4 h-4 text-[#6A6E72]" />
//           <span className="text-sm font-bold text-[#192028]">
//             {editTimeline?.length} Edit Made
//           </span>
//         </div>
//         <div className="flex items-center gap-2">
//           <span className="text-xs font-bold text-[#6A6E72]">
//             {isEditTimelineOpen ? "Hide" : "Show all"}
//           </span>
//           {isEditTimelineOpen ? (
//             <ChevronUp className="w-4 h-4 text-[#6A6E72]" />
//           ) : (
//             <ChevronDown className="w-4 h-4 text-[#6A6E72]" />
//           )}
//         </div>
//       </button>

//       {/* Timeline Entries */}
//       {isEditTimelineOpen && (
//         <EditTimelineContent editTimeline={editTimeline} />
//       )}
//     </div>
//   );
// }

// // Separate component for timeline content to handle scroll behavior
// function EditTimelineContent({
//   editTimeline,
// }: {
//   editTimeline: EditTimelineEntry[];
// }) {
//   const scrollContainerRef = useRef<HTMLDivElement>(null);

//   // Auto-scroll to bottom when new entries are added
//   // Uses requestAnimationFrame to ensure DOM has updated before scrolling
//   useEffect(() => {
//     if (scrollContainerRef.current) {
//       // Use requestAnimationFrame to ensure DOM has rendered
//       requestAnimationFrame(() => {
//         if (scrollContainerRef.current) {
//           scrollContainerRef.current.scrollTo({
//             top: scrollContainerRef.current.scrollHeight,
//             behavior: "smooth",
//           });
//         }
//       });
//     }
//   }, [editTimeline]);

//   return (
//     <div
//       ref={scrollContainerRef}
//       className="p-2 space-y-3 max-h-[300px] overflow-y-auto"
//     >
//       {editTimeline?.map((entry) => {
//         const isEditing = entry?.type === "start";
//         const isEdited = entry?.type === "end";

//         return (
//           <div key={entry?.id} className="space-y-2">
//             <div className="flex items-center gap-3 text-sm text-[#6A6E72]">
//               <div className="flex-shrink-0 text-[#435260]">
//                 {getIcon(entry?.type)}
//               </div>
//               <div className="flex-1 min-w-0">
//                 <span className="text-[#192028]">{getLabel(entry)}</span>
//                 <span className="ml-2 text-[#435260] rounded-md p-1 bg-[#E3ECF5] font-mono text-xs">
//                   {getFileName(entry?.path)}
//                 </span>
//               </div>
//               <div className="flex-shrink-0 text-xs text-[#9CA3AF]">
//                 {formatTimeAgo(entry?.timestamp)}
//               </div>
//             </div>

//             {/* Show code content ONLY when editing (start), not when edited (end) */}
//             {isEditing && (
//               <TypingCode
//                 content={entry?.content || ""}
//                 filePath={entry?.path || ""}
//               />
//             )}
//           </div>
//         );
//       })}
//     </div>
//   );
// }

"use client";

import {
  usePlaygroundStore,
  EditTimelineEntry,
} from "@/stores/playground-store";
import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Edit,
  FileText,
  Shield,
  SquareDashedBottomCode,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// Dynamic import Monaco to avoid SSR issues
const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-[120px] bg-[#1E1E1E]">
        <div className="text-[#9CA3AF] text-sm">Loading editor...</div>
      </div>
    ),
  }
);

// Simple time formatter
const formatTimeAgo = (timestamp: number): string => {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ago`;
};

// Get Monaco language from file extension
function getMonacoLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() || "";
  const languageMap: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    json: "json",
    css: "css",
    scss: "scss",
    html: "html",
    sql: "sql",
    md: "markdown",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
  };
  return languageMap[ext] || "plaintext";
}

// Helper functions for timeline entries
function getIcon(type: string) {
  switch (type) {
    case "read":
      return <FileText className="w-4 h-4" />;
    case "start":
      return <Edit className="w-4 h-4" />;
    case "end":
      return <CheckCircle className="w-4 h-4" />;
    case "security_check":
      return <Shield className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
}

function getLabel(entry: EditTimelineEntry) {
  switch (entry.type) {
    case "read":
      return "Read";
    case "start":
      return "Editing";
    case "end":
      return "Edited";
    case "security_check":
      return "Security Check";
    default:
      return entry.type;
  }
}

function getFileName(path: string) {
  return path.split("/").pop() || path;
}

// Typing animation component for code using Monaco Editor
function TypingCode({
  content,
  filePath,
}: {
  content: string;
  filePath: string;
}) {
  // All hooks must be at the top before any early returns
  const [displayedContent, setDisplayedContent] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);
  const monacoPathRef = useRef<string | null>(null);

  useEffect(() => {
    setDisplayedContent(content);
  }, [content]);

  // Initialize monacoPath once using ref
  if (!monacoPathRef.current) {
    const uuid =
      typeof globalThis !== "undefined" &&
      globalThis.crypto &&
      typeof globalThis.crypto.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `fallback-${Math.random().toString(16).slice(2)}-${Date.now()}`;
    monacoPathRef.current = `edit-timeline://${uuid}`;
  }
  const monacoPath = monacoPathRef.current;

  // 🔒 HARD GUARD — prevents Monaco crashes with Haiku
  // Early return AFTER hooks
  if (!filePath || typeof content !== "string") {
    return null;
  }

  const codeToDisplay = displayedContent || content;

  return (
    <div
      className="mt-3 bg-white border border-[#E3ECF5] rounded-lg overflow-hidden relative"
      style={{ pointerEvents: "none", userSelect: "none" }}
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={(e) => e.preventDefault()}
      onWheel={(e) => e.preventDefault()}
    >
      {/* Gradient blur overlay */}
      {codeToDisplay && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, rgba(255,255,255,0.15) 40%, rgba(255,255,255,0.5) 70%, rgba(255,255,255,0.85) 100%)",
            backdropFilter: "blur(0.5px)",
            WebkitBackdropFilter: "blur(0.5px)",
          }}
        />
      )}

      <Editor
        height="120px"
        language={getMonacoLanguage(filePath)}
        value={codeToDisplay}
        path={monacoPath}
        theme="vs"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        beforeMount={(monaco: any) => {
          monaco.editor.defineTheme("custom-light", {
            base: "vs",
            inherit: true,
            rules: [],
            colors: {
              "editor.background": "#FFFFFF",
              "editor.foreground": "#192028",
              "editorLineNumber.foreground": "#9CA3AF",
              "editorLineNumber.activeForeground": "#192028",
              "editor.selectionBackground": "#E3ECF5",
              "editor.lineHighlightBackground": "#F7F9FF",
              "editorCursor.foreground": "#192028",
            },
          });
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onMount={(editor: any, monaco: any) => {
          editorRef.current = editor;
          monaco.editor.setTheme("custom-light");

          editor.updateOptions({
            readOnly: true,
            domReadOnly: true,
          });

          const domNode = editor.getDomNode();
          if (domNode) {
            domNode.style.pointerEvents = "none";
            domNode.style.userSelect = "none";
            domNode.style.cursor = "default";

            const scrollables = domNode.querySelectorAll(
              ".monaco-scrollable-element"
            );
            scrollables.forEach((el: HTMLElement) => {
              el.style.overflow = "hidden";
              el.style.pointerEvents = "none";
            });
          }
        }}
        options={{
          readOnly: true,
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: "off",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
          folding: false,
          lineDecorationsWidth: 0,
          renderLineHighlight: "none",
          scrollbar: {
            vertical: "hidden",
            horizontal: "hidden",
            verticalScrollbarSize: 0,
            horizontalScrollbarSize: 0,
            useShadows: false,
          },
          cursorBlinking: "solid",
          padding: { top: 12, bottom: 12 },
          domReadOnly: true,
          contextmenu: false,
          links: false,
          mouseWheelZoom: false,
          quickSuggestions: false,
          suggestOnTriggerCharacters: false,
          acceptSuggestionOnEnter: "off",
          tabCompletion: "off",
          wordBasedSuggestions: "off",
        }}
      />
    </div>
  );
}

export function EditTimeline() {
  const { editTimeline, isEditTimelineOpen, toggleEditTimeline } =
    usePlaygroundStore();

  useEffect(() => {
    const styleId = "typing-animations-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        @keyframes fadeInOut {
          0% { opacity: 0.3; }
          100% { opacity: 0.6; }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  if (editTimeline.length === 0) return null;

  return (
    <div className="mb-2 bg-white rounded-lg border border-[#E3ECF5]">
      <button
        onClick={toggleEditTimeline}
        className="w-full flex items-center justify-between p-3 border-b border-[#E3ECF5] hover:bg-[#F4F6F9]"
      >
        <div className="flex items-center gap-2">
          <SquareDashedBottomCode className="w-4 h-4 text-[#6A6E72]" />
          <span className="text-sm font-bold text-[#192028]">
            {editTimeline.length} Edit Made
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#6A6E72]">
            {isEditTimelineOpen ? "Hide" : "Show all"}
          </span>
          {isEditTimelineOpen ? (
            <ChevronUp className="w-4 h-4 text-[#6A6E72]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#6A6E72]" />
          )}
        </div>
      </button>

      {isEditTimelineOpen && (
        <EditTimelineContent editTimeline={editTimeline} />
      )}
    </div>
  );
}

function EditTimelineContent({
  editTimeline,
}: {
  editTimeline: EditTimelineEntry[];
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollContainerRef.current?.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [editTimeline]);

  return (
    <div
      ref={scrollContainerRef}
      className="p-2 space-y-3 max-h-[300px] overflow-y-auto"
    >
      {editTimeline.map((entry) => {
        const isEditing = entry.type === "start";

        return (
          <div key={entry.id} className="space-y-2">
            <div className="flex items-center gap-3 text-sm text-[#6A6E72]">
              {getIcon(entry.type)}
              <span className="text-[#192028]">{getLabel(entry)}</span>
              <span className="ml-2 bg-[#E3ECF5] px-1 rounded text-xs font-mono">
                {getFileName(entry.path)}
              </span>
              <span className="ml-auto text-xs text-[#9CA3AF]">
                {formatTimeAgo(entry.timestamp)}
              </span>
            </div>

            {isEditing && (
              <TypingCode
                content={entry.content || ""}
                filePath={entry.path || ""}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
