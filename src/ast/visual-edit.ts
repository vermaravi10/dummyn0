import generate from "@babel/generator";
import * as t from "@babel/types";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import { apply as applyInlineStyle } from "@/ast-engine/visual/inlineStyleTransformer";
import { findNodeById as findNodeByIdInAst } from "@/ast-engine/visual/nodeFinder";
import { executeVisualEdit } from "@/ast-engine/visual/visualEditController";
import { runReconciliationAfterEdit } from "@/ast-engine/reconciliation/reconciliationAdapter";
import {
  VisualEditRequest,
  VisualEditResponse,
  VisualEditSession,
  VisualStyleInput,
} from "@/ast-engine/visual/types";

type VisualEditHandlers = {
  setAST: (ast: t.File) => void;
  setCode: (code: string) => void;
  updateEditor: (code: string) => void;
  updatePreview: (code: string) => void;
};

type VisualEditRuntime = {
  session: VisualEditSession | null;
  handlers: VisualEditHandlers | null;
};

const runtime: VisualEditRuntime = {
  session: null,
  handlers: null,
};

const selectionEmitter = new EventTarget();

const getSession = (): VisualEditSession | null => runtime.session;

const setSession = (session: VisualEditSession): void => {
  runtime.session = session;
};

const setSessionCode = (code: string): void => {
  if (!runtime.session) return;
  runtime.session.currentCode = code;
};

const setSessionAst = (ast: t.File): void => {
  if (!runtime.session) return;
  runtime.session.currentAST = ast;
};

const setSessionFilePath = (filePath: string): void => {
  if (!runtime.session) return;
  runtime.session.currentFilePath = filePath;
};

const getLanguageFromPath = (path: string): string | undefined => {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "js" || ext === "jsx") return "javascript";
  if (ext === "css") return "css";
  if (ext === "html") return "html";
  if (ext === "json") return "json";
  return undefined;
};

const shouldParseFile = (path: string): boolean => {
  const ext = path.split(".").pop()?.toLowerCase();
  return ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
};

const isNodeNotFoundResponse = (response: VisualEditResponse): boolean => {
  return (
    response.status === "blocked" &&
    response.reason.includes("Node not found")
  );
};

const updateFileInStores = (path: string, code: string): void => {
  const language = getLanguageFromPath(path);
  useCodeStore.getState().handleFSWrite(path, code, language, true);
  usePreviewStore.getState().updateFile(path, code);
};

const applyResponse = (
  response: VisualEditResponse,
  filePath?: string,
): boolean => {
  if (response.status !== "applied") {
    if (response.status === "blocked") {
      console.warn("[visual-edit] blocked:", response.reason, response.suggestion);
    } else {
      console.warn("[visual-edit] needs decision:", response.reason, response.options);
    }
    return false;
  }

  const targetPath = filePath ?? runtime.session?.currentFilePath ?? null;
  if (!targetPath) return false;

  void runReconciliationAfterEdit("visual", [
    {
      filePath: targetPath,
      content: response.updatedCode,
      ast: response.updatedAST,
    },
  ])
    .then((result) => {
      const reconciled = result.updatedFiles.find(
        (file) => file.filePath === targetPath,
      );
      const nextCode = reconciled?.code ?? response.updatedCode;
      const nextAst = reconciled?.ast ?? response.updatedAST;

      setSessionAst(nextAst);
      setSessionCode(nextCode);
      setSessionFilePath(targetPath);

      if (runtime.handlers && targetPath === runtime.session?.currentFilePath) {
        runtime.handlers.setAST(nextAst);
        runtime.handlers.setCode(nextCode);
        runtime.handlers.updateEditor(nextCode);
        runtime.handlers.updatePreview(nextCode);
      } else {
        updateFileInStores(targetPath, nextCode);
      }
    })
    .catch((error) => {
      console.warn("[visual-edit] reconciliation failed:", error);
      setSessionAst(response.updatedAST);
      setSessionCode(response.updatedCode);
      setSessionFilePath(targetPath);

      if (runtime.handlers && targetPath === runtime.session?.currentFilePath) {
        runtime.handlers.setAST(response.updatedAST);
        runtime.handlers.setCode(response.updatedCode);
        runtime.handlers.updateEditor(response.updatedCode);
        runtime.handlers.updatePreview(response.updatedCode);
      } else {
        updateFileInStores(targetPath, response.updatedCode);
      }
    });

  return true;
};

const hydrateSelectionFromFilesystem = (nodeId: string): boolean => {
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();

  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast, code } = runAstPipeline(content);
      const found = findNodeByIdInAst(ast, nodeId);
      if (!found) continue;

      setSession({
        currentAST: ast,
        currentCode: code,
        currentFilePath: path,
        selectedNodeId: nodeId,
      });
      return true;
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }

  return false;
};

const applyStyleFromFilesystem = (
  nodeId: string,
  style: VisualStyleInput,
): boolean => {
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();

  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast, code } = runAstPipeline(content);
      if (!findNodeByIdInAst(ast, nodeId)) continue;

      const session: VisualEditSession = {
        currentAST: ast,
        currentCode: code,
        currentFilePath: path,
        selectedNodeId: nodeId,
      };
      const request: VisualEditRequest = {
        nodeId,
        fileId: path,
        changeType: "style.update",
        payload: style,
      };
      const response = executeVisualEdit(session, request);
      if (response.status !== "applied") {
        continue;
      }
      return applyResponse(response, path);
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }

  console.warn("[visual-edit] no matching node found in filesystem", nodeId);
  return false;
};

