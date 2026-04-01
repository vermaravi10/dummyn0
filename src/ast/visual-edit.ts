import generate from "@babel/generator";
import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";
import { stripN0IdsFromCode } from "@/ast/strip-n0-ids";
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
type NodeIdentity = { fingerprint: string };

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
  const sanitizedCode = stripN0IdsFromCode(path, code);
  const language = getLanguageFromPath(path);
  useCodeStore.getState().handleFSWrite(path, sanitizedCode, language, true);
  usePreviewStore.getState().updateFile(path, sanitizedCode);
};

const getJsxTagName = (
  name: t.JSXIdentifier | t.JSXMemberExpression | t.JSXNamespacedName,
): string => {
  if (t.isJSXIdentifier(name)) return name.name;
  if (t.isJSXMemberExpression(name)) {
    const objectName = t.isJSXIdentifier(name.object) ? name.object.name : "Member";
    const propertyName = t.isJSXIdentifier(name.property)
      ? name.property.name
      : "Member";
    return `${objectName}.${propertyName}`;
  }
  return `${name.namespace.name}:${name.name.name}`;
};

const getElementChildren = (
  element: t.JSXElement,
): Array<t.JSXElement | t.JSXFragment> => {
  return element.children.filter(
    (child): child is t.JSXElement | t.JSXFragment =>
      t.isJSXElement(child) || t.isJSXFragment(child),
  );
};

const getTextContent = (element: t.JSXElement): string | null => {
  if (element.children.length !== 1) return null;
  const [first] = element.children;
  if (!first || !t.isJSXText(first)) return null;
  const trimmed = first.value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const getParentTag = (path: NodePath<t.JSXOpeningElement>): string | null => {
  const selfElementPath = path.parentPath;
  const parentJsxElement = selfElementPath?.findParent((parentPath) =>
    parentPath.isJSXElement(),
  ) as NodePath<t.JSXElement> | null;

  if (!parentJsxElement) return null;
  return getJsxTagName(parentJsxElement.node.openingElement.name);
};

const getPositionAmongSiblings = (path: NodePath<t.JSXOpeningElement>): number => {
  const selfElementPath = path.parentPath;
  if (selfElementPath && selfElementPath.isJSXElement()) {
    const parentElementPath = selfElementPath.findParent((parentPath) =>
      parentPath.isJSXElement(),
    ) as NodePath<t.JSXElement> | null;
    if (!parentElementPath) return 0;

    const siblings = getElementChildren(parentElementPath.node);
    const currentElement = selfElementPath.node;
    const index = siblings.findIndex((sibling) => {
      if (t.isJSXElement(sibling)) {
        return sibling === currentElement;
      }
      return false;
    });
    return index >= 0 ? index : 0;
  }

  return 0;
};

const buildNodeFingerprint = (path: NodePath<t.JSXOpeningElement>): string => {
  const selfElementPath = path.parentPath;
  const element = selfElementPath?.isJSXElement() ? selfElementPath.node : null;
  return `${getJsxTagName(path.node.name)}|${getParentTag(path) ?? "root"}|${
    element ? getElementChildren(element).length : 0
  }|${element ? getTextContent(element) ?? "" : ""}|${getPositionAmongSiblings(path)}`;
};

const getNodeIdAttrValue = (path: NodePath<t.JSXOpeningElement>): string | null => {
  const attrs = path.node.attributes || [];
  const explicitId = attrs.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "data-n0-id" &&
      t.isStringLiteral(attr.value),
  ) as t.JSXAttribute | undefined;

  if (!explicitId || !t.isStringLiteral(explicitId.value)) return null;
  return explicitId.value.value;
};

const getNodeIdentityById = (ast: t.File, nodeId: string): NodeIdentity | null => {
  let identity: NodeIdentity | null = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      const explicitId = getNodeIdAttrValue(path);
      const meta = (path.node as { _n0Meta?: { id?: string } })._n0Meta?.id;
      if (explicitId !== nodeId && meta !== nodeId) {
        return;
      }
      identity = { fingerprint: buildNodeFingerprint(path) };
      path.stop();
    },
  });

  return identity;
};

const findNodeIdByIdentity = (ast: t.File, identity: NodeIdentity): string | null => {
  let resolvedNodeId: string | null = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      if (buildNodeFingerprint(path) !== identity.fingerprint) {
        return;
      }
      const explicitId = getNodeIdAttrValue(path);
      const meta = (path.node as { _n0Meta?: { id?: string } })._n0Meta?.id ?? null;
      resolvedNodeId = explicitId ?? meta;
      path.stop();
    },
  });

  return resolvedNodeId;
};

const preserveSelectionAcrossAstUpdate = (
  previousSelectedNodeId: string | null,
  referenceAst: t.File,
  nextAst: t.File,
): void => {
  if (!previousSelectedNodeId) return;

  const currentSelectedNodeId = getSelectedNodeId();
  if (currentSelectedNodeId && currentSelectedNodeId !== previousSelectedNodeId) {
    return;
  }

  const existing = findNodeByIdInAst(nextAst, previousSelectedNodeId);
  if (existing) {
    return;
  }

  const identity = getNodeIdentityById(referenceAst, previousSelectedNodeId);
  if (!identity) {
    setSelectedNodeId(null);
    return;
  }

  const remappedNodeId = findNodeIdByIdentity(nextAst, identity);
  setSelectedNodeId(remappedNodeId);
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
  const previousSelectedNodeId = getSelectedNodeId();
  const referenceAst = response.updatedAST;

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
      const sanitizedNextCode = stripN0IdsFromCode(targetPath, nextCode);
      preserveSelectionAcrossAstUpdate(
        previousSelectedNodeId,
        referenceAst,
        nextAst,
      );

      setSessionAst(nextAst);
      setSessionCode(sanitizedNextCode);
      setSessionFilePath(targetPath);

      if (runtime.handlers && targetPath === runtime.session?.currentFilePath) {
        runtime.handlers.setAST(nextAst);
        runtime.handlers.setCode(sanitizedNextCode);
        runtime.handlers.updateEditor(sanitizedNextCode);
        runtime.handlers.updatePreview(sanitizedNextCode);
      } else {
        updateFileInStores(targetPath, sanitizedNextCode);
      }
    })
    .catch((error) => {
      console.warn("[visual-edit] reconciliation failed:", error);
      const sanitizedFallbackCode = stripN0IdsFromCode(
        targetPath,
        response.updatedCode,
      );
      preserveSelectionAcrossAstUpdate(
        previousSelectedNodeId,
        referenceAst,
        response.updatedAST,
      );
      setSessionAst(response.updatedAST);
      setSessionCode(sanitizedFallbackCode);
      setSessionFilePath(targetPath);

      if (runtime.handlers && targetPath === runtime.session?.currentFilePath) {
        runtime.handlers.setAST(response.updatedAST);
        runtime.handlers.setCode(sanitizedFallbackCode);
        runtime.handlers.updateEditor(sanitizedFallbackCode);
        runtime.handlers.updatePreview(sanitizedFallbackCode);
      } else {
        updateFileInStores(targetPath, sanitizedFallbackCode);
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
  const previewStatus = usePreviewStore.getState().status;
  if (previewStatus !== "ready") {
    console.warn("[visual-edit] preview is not ready, skipping style apply");
    return;
  }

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
