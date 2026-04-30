import * as t from "@babel/types";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { reconcile } from "./reconciliationEngine";
import {
  ReconciliationResult,
  ReconciliationScope,
  ReconciliationTrigger,
} from "./types";

const getLanguageFromPath = (path: string): string | undefined => {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "js" || ext === "jsx") return "javascript";
  if (ext === "css") return "css";
  if (ext === "html") return "html";
  if (ext === "json") return "json";
  return undefined;
};

const updateFileInStores = (path: string, code: string): void => {
  const language = getLanguageFromPath(path);
  useCodeStore.getState().handleFSWrite(path, code, language, true);
  usePreviewStore.getState().updateFile(path, code);
};

export const runReconciliationAfterEdit = async (
  trigger: ReconciliationTrigger,
  modifiedFiles: Array<{ filePath: string; content: string; ast: t.File }>,
): Promise<ReconciliationResult> => {
  const scope: ReconciliationScope = {
    trigger,
    files: modifiedFiles,
  };

  /* BACKEND_MIGRATION: replace local reconcile(scope) with POST /reconcile */
  const result = reconcile(scope);

  result.updatedFiles.forEach((file) => {
    updateFileInStores(file.filePath, file.code);
  });

  if (process.env.NODE_ENV !== "production") {
    console.log("[reconciliation][report]", result.report);
  } else {
    const summary = {
      filesProcessed: result.report.filesProcessed.length,
      actionCount: result.report.actions.length,
      errorCount: result.report.errors.length,
    };
    // console.log("[reconciliation][summary]", summary);
  }

  return result;
};
