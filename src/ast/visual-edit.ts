import generate from "@babel/generator";
import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";
import { useCodeStore } from "@/stores/code-store";
import { usePreviewStore } from "@/stores/preview-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import { publishPreviewFromFilesystem } from "@/lib/preview-publish";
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
  updateEditor: (filePath: string, code: string) => void;
  updatePreview: (filePath: string, code: string) => void;
};

type VisualEditRuntime = {
  session: VisualEditSession | null;
  handlers: VisualEditHandlers | null;
};

export type VisualEditHistoryEntry = {
  id: string;
  timestamp: number;
  filePath: string;
  nodeId: string;
  changes: Record<string, string>;
  previousValues: Record<string, string | null>;
  previousText: string | null;
  action: "apply" | "reset";
  revertedAt: number | null;
  status: "unsaved" | "saved";
  savedAt: number | null;
};

export type VisualApplyResult = {
  applied: boolean;
  reason?: string;
};

const runtime: VisualEditRuntime = {
  session: null,
  handlers: null,
};

const selectionEmitter = new EventTarget();
const pendingFilesEmitter = new EventTarget();
const historyEmitter = new EventTarget();
type VisualSelectedStyleDetail = {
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
};
type NodeIdentity = { fingerprint: string };
const pendingVisualEditFiles = new Set<string>();
const visualEditHistory: VisualEditHistoryEntry[] = [];
type StylePatch = Record<string, string | null>;
let latestVisualSelectedStyle: VisualSelectedStyleDetail | null = null;
let visualSelectionBridgeBound = false;
let projectScopeBridgeBound = false;
let unsubscribeProjectScope: (() => void) | null = null;

const getSession = (): VisualEditSession | null => runtime.session;

const bindVisualSelectionBridge = (): void => {
  if (visualSelectionBridgeBound) return;
  if (typeof window === "undefined") return;
  visualSelectionBridgeBound = true;
  window.addEventListener("n0:visual-selected-style", (event) => {
    const custom = event as CustomEvent<VisualSelectedStyleDetail>;
    latestVisualSelectedStyle = custom.detail ?? null;
  });
};

bindVisualSelectionBridge();

const clearVisualEditState = (): void => {
  pendingVisualEditFiles.clear();
  visualEditHistory.length = 0;
  latestVisualSelectedStyle = null;
  runtime.session = null;
  emitPendingVisualEdits();
  emitVisualEditHistory();
  setSelectedNodeId(null);
};

const bindProjectScopeBridge = (): void => {
  if (projectScopeBridgeBound) return;
  if (typeof window === "undefined") return;
  projectScopeBridgeBound = true;
  unsubscribeProjectScope = usePlaygroundStore.subscribe((state, prevState) => {
    const nextProjectId = state.projectId ?? null;
    const prevProjectId = prevState.projectId ?? null;
    if (nextProjectId === prevProjectId) return;
    clearVisualEditState();
  });
};

bindProjectScopeBridge();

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

const emitPendingVisualEdits = (): void => {
  pendingFilesEmitter.dispatchEvent(
    new CustomEvent("n0:pending-visual-edits", {
      detail: Array.from(pendingVisualEditFiles),
    }),
  );
};

const markVisualEditFilePending = (filePath: string): void => {
  if (!filePath) return;
  pendingVisualEditFiles.add(filePath);
  emitPendingVisualEdits();
};

const emitVisualEditHistory = (): void => {
  historyEmitter.dispatchEvent(
    new CustomEvent("n0:visual-edit-history", {
      detail: [...visualEditHistory],
    }),
  );
};

const compactStyleInput = (
  style: VisualStyleInput,
): Record<string, string> => {
  const entries = Object.entries(style).filter(
    ([, value]) => typeof value === "string" && value.trim().length > 0,
  ) as Array<[string, string]>;
  return Object.fromEntries(entries);
};

const getStyleKeysFromInput = (style: VisualStyleInput): string[] =>
  Object.entries(style)
    .filter(([, value]) => typeof value === "string" && value.trim().length > 0)
    .map(([key]) => key);

