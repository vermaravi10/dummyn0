/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Editor } from "@monaco-editor/react";
import { useMemo } from "react";

type DiffRowKind = "context" | "removed" | "added";

interface DiffRow {
  kind: DiffRowKind;
  lineNumber: string;
  content: string;
}

interface DiffPreviewProps {
  oldContent: string;
  newContent: string;
  language?: string;
  startLine?: number;
  height?: string;
}

function buildRows(
  oldContent: string,
  newContent: string,
  startLine: number,
): DiffRow[] {
  const oldLines = oldContent.split("\n");
  const newLines = newContent.split("\n");
  const rows: DiffRow[] = [];
  const maxLines = Math.max(oldLines.length, newLines.length);

  for (let index = 0; index < maxLines; index += 1) {
    const oldLine = oldLines[index];
    const newLine = newLines[index];
    const lineNumber = String(startLine + index);

    if (oldLine === newLine && oldLine !== undefined) {
      rows.push({ kind: "context", lineNumber, content: oldLine });
      continue;
    }

    if (oldLine !== undefined) {
      rows.push({ kind: "removed", lineNumber: "", content: oldLine });
    }

    if (newLine !== undefined) {
      rows.push({ kind: "added", lineNumber, content: newLine });
    }
  }

  return rows;
}

function formatRows(rows: DiffRow[]) {
  return rows
    .map((row) => {
      const sign =
        row.kind === "removed" ? "-" : row.kind === "added" ? "+" : " ";
      return `${row.lineNumber.padStart(2, " ")}   ${sign} ${row.content}`;
    })
    .join("\n");
}

export function DiffPreview({
  oldContent,
  newContent,
  language = "typescript",
  startLine = 1,
  height,
}: DiffPreviewProps) {
  const hasOldContent = oldContent.trim().length > 0;
  const editorHeight = height ?? (hasOldContent ? "118px" : "200px");
  const rows = useMemo(
    () => buildRows(oldContent, newContent, startLine),
    [oldContent, newContent, startLine],
  );
  const diffValue = useMemo(() => formatRows(rows), [rows]);

  const handleDiffMount = (editor: any, monaco: any) => {
    monaco.editor.defineTheme("staticDiffTheme", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#f6f5f4",
        "editor.foreground": "#24292E",
        "editorGutter.background": "#FFFFFF",
        "editor.lineHighlightBackground": "#FFFFFF00",
        "editor.selectionBackground": "#ADD6FF80",
        "editorOverviewRuler.border": "#f2d2d200",
      },
    });

    monaco.editor.setTheme("staticDiffTheme");

    const decorations = rows
      .map((row, index) => {
        if (row.kind === "context") return null;

        return {
          range: new monaco.Range(index + 1, 1, index + 1, 1),
          options: {
            isWholeLine: true,
            className:
              row.kind === "removed"
                ? "timeline-static-diff-removed"
                : "timeline-static-diff-added",
          },
        };
      })
      .filter(Boolean);

    editor.deltaDecorations([], decorations);
  };

  const handleNewContentMount = (editor: any, monaco: any) => {
    monaco.editor.defineTheme("fileGreenTheme", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#D0F0DA",
        "editor.foreground": "#1F2328",
        "editorGutter.background": "#f5f1eb",
        "editor.selectionBackground": "#D0F0DA",
        "editor.lineHighlightBackground": "#dad8d8",
        "editorLineNumber.foreground": "#6B7280",
        "editorLineNumber.activeForeground": "#24292E",
      },
    });

    monaco.editor.setTheme("fileGreenTheme");
    editor.setPosition({ lineNumber: 1, column: 1 });
    editor.revealLine(1);
  };

  return (
    <>
      {hasOldContent ? (
        <Editor
          height={editorHeight}
          theme="staticDiffTheme"
          defaultLanguage={language}
          value={diffValue}
          options={{
            readOnly: true,
            minimap: { enabled: false },
            fontSize: 14,
            lineHeight: 20,
            lineNumbers: "off",
            lineDecorationsWidth: 0,
            glyphMargin: false,
            folding: false,
            renderLineHighlight: "none",
            overviewRulerLanes: 0,
            wordWrap: "off",
            scrollBeyondLastLine: false,
            scrollbar: {
              vertical: "hidden",
              horizontal: "hidden",
              alwaysConsumeMouseWheel: false,
            },
          }}
          onMount={handleDiffMount}
        />
      ) : (
        <div className="buildPreview h-full">
        <Editor
          height={editorHeight}
          theme="fileGreenTheme"
          defaultLanguage={language}
          value={newContent}
          options={{
            readOnly: true,
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: "on",
            lineNumbersMinChars: 3,
            lineDecorationsWidth: 0,
            renderLineHighlight: "gutter",
            wordWrap: "on",
            scrollBeyondLastLine: false,
            scrollbar: {
              alwaysConsumeMouseWheel: false,
            },
          }}
          onMount={handleNewContentMount}
        />
        </div>
      )}
      <style jsx global>{`
        .timeline-static-diff-removed {
          background: #ffebe9 !important;
        }

        .timeline-static-diff-added {
          background: #d0f0da !important;
        }

        .buildPreview .monaco-editor .view-line {
          padding-left: 5px;
        }
      `}</style>
    </>
  );
}