export const initializeVisualEdit = (options: {
  handlers: VisualEditHandlers;
  session?: VisualEditSession;
  currentCode?: string;
  currentAST?: t.File;
  currentFilePath?: string;
}): void => {
  runtime.handlers = options.handlers;
  if (options.session) {
    setSession(options.session);
    return;
  }

  if (!options.currentAST || typeof options.currentCode !== "string") {
    return;
  }

  const selectedNodeId = runtime.session?.selectedNodeId ?? null;
  setSession(
    createVisualEditSession({
      currentCode: options.currentCode,
      currentAST: options.currentAST,
      currentFilePath:
        options.currentFilePath ?? runtime.session?.currentFilePath ?? "",
      selectedNodeId,
    }),
  );
};

export const createVisualEditSession = (
  session: VisualEditSession,
): VisualEditSession => {
  return {
    currentCode: session.currentCode,
    currentAST: session.currentAST,
    currentFilePath: session.currentFilePath,
    selectedNodeId: session.selectedNodeId,
  };
};

export const setSelectedNodeId = (nodeId: string | null): void => {
  if (runtime.session) {
    runtime.session.selectedNodeId = nodeId;
  } else {
    setSession({
      currentCode: "",
      currentAST: t.file(t.program([])),
      currentFilePath: "",
      selectedNodeId: nodeId,
    });
  }

  selectionEmitter.dispatchEvent(
    new CustomEvent("n0:selected-node", { detail: nodeId }),
  );
};

export const getSelectedNodeId = (): string | null =>
  runtime.session?.selectedNodeId ?? null;

export const onSelectedNodeChange = (
  listener: (nodeId: string | null) => void,
): (() => void) => {
  const handler = (event: Event): void => {
    const custom = event as CustomEvent<string | null>;
    listener(custom.detail ?? null);
  };
  selectionEmitter.addEventListener("n0:selected-node", handler);
  return () => selectionEmitter.removeEventListener("n0:selected-node", handler);
};

export const setAstState = (ast: t.File): void => {
  setSessionAst(ast);
  runtime.handlers?.setAST(ast);
};

export const setCodeState = (code: string): void => {
  setSessionCode(code);
  runtime.handlers?.setCode(code);
};

export const attachPreviewClickHandler = (
  iframe: HTMLIFrameElement | null,
  onSelect?: (nodeId: string) => void,
): (() => void) => {
  if (!iframe) return () => undefined;
  let cleanup = (): void => undefined;

  try {
    const doc = iframe.contentDocument;
    if (!doc) return () => undefined;

    const handleClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const matched = target.closest("[data-n0-id]") as HTMLElement | null;
      const nodeId = matched?.getAttribute("data-n0-id");
      if (!nodeId) return;

      setSelectedNodeId(nodeId);
      onSelect?.(nodeId);
    };

    doc.addEventListener("click", handleClick, true);
    cleanup = (): void => {
      doc.removeEventListener("click", handleClick, true);
    };
  } catch (error) {
    console.warn("[visual-edit] Unable to attach preview click handler:", error);
  }

  return cleanup;
};

export const findNodeById = (
  ast: t.File,
  nodeId: string,
): ReturnType<typeof findNodeByIdInAst> => {
  return findNodeByIdInAst(ast, nodeId);
};

export const applyPaddingChange = (
  ast: t.File,
  nodeId: string,
  paddingValue: string,
): t.File => {
  return applyStyleChange(ast, nodeId, { padding: paddingValue });
};

export const applyStyleChange = (
  ast: t.File,
  nodeId: string,
  style: VisualStyleInput,
): t.File => {
  const tempSession: VisualEditSession = {
    currentAST: ast,
    currentCode: getSession()?.currentCode ?? "",
    currentFilePath: getSession()?.currentFilePath ?? "",
    selectedNodeId: nodeId,
  };
  const response = applyInlineStyle(tempSession, style);
  return response.status === "applied" ? response.updatedAST : ast;
};

export const applyAstUpdate = (ast: t.File, filePath?: string): string => {
  const session = getSession();
  const source = session?.currentCode ?? "";
  const code = generate(ast, {}, source).code;

  if (!session) {
    setSession({
      currentAST: ast,
      currentCode: code,
      currentFilePath: filePath ?? "",
      selectedNodeId: null,
    });
  } else {
    setSessionAst(ast);
    setSessionCode(code);
    if (filePath) setSessionFilePath(filePath);
  }

  if (runtime.handlers && filePath && filePath === session?.currentFilePath) {
    runtime.handlers.setAST(ast);
    runtime.handlers.setCode(code);
    runtime.handlers.updateEditor(code);
    runtime.handlers.updatePreview(code);
  } else if (filePath) {
    updateFileInStores(filePath, code);
  }

  return code;
};

export const applyPaddingFromUI = (paddingValue: string): void => {
  applyStyleFromUI({ padding: paddingValue });
};

export const applyStyleFromUI = (style: VisualStyleInput): void => {
  const selectedNodeId = getSelectedNodeId();
  if (!selectedNodeId) return;

  let session = getSession();
  if (!session || !session.currentCode || !session.currentFilePath) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated) {
      applyStyleFromFilesystem(selectedNodeId, style);
      return;
    }
    session = getSession();
    if (!session) return;
  }

  const request: VisualEditRequest = {
    nodeId: selectedNodeId,
    fileId: session.currentFilePath,
    changeType: "style.update",
    payload: style,
  };

  let response = executeVisualEdit(session, request);
  if (isNodeNotFoundResponse(response)) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated) {
      applyStyleFromFilesystem(selectedNodeId, style);
      return;
    }
    const hydratedSession = getSession();
    if (!hydratedSession) return;
    response = executeVisualEdit(hydratedSession, {
      ...request,
      fileId: hydratedSession.currentFilePath,
    });
  }

  if (!applyResponse(response, session.currentFilePath)) {
    applyStyleFromFilesystem(selectedNodeId, style);
  }
};

export type { VisualStyleInput };