const extractStringValueFromExpression = (
  expression: t.Expression,
): string | null => {
  if (t.isStringLiteral(expression)) return expression.value;
  if (t.isNumericLiteral(expression)) return String(expression.value);
  if (t.isBooleanLiteral(expression)) return String(expression.value);
  if (t.isTemplateLiteral(expression) && expression.expressions.length === 0) {
    return expression.quasis[0]?.value.cooked ?? "";
  }
  return null;
};

const getStyleAttribute = (
  path: NodePath<t.JSXOpeningElement>,
): t.JSXAttribute | null => {
  const attributes = path.node.attributes.filter((attr) =>
    t.isJSXAttribute(attr),
  ) as t.JSXAttribute[];
  return (
    attributes.find(
      (attr) =>
        t.isJSXIdentifier(attr.name) &&
        attr.name.name === "style",
    ) ?? null
  );
};

const getStyleObjectExpression = (
  styleAttribute: t.JSXAttribute | null,
): t.ObjectExpression | null => {
  if (!styleAttribute?.value) return null;
  if (!t.isJSXExpressionContainer(styleAttribute.value)) return null;
  return t.isObjectExpression(styleAttribute.value.expression)
    ? styleAttribute.value.expression
    : null;
};

const readNodeStyleValues = (
  ast: t.File,
  nodeId: string,
  keys: string[],
): StylePatch => {
  const defaults = Object.fromEntries(keys.map((key) => [key, null])) as StylePatch;
  if (keys.length === 0) return defaults;

  const path = findNodeByIdInAst(ast, nodeId);
  if (!path) return defaults;

  const styleObject = getStyleObjectExpression(getStyleAttribute(path));
  if (!styleObject) return defaults;

  const output = { ...defaults };
  for (const key of keys) {
    const prop = styleObject.properties.find(
      (property) =>
        t.isObjectProperty(property) &&
        ((t.isIdentifier(property.key) && property.key.name === key) ||
          (t.isStringLiteral(property.key) && property.key.value === key)),
    ) as t.ObjectProperty | undefined;

    if (!prop || !t.isExpression(prop.value)) continue;
    output[key] = extractStringValueFromExpression(prop.value);
  }
  return output;
};

const patchToHistoryChanges = (patch: StylePatch): Record<string, string> =>
  Object.fromEntries(
    Object.entries(patch).map(([key, value]) => [key, value ?? "(removed)"]),
  );

const applyStylePatchToAst = (
  ast: t.File,
  sourceCode: string,
  nodeId: string,
  patch: StylePatch,
): VisualEditResponse => {
  const targetPath = findNodeByIdInAst(ast, nodeId);
  if (!targetPath) {
    return {
      status: "blocked",
      reason: "Node not found - it may have been deleted",
      suggestion: "Reselect the element and retry",
    };
  }

  const attributes = targetPath.node.attributes;
  const styleKeys = Object.keys(patch);
  if (styleKeys.length === 0) {
    return {
      status: "blocked",
      reason: "No style properties provided for reset",
      suggestion: "Select a changed entry and retry",
    };
  }

  let styleAttribute = getStyleAttribute(targetPath);
  let styleObject = getStyleObjectExpression(styleAttribute);

  if (
    styleAttribute?.value &&
    t.isJSXExpressionContainer(styleAttribute.value) &&
    (t.isIdentifier(styleAttribute.value.expression) ||
      t.isMemberExpression(styleAttribute.value.expression))
  ) {
    return {
      status: "blocked",
      reason: "Style is a variable reference - cannot safely reset inline",
      suggestion: "Edit the source variable directly",
    };
  }

  const hasNonNull = styleKeys.some((key) => patch[key] !== null);
  if (!styleAttribute && !hasNonNull) {
    return {
      status: "applied",
      updatedCode: sourceCode,
      updatedAST: ast,
    };
  }

  if (!styleAttribute && hasNonNull) {
    styleObject = t.objectExpression([]);
    styleAttribute = t.jsxAttribute(
      t.jsxIdentifier("style"),
      t.jsxExpressionContainer(styleObject),
    );
    attributes.push(styleAttribute);
  }

  if (!styleObject && styleAttribute) {
    styleObject = t.objectExpression([]);
    styleAttribute.value = t.jsxExpressionContainer(styleObject);
  }

  if (!styleObject) {
    return {
      status: "blocked",
      reason: "Unsupported style shape for reset",
      suggestion: "Convert style prop to object expression and retry",
    };
  }

  for (const [key, value] of Object.entries(patch)) {
    const existing = styleObject.properties.find(
      (property) =>
        t.isObjectProperty(property) &&
        ((t.isIdentifier(property.key) && property.key.name === key) ||
          (t.isStringLiteral(property.key) && property.key.value === key)),
    ) as t.ObjectProperty | undefined;

    if (value === null) {
      if (!existing) continue;
      styleObject.properties = styleObject.properties.filter(
        (property) => property !== existing,
      );
      continue;
    }

    const nextValue = t.stringLiteral(value);
    if (existing) {
      existing.value = nextValue;
    } else {
      styleObject.properties.push(t.objectProperty(t.identifier(key), nextValue));
    }
  }

  if (styleObject.properties.length === 0 && styleAttribute) {
    targetPath.node.attributes = attributes.filter((attr) => attr !== styleAttribute);
  }

  return {
    status: "applied",
    updatedCode: generate(ast, {}, sourceCode).code,
    updatedAST: ast,
  };
};

