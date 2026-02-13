import traverse, { NodePath } from "@babel/traverse";
import generate from "@babel/generator";
import * as t from "@babel/types";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { runAstPipeline } from "@/ast/pipeline/runAstPipeline";

type VisualEditHandlers = {
  setAST: (ast: t.File) => void;
  setCode: (code: string) => void;
  updateEditor: (code: string) => void;
  updatePreview: (code: string) => void;
};

let currentCode = "";
let currentAST: t.File | null = null;
let currentFilePath: string | null = null;
let selectedNodeId: string | null = null;
let handlers: VisualEditHandlers | null = null;
const selectionEmitter = new EventTarget();

export const initializeVisualEdit = (options: {
  currentCode: string;
  currentAST: t.File;
  currentFilePath?: string;
  handlers: VisualEditHandlers;
}) => {
  currentCode = options.currentCode;
  currentAST = options.currentAST;
  currentFilePath = options.currentFilePath ?? currentFilePath;
  handlers = options.handlers;
};

export const setSelectedNodeId = (nodeId: string | null) => {
  selectedNodeId = nodeId;
  selectionEmitter.dispatchEvent(
    new CustomEvent("n0:selected-node", { detail: selectedNodeId }),
  );
};

export const getSelectedNodeId = () => selectedNodeId;

export const onSelectedNodeChange = (
  listener: (nodeId: string | null) => void,
) => {
  const handler = (event: Event) => {
    const custom = event as CustomEvent<string | null>;
    listener(custom.detail ?? null);
  };
  selectionEmitter.addEventListener("n0:selected-node", handler);
  return () => selectionEmitter.removeEventListener("n0:selected-node", handler);
};

export const setAstState = (ast: t.File) => {
  currentAST = ast;
  handlers?.setAST(ast);
};

export const setCodeState = (code: string) => {
  currentCode = code;
  handlers?.setCode(code);
};

export const attachPreviewClickHandler = (
  iframe: HTMLIFrameElement | null,
  onSelect?: (nodeId: string) => void,
) => {
  if (!iframe) return () => undefined;
  let cleanup = () => undefined;

  try {
    const doc = iframe.contentDocument;
    if (!doc) return () => undefined;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const matched = target.closest("[data-n0-id]") as HTMLElement | null;
      const nodeId = matched?.getAttribute("data-n0-id");
      if (!nodeId) return;
      setSelectedNodeId(nodeId);
      onSelect?.(nodeId);
    };

    doc.addEventListener("click", handleClick, true);
    cleanup = () => {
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
): NodePath<t.JSXOpeningElement> | null => {
  let found: NodePath<t.JSXOpeningElement> | null = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      const attrs = path.node.attributes || [];
      const explicitId = attrs.find(
        (attr) =>
          t.isJSXAttribute(attr) &&
          t.isJSXIdentifier(attr.name) &&
          attr.name.name === "data-n0-id" &&
          t.isStringLiteral(attr.value),
      ) as t.JSXAttribute | undefined;
      if (
        explicitId &&
        t.isStringLiteral(explicitId.value) &&
        explicitId.value.value === nodeId
      ) {
        found = path;
        path.stop();
        return;
      }

      const meta = (path.node as { _n0Meta?: { id?: string } })._n0Meta;
      if (meta?.id === nodeId) {
        found = path;
        path.stop();
      }
    },
  });

  return found;
};

const getStyleAttribute = (attributes: t.JSXAttribute[]) => {
  return attributes.find(
    (attr) => t.isJSXIdentifier(attr.name) && attr.name.name === "style",
  );
};

const buildPaddingProperty = (paddingValue: string) =>
  t.objectProperty(t.identifier("padding"), t.stringLiteral(paddingValue));

const shouldParseFile = (path: string) => {
  const ext = path.split(".").pop()?.toLowerCase();
  return ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
};

const getLanguageFromPath = (path: string) => {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "js" || ext === "jsx") return "javascript";
  if (ext === "css") return "css";
  if (ext === "html") return "html";
  if (ext === "json") return "json";
  return undefined;
};

const updateFileInStores = (path: string, code: string) => {
  const language = getLanguageFromPath(path);
  useCodeStore.getState().handleFSWrite(path, code, language, true);
  usePreviewStore.getState().updateFile(path, code);
};

const hydrateSelectionFromFilesystem = (nodeId: string) => {
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();
  console.log("[visual-edit] hydrate search", {
    nodeId,
    files: snapshot.size,
  });
  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast, code } = runAstPipeline(content);
      const found = findNodeById(ast, nodeId);
      if (found) {
        console.log("[visual-edit] hydrate match", path);
        currentAST = ast;
        currentCode = code;
        currentFilePath = path;
        return true;
      }
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }
  return false;
};

const applyPaddingFromFilesystem = (
  nodeId: string,
  paddingValue: string,
) => {
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();
  console.log("[visual-edit] apply search", {
    nodeId,
    files: snapshot.size,
  });
  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast } = runAstPipeline(content);
      const found = findNodeById(ast, nodeId);
      if (!found) continue;
      const updated = applyPaddingChange(ast, nodeId, paddingValue);
      const nextCode = generate(updated, {}, content).code;
      currentAST = updated;
      currentCode = nextCode;
      currentFilePath = path;
      updateFileInStores(path, nextCode);
      console.log("[visual-edit] applied", path);
      return true;
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }
  console.warn("[visual-edit] no match for node id", nodeId);
  return false;
};

export const applyPaddingChange = (
  ast: t.File,
  nodeId: string,
  paddingValue: string,
) => {
  const targetPath = findNodeById(ast, nodeId);
  if (!targetPath) return ast;

  const attributes = targetPath.node.attributes.filter((attr) =>
    t.isJSXAttribute(attr),
  ) as t.JSXAttribute[];

  let styleAttribute = getStyleAttribute(attributes);
  const paddingProperty = buildPaddingProperty(paddingValue);

  if (!styleAttribute) {
    styleAttribute = t.jsxAttribute(
      t.jsxIdentifier("style"),
      t.jsxExpressionContainer(t.objectExpression([paddingProperty])),
    );
    targetPath.node.attributes.push(styleAttribute);
    return ast;
  }

  const styleValue = styleAttribute.value;
  if (
    t.isJSXExpressionContainer(styleValue) &&
    t.isObjectExpression(styleValue.expression)
  ) {
    const {properties} = styleValue.expression;
    const existing = properties.find(
      (prop) =>
        t.isObjectProperty(prop) &&
        ((t.isIdentifier(prop.key) && prop.key.name === "padding") ||
          (t.isStringLiteral(prop.key) && prop.key.value === "padding")),
    ) as t.ObjectProperty | undefined;

    if (existing) {
      existing.value = t.stringLiteral(paddingValue);
    } else {
      properties.push(paddingProperty);
    }

    return ast;
  }

  styleAttribute.value = t.jsxExpressionContainer(
    t.objectExpression([paddingProperty]),
  );
  return ast;
};

export const applyAstUpdate = (ast: t.File, filePath = currentFilePath) => {
  const output = generate(ast, {}, currentCode);
  currentAST = ast;
  currentCode = output.code;
  if (handlers && filePath === currentFilePath) {
    handlers?.setAST(ast);
    handlers?.setCode(output.code);
    handlers?.updateEditor(output.code);
    handlers?.updatePreview(output.code);
  } else if (filePath) {
    updateFileInStores(filePath, output.code);
  }
  return output.code;
};

export const applyPaddingFromUI = (paddingValue: string) => {
  console.log("[visual-edits]", paddingValue, currentAST, selectedNodeId);
  if (!selectedNodeId) return;
  if (!currentAST) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated || !currentAST) {
      applyPaddingFromFilesystem(selectedNodeId, paddingValue);
      return;
    }
  }
  const targetPath = findNodeById(currentAST, selectedNodeId);
  if (!targetPath) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated || !currentAST) {
      applyPaddingFromFilesystem(selectedNodeId, paddingValue);
      return;
    }
  }
  const updated = applyPaddingChange(currentAST, selectedNodeId, paddingValue);
  applyAstUpdate(updated, currentFilePath);
};