const addVisualEditHistoryEntry = (
  filePath: string,
  nodeId: string,
  style: VisualStyleInput,
  previousValues: StylePatch = {},
  action: "apply" | "reset" = "apply",
  historyChanges?: Record<string, string>,
  previousText: string | null = null,
): void => {
  const changes = historyChanges ?? compactStyleInput(style);
  if (Object.keys(changes).length === 0) return;
  visualEditHistory.push({
    id: `ve_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    filePath,
    nodeId,
    changes,
    previousValues,
    previousText,
    action,
    revertedAt: null,
    status: "unsaved",
    savedAt: null,
  });
  emitVisualEditHistory();
};

const markVisualHistorySavedForFiles = (filePaths: string[]): void => {
  if (filePaths.length === 0) return;
  const trackedPaths = new Set(filePaths);
  let updated = false;
  for (const entry of visualEditHistory) {
    if (entry.status === "unsaved" && trackedPaths.has(entry.filePath)) {
      entry.status = "saved";
      entry.savedAt = Date.now();
      updated = true;
    }
  }
  if (updated) {
    emitVisualEditHistory();
  }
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

const isStaticExpression = (expression: t.Expression): boolean => {
  if (
    t.isStringLiteral(expression) ||
    t.isNumericLiteral(expression) ||
    t.isBooleanLiteral(expression) ||
    t.isNullLiteral(expression)
  ) {
    return true;
  }
  if (t.isTemplateLiteral(expression) && expression.expressions.length === 0) {
    return true;
  }
  if (t.isObjectExpression(expression)) {
    return expression.properties.every((property) => {
      if (!t.isObjectProperty(property)) return false;
      if (!t.isExpression(property.value)) return false;
      return isStaticExpression(property.value);
    });
  }
  if (t.isArrayExpression(expression)) {
    return expression.elements.every((element) => {
      if (!element) return true;
      if (!t.isExpression(element)) return false;
      return isStaticExpression(element);
    });
  }
  return false;
};

const isStyleRelevantAttribute = (name: string): boolean =>
  name === "className" || name === "style" || name === "class";

const hasDynamicAttributes = (path: NodePath<t.JSXOpeningElement>): boolean =>
  path.node.attributes.some((attribute) => {
    if (t.isJSXSpreadAttribute(attribute)) return false;
    if (!t.isJSXAttribute(attribute) || !attribute.value) return false;
    if (!t.isJSXIdentifier(attribute.name)) return false;
    if (!isStyleRelevantAttribute(attribute.name.name)) return false;
    if (t.isStringLiteral(attribute.value)) return false;
    if (!t.isJSXExpressionContainer(attribute.value)) return false;
    if (t.isJSXEmptyExpression(attribute.value.expression)) return false;
    if (!t.isExpression(attribute.value.expression)) return true;
    return !isStaticExpression(attribute.value.expression);
  });

const isInsideDynamicRender = (path: NodePath<t.JSXOpeningElement>): boolean =>
  Boolean(
    path.findParent((parentPath) => {
      if (parentPath.isCallExpression()) {
        const callee = parentPath.node.callee;
        return (
          t.isMemberExpression(callee) &&
          t.isIdentifier(callee.property) &&
          (callee.property.name === "map" || callee.property.name === "filter")
        );
      }
      return parentPath.isConditionalExpression() || parentPath.isLogicalExpression();
    }),
  );

const isNodeNotFoundResponse = (response: VisualEditResponse): boolean => {
  return (
    response.status === "blocked" &&
    response.reason.includes("Node not found")
  );
};

const getFailureReason = (response: VisualEditResponse): string | undefined => {
  if (response.status === "applied") return undefined;
  return response.reason;
};

const updateFileInStores = (path: string, code: string): void => {
  const sanitizedCode = stripN0IdsFromCode(path, code);
  const language = getLanguageFromPath(path);
  useCodeStore.getState().handleFSWrite(path, sanitizedCode, language, true);
  const previewUrl = usePreviewStore.getState().previewUrl;
  const isBackendPreviewProxy = Boolean(
    previewUrl && previewUrl.startsWith("/api/preview/apps/"),
  );
  if (!isBackendPreviewProxy) {
    usePreviewStore.getState().updateFile(path, sanitizedCode);
  }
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

type ParsedFingerprint = {
  tag: string;
  parent: string;
  childCount: number | null;
  text: string;
  index: number | null;
};

const parseFingerprint = (fingerprint: string): ParsedFingerprint | null => {
  if (!fingerprint) return null;
  const parts = fingerprint.split("|");
  if (parts.length < 5) return null;

  const tag = (parts[0] ?? "").trim();
  const parent = (parts[1] ?? "").trim();
  const childCountRaw = Number(parts[2]);
  const indexRaw = Number(parts[parts.length - 1]);
  const text = parts.slice(3, parts.length - 1).join("|");

  return {
    tag,
    parent,
    childCount: Number.isFinite(childCountRaw) ? childCountRaw : null,
    text,
    index: Number.isFinite(indexRaw) ? indexRaw : null,
  };
};

const findNodeIdByFingerprintBestEffort = (
  ast: t.File,
  fingerprint: string,
): string | null => {
  const target = parseFingerprint(fingerprint);
  if (!target) return null;

  let bestScore = -1;
  let bestNodeId: string | null = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      const explicitId = getNodeIdAttrValue(path);
      const metaId = (path.node as { _n0Meta?: { id?: string } })._n0Meta?.id ?? null;
      const nodeId = explicitId ?? metaId;
      if (!nodeId) return;

      const current = parseFingerprint(buildNodeFingerprint(path));
      if (!current) return;

      // Exact match wins immediately.
      if (
        current.tag === target.tag &&
        current.parent === target.parent &&
        current.childCount === target.childCount &&
        current.text === target.text &&
        current.index === target.index
      ) {
        bestNodeId = nodeId;
        bestScore = Number.MAX_SAFE_INTEGER;
        path.stop();
        return;
      }

      let score = 0;
      if (current.tag === target.tag) score += 6;
      if (current.parent === target.parent) score += 4;
      if (target.text && current.text === target.text) score += 5;
      if (!target.text && !current.text) score += 1;
      if (
        target.childCount !== null &&
        current.childCount !== null &&
        current.childCount === target.childCount
      ) {
        score += 2;
      }
      if (target.index !== null && current.index !== null && current.index === target.index) {
        score += 1;
      }

      if (score > bestScore) {
        bestScore = score;
        bestNodeId = nodeId;
      }
    },
  });

  // Threshold avoids selecting weakly-related nodes.
  return bestScore >= 9 ? bestNodeId : null;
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
    setSelectedNodeId(previousSelectedNodeId);
    return;
  }

  const remappedNodeId = findNodeIdByIdentity(nextAst, identity);
  setSelectedNodeId(remappedNodeId ?? previousSelectedNodeId);
};

const applyResponse = (
  response: VisualEditResponse,
  style: VisualStyleInput,
  nodeId: string,
  filePath?: string,
  options?: {
    previousValues?: StylePatch;
    action?: "apply" | "reset";
    historyChanges?: Record<string, string>;
    previousText?: string | null;
  },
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
  // Track dirty files immediately so Save payload never misses applied changes.
  markVisualEditFilePending(targetPath);
  addVisualEditHistoryEntry(
    targetPath,
    nodeId,
    style,
    options?.previousValues ?? {},
    options?.action ?? "apply",
    options?.historyChanges,
    options?.previousText ?? null,
  );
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
        runtime.handlers.updateEditor(targetPath, sanitizedNextCode);
        runtime.handlers.updatePreview(targetPath, sanitizedNextCode);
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
        runtime.handlers.updateEditor(targetPath, sanitizedFallbackCode);
        runtime.handlers.updatePreview(targetPath, sanitizedFallbackCode);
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

const normalizeSnapshotValue = (value: string | undefined | null): string =>
  (value ?? "").trim();

const ensureSessionForSelectedNode = (nodeId: string): boolean => {
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();
  const selectionSnapshot =
    latestVisualSelectedStyle?.nodeId === nodeId ? latestVisualSelectedStyle : null;
  const currentSession = getSession();

  const candidates: VisualEditSession[] = [];
  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast, code } = runAstPipeline(content);
      if (!findNodeByIdInAst(ast, nodeId)) continue;
      candidates.push({
        currentAST: ast,
        currentCode: code,
        currentFilePath: path,
        selectedNodeId: nodeId,
      });
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }

  if (candidates.length === 0) return false;
  if (candidates.length === 1) {
    setSession(candidates[0]);
    return true;
  }

  let best = candidates[0];
  let bestScore = -1;
  for (const candidate of candidates) {
    let score = 0;

    if (currentSession?.currentFilePath === candidate.currentFilePath) {
      score += 1;
    }

    if (selectionSnapshot) {
      const selectedText = normalizeSnapshotValue(selectionSnapshot.textContent);
      const nodeText = normalizeSnapshotValue(
        readNodeTextContent(candidate.currentAST, nodeId),
      );
      if (selectedText && nodeText && selectedText === nodeText) {
        score += 5;
      }

      const keys: Array<keyof NonNullable<typeof selectionSnapshot.styleSnapshot>> = [
        "fontSize",
        "fontWeight",
        "color",
        "backgroundColor",
      ];
      const astValues = readNodeStyleValues(
        candidate.currentAST,
        nodeId,
        keys as string[],
      );
      for (const key of keys) {
        const selectedValue = normalizeSnapshotValue(selectionSnapshot.styleSnapshot?.[key]);
        const astValue = normalizeSnapshotValue(astValues[key] ?? "");
        if (selectedValue && astValue && selectedValue === astValue) {
          score += 2;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  setSession(best);
  return true;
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
      const previousValues = readNodeStyleValues(
        ast,
        nodeId,
        getStyleKeysFromInput(style),
      );
      const response = executeVisualEdit(session, request);
      if (response.status !== "applied") {
        continue;
      }
      return applyResponse(response, style, nodeId, path, { previousValues });
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }

  console.warn("[visual-edit] no matching node found in filesystem", nodeId);
  return false;
};

const getElementPathByNodeId = (
  ast: t.File,
  nodeId: string,
): NodePath<t.JSXElement> | null => {
  const openingPath = findNodeByIdInAst(ast, nodeId);
  if (!openingPath) return null;
  const parentPath = openingPath.parentPath;
  return parentPath?.isJSXElement() ? parentPath : null;
};

const readNodeTextContent = (ast: t.File, nodeId: string): string | null => {
  const elementPath = getElementPathByNodeId(ast, nodeId);
  if (!elementPath) return null;

  const hasNonTextChild = elementPath.node.children.some(
    (child) => !t.isJSXText(child),
  );
  if (hasNonTextChild) return null;

  const textNodes = elementPath.node.children.filter((child): child is t.JSXText =>
    t.isJSXText(child),
  );
  const raw = textNodes.map((child) => child.value).join("");
  return raw.trim().length > 0 ? raw : "";
};

const applyTextToAst = (
  ast: t.File,
  sourceCode: string,
  nodeId: string,
  nextText: string,
): VisualEditResponse => {
  const elementPath = getElementPathByNodeId(ast, nodeId);
  if (!elementPath) {
    return {
      status: "blocked",
      reason: "Node not found - it may have been deleted",
      suggestion: "Reselect the element and retry",
    };
  }

  const hasNonTextChild = elementPath.node.children.some(
    (child) => !t.isJSXText(child),
  );
  if (hasNonTextChild) {
    return {
      status: "blocked",
      reason: "Selected element has nested children; inline text edit is unsafe",
      suggestion: "Select a plain-text element for text edits",
    };
  }

  elementPath.node.children = [t.jsxText(nextText)];
  return {
    status: "applied",
    updatedCode: generate(ast, {}, sourceCode).code,
    updatedAST: ast,
  };
};

export const applyTextFromUI = (text: string): VisualApplyResult => {
  const previewStatus = usePreviewStore.getState().status;
  if (previewStatus !== "ready") {
    return { applied: false, reason: "Preview is not ready" };
  }

  const selectedNodeId = getSelectedNodeId();
  if (!selectedNodeId) {
    return { applied: false, reason: "No element selected" };
  }

  const resolved = ensureSessionForSelectedNode(selectedNodeId);
  if (!resolved) {
    return { applied: false, reason: "Unable to resolve selected element in filesystem" };
  }
  let session = getSession();
  if (!session || !session.currentCode || !session.currentFilePath) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated) {
      return { applied: false, reason: "Unable to resolve selected element in filesystem" };
    }
    session = getSession();
    if (!session) {
      return { applied: false, reason: "Visual edit session unavailable" };
    }
  }

  const previousText = readNodeTextContent(session.currentAST, selectedNodeId);
  const response = applyTextToAst(
    session.currentAST,
    session.currentCode,
    selectedNodeId,
    text,
  );
  if (response.status !== "applied") {
    console.warn("[visual-edit] text edit blocked:", response.reason);
    return { applied: false, reason: response.reason };
  }

  const applied = applyResponse(response, {}, selectedNodeId, session.currentFilePath, {
    historyChanges: { textContent: text },
    previousText,
  });
  return applied
    ? { applied: true }
    : { applied: false, reason: "Text edit was not applied" };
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

const buildDomFingerprint = (element: HTMLElement): string | null => {
  if (!element?.tagName) return null;
  const parent = element.parentElement;
  const parentTag = parent?.tagName?.toLowerCase() ?? "root";
  const siblings = parent ? Array.from(parent.children) : [];
  const index = siblings.findIndex((sibling) => sibling === element);
  const childCount = element.children.length;

  let text = "";
  if (element.childNodes.length === 1) {
    const [first] = Array.from(element.childNodes);
    if (first?.nodeType === Node.TEXT_NODE) {
      const rawText = first.textContent?.trim();
      if (rawText) text = rawText;
    }
  }

  return `${element.tagName.toLowerCase()}|${parentTag}|${childCount}|${text}|${
    index >= 0 ? index : 0
  }`;
};

export const resolveNodeIdFromFingerprint = (
  fingerprint: string,
): string | null => {
  if (!fingerprint) return null;
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();

  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast, code } = runAstPipeline(content);
      const resolved =
        findNodeIdByIdentity(ast, { fingerprint }) ??
        findNodeIdByFingerprintBestEffort(ast, fingerprint);
      if (!resolved) continue;

      setSession({
        currentAST: ast,
        currentCode: code,
        currentFilePath: path,
        selectedNodeId: resolved,
      });
      return resolved;
    } catch {
      // Ignore parse errors for unrelated files.
    }
  }

  return null;
};

export const getVisualNodeEditability = (
  nodeId: string,
): { editable: boolean; reason?: string } => {
  if (!nodeId) return { editable: false, reason: "No element selected" };
  const snapshot = useCodeStore.getState().getFilesystemSnapshot();

  for (const [path, content] of snapshot.entries()) {
    if (!shouldParseFile(path) || !content) continue;
    try {
      const { ast } = runAstPipeline(content);
      const target = findNodeByIdInAst(ast, nodeId);
      if (!target) continue;

      const isDynamic =
        hasDynamicAttributes(target) ||
        isInsideDynamicRender(target);
      if (isDynamic) {
        return {
          editable: false,
          reason: "Dynamic elements can't be edited visually. Use chat to update this section.",
        };
      }
      return { editable: true };
    } catch {
      // ignore parse errors
    }
  }

  return { editable: true };
};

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

export const getLatestVisualSelectedStyle = (): VisualSelectedStyleDetail | null => {
  bindVisualSelectionBridge();
  return latestVisualSelectedStyle ? { ...latestVisualSelectedStyle } : null;
};

export const getPendingVisualEditFiles = (): string[] =>
  Array.from(pendingVisualEditFiles);

export const onPendingVisualEditFilesChange = (
  listener: (files: string[]) => void,
): (() => void) => {
  const handler = (event: Event): void => {
    const custom = event as CustomEvent<string[]>;
    listener(custom.detail ?? []);
  };
  pendingFilesEmitter.addEventListener("n0:pending-visual-edits", handler);
  return () =>
    pendingFilesEmitter.removeEventListener("n0:pending-visual-edits", handler);
};

export const clearPendingVisualEditFiles = (): void => {
  pendingVisualEditFiles.clear();
  emitPendingVisualEdits();
};

export const saveVisualEdits = async (): Promise<string | null> => {
  const files = Array.from(pendingVisualEditFiles);
  if (files.length === 0) return null;
  const url = await publishPreviewFromFilesystem({
    commitMessage: "Visual Changes",
    filePaths: files,
  });
  markVisualHistorySavedForFiles(files);
  pendingVisualEditFiles.clear();
  emitPendingVisualEdits();
  return url;
};

export const resetVisualEditHistoryEntry = (entryId: string): boolean => {
  const entry = visualEditHistory.find((item) => item.id === entryId);
  if (!entry) return false;

  const keys = Object.keys(entry.previousValues);
  const canResetStyle = keys.length > 0;
  const canResetText = entry.previousText !== null;
  if (!canResetStyle && !canResetText) return false;

  const snapshot = useCodeStore.getState().getFilesystemSnapshot();
  const content = snapshot.get(entry.filePath);
  if (!content || !shouldParseFile(entry.filePath)) return false;

  try {
    const { ast, code } = runAstPipeline(content);
    if (!findNodeByIdInAst(ast, entry.nodeId)) return false;

    const beforeResetValues = canResetStyle
      ? readNodeStyleValues(ast, entry.nodeId, keys)
      : {};
    const beforeResetText = canResetText
      ? readNodeTextContent(ast, entry.nodeId)
      : null;
    const response = canResetStyle
      ? applyStylePatchToAst(ast, code, entry.nodeId, entry.previousValues)
      : applyTextToAst(ast, code, entry.nodeId, entry.previousText ?? "");
    if (response.status !== "applied") {
      if (response.status === "blocked") {
        console.warn(
          "[visual-edit] reset blocked:",
          response.reason,
          response.suggestion,
        );
      } else {
        console.warn(
          "[visual-edit] reset needs decision:",
          response.reason,
          response.options,
        );
      }
      return false;
    }

    const applied = applyResponse(
      response,
      {},
      entry.nodeId,
      entry.filePath,
      {
        previousValues: beforeResetValues,
        action: "reset",
        historyChanges: canResetStyle
          ? patchToHistoryChanges(entry.previousValues)
          : { textContent: entry.previousText ?? "" },
        previousText: beforeResetText,
      },
    );
    if (!applied) return false;

    entry.revertedAt = Date.now();
    emitVisualEditHistory();
    return true;
  } catch (error) {
    console.warn("[visual-edit] reset failed:", error);
    return false;
  }
};

export const getVisualEditHistory = (): VisualEditHistoryEntry[] => [
  ...visualEditHistory,
];

export const onVisualEditHistoryChange = (
  listener: (entries: VisualEditHistoryEntry[]) => void,
): (() => void) => {
  const handler = (event: Event): void => {
    const custom = event as CustomEvent<VisualEditHistoryEntry[]>;
    listener(custom.detail ?? []);
  };
  historyEmitter.addEventListener("n0:visual-edit-history", handler);
  return () =>
    historyEmitter.removeEventListener("n0:visual-edit-history", handler);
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
  const cleanups: Array<() => void> = [];
  const boundDocs = new WeakSet<Document>();

  const bindDocument = (doc: Document): void => {
    if (boundDocs.has(doc)) return;
    boundDocs.add(doc);

    const handleClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const matched = target.closest("[data-n0-id]") as HTMLElement | null;
      const explicitNodeId = matched?.getAttribute("data-n0-id") ?? null;
      const fallbackFingerprint = buildDomFingerprint(
        (matched ?? target) as HTMLElement,
      );
      const nodeId =
        explicitNodeId ??
        (fallbackFingerprint
          ? resolveNodeIdFromFingerprint(fallbackFingerprint)
          : null);
      if (!nodeId) return;

      setSelectedNodeId(nodeId);
      onSelect?.(nodeId);
    };

    doc.addEventListener("click", handleClick, true);
    cleanups.push(() => {
      doc.removeEventListener("click", handleClick, true);
    });

    const childIframes = Array.from(doc.querySelectorAll("iframe"));
    for (const childIframe of childIframes) {
      bindIframe(childIframe);
    }
  };

  const bindIframe = (targetIframe: HTMLIFrameElement): void => {
    const bindChildDoc = (): void => {
      try {
        const childDoc = targetIframe.contentDocument;
        if (childDoc) {
          bindDocument(childDoc);
        }
      } catch {
        // Ignore cross-origin iframe document access errors.
      }
    };

    const handleLoad = (): void => {
      bindChildDoc();
    };

    targetIframe.addEventListener("load", handleLoad);
    cleanups.push(() => targetIframe.removeEventListener("load", handleLoad));
    bindChildDoc();
  };

  try {
    bindIframe(iframe);
  } catch (error) {
    console.warn("[visual-edit] Unable to attach preview click handler:", error);
  }

  return (): void => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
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
    runtime.handlers.updateEditor(filePath, code);
    runtime.handlers.updatePreview(filePath, code);
  } else if (filePath) {
    updateFileInStores(filePath, code);
  }

  return code;
};

export const applyPaddingFromUI = (paddingValue: string): void => {
  applyStyleFromUI({ padding: paddingValue });
};

export const applyStyleFromUI = (style: VisualStyleInput): VisualApplyResult => {
  const previewStatus = usePreviewStore.getState().status;
  if (previewStatus !== "ready") {
    console.warn("[visual-edit] preview is not ready, skipping style apply");
    return { applied: false, reason: "Preview is not ready" };
  }

  const selectedNodeId = getSelectedNodeId();
  if (!selectedNodeId) {
    return { applied: false, reason: "No element selected" };
  }

  const resolved = ensureSessionForSelectedNode(selectedNodeId);
  if (!resolved) {
    const fallbackApplied = applyStyleFromFilesystem(selectedNodeId, style);
    return fallbackApplied
      ? { applied: true }
      : { applied: false, reason: "Unable to resolve selected element in filesystem" };
  }

  let session = getSession();
  if (!session || !session.currentCode || !session.currentFilePath) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated) {
      const fallbackApplied = applyStyleFromFilesystem(selectedNodeId, style);
      return fallbackApplied
        ? { applied: true }
        : { applied: false, reason: "Unable to resolve selected element in filesystem" };
    }
    session = getSession();
    if (!session) {
      return { applied: false, reason: "Visual edit session unavailable" };
    }
  }

  const request: VisualEditRequest = {
    nodeId: selectedNodeId,
    fileId: session.currentFilePath,
    changeType: "style.update",
    payload: style,
  };
  const previousValues = readNodeStyleValues(
    session.currentAST,
    selectedNodeId,
    getStyleKeysFromInput(style),
  );

  let response = executeVisualEdit(session, request);
  if (isNodeNotFoundResponse(response)) {
    const hydrated = hydrateSelectionFromFilesystem(selectedNodeId);
    if (!hydrated) {
      const fallbackApplied = applyStyleFromFilesystem(selectedNodeId, style);
      return fallbackApplied
        ? { applied: true }
        : { applied: false, reason: "Node not found in current session or filesystem" };
    }
    const hydratedSession = getSession();
    if (!hydratedSession) {
      return { applied: false, reason: "Visual edit session unavailable" };
    }
    response = executeVisualEdit(hydratedSession, {
      ...request,
      fileId: hydratedSession.currentFilePath,
    });
  }

  const applied = applyResponse(response, style, selectedNodeId, session.currentFilePath, {
    previousValues,
  });
  if (applied) return { applied: true };

  const fallbackApplied = applyStyleFromFilesystem(selectedNodeId, style);
  return fallbackApplied
    ? { applied: true }
    : { applied: false, reason: getFailureReason(response) ?? "Style edit was not applied" };
};

export type { VisualStyleInput };
