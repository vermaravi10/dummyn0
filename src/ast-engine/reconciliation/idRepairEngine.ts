import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";
import { buildFingerprint } from "./nodeInventory";
import { NodeClassification, ReconciliationAction } from "./types";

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

const readNodeIdAttr = (
  openingElement: t.JSXOpeningElement,
): t.JSXAttribute | null => {
  const attr = openingElement.attributes.find(
    (attribute) =>
      t.isJSXAttribute(attribute) &&
      t.isJSXIdentifier(attribute.name) &&
      attribute.name.name === "data-n0-id",
  );
  return attr && t.isJSXAttribute(attr) ? attr : null;
};

const readNodeId = (openingElement: t.JSXOpeningElement): string | null => {
  const attr = readNodeIdAttr(openingElement);
  if (!attr || !t.isStringLiteral(attr.value)) return null;
  return attr.value.value;
};

const upsertNodeId = (openingElement: t.JSXOpeningElement, nodeId: string): void => {
  const attr = readNodeIdAttr(openingElement);
  if (attr) {
    attr.value = t.stringLiteral(nodeId);
    return;
  }

  openingElement.attributes.push(
    t.jsxAttribute(t.jsxIdentifier("data-n0-id"), t.stringLiteral(nodeId)),
  );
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
  ) as
    | NodePath<t.JSXElement>
    | null;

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
      if (t.isJSXElement(sibling)) return sibling === currentElement;
      return false;
    });
    return index >= 0 ? index : 0;
  }

  return 0;
};

const getFingerprintFromPath = (path: NodePath<t.JSXOpeningElement>, filePath: string): string => {
  const parentElementPath = path.parentPath;
  if (!parentElementPath || !parentElementPath.isJSXElement()) {
    return `${filePath}|unknown`;
  }

  const element = parentElementPath.node;
  return buildFingerprint({
    nodeId: readNodeId(path.node),
    filePath,
    tag: getJsxTagName(path.node.name),
    parentTag: getParentTag(path),
    childCount: getElementChildren(element).length,
    textContent: getTextContent(element),
    position: getPositionAmongSiblings(path),
  });
};

const collectPaths = (
  ast: t.File,
  filePath: string,
): {
  byNodeId: Map<string, Array<NodePath<t.JSXOpeningElement>>>;
  byFingerprint: Map<string, Array<NodePath<t.JSXOpeningElement>>>;
} => {
  const byNodeId = new Map<string, Array<NodePath<t.JSXOpeningElement>>>();
  const byFingerprint = new Map<string, Array<NodePath<t.JSXOpeningElement>>>();

  traverse(ast, {
    JSXOpeningElement(path) {
      if (!path.parentPath.isJSXElement()) return;

      const fingerprint = getFingerprintFromPath(path, filePath);
      const fpBucket = byFingerprint.get(fingerprint) ?? [];
      fpBucket.push(path);
      byFingerprint.set(fingerprint, fpBucket);

      const nodeId = readNodeId(path.node);
      if (!nodeId) return;
      const idBucket = byNodeId.get(nodeId) ?? [];
      idBucket.push(path);
      byNodeId.set(nodeId, idBucket);
    },
  });

  return { byNodeId, byFingerprint };
};

const generateNodeId = (): string => `n0_${crypto.randomUUID()}`;

export const repairIds = (
  ast: t.File,
  classifications: NodeClassification[],
  filePath: string,
): { repairedAST: t.File; actions: ReconciliationAction[] } => {
  const repairedAST = t.cloneNode(ast, true) as t.File;
  const actions: ReconciliationAction[] = [];
  const { byNodeId, byFingerprint } = collectPaths(repairedAST, filePath);

  classifications.forEach((classification) => {
    if (classification.type === "new") {
      const fingerprint = buildFingerprint(classification.node);
      const candidates = byFingerprint.get(fingerprint) ?? [];
      const target = candidates.find((path) => !readNodeId(path.node));
      if (!target) return;

      const newId = generateNodeId();
      upsertNodeId(target.node, newId);
      actions.push({ type: "id-injected", nodeId: newId, filePath });
      return;
    }

    if (classification.type === "duplicate") {
      const existing = byNodeId.get(classification.nodeId) ?? [];
      existing.forEach((path) => {
        const fingerprint = getFingerprintFromPath(path, filePath);
        if (!classification.regenerateFingerprints.includes(fingerprint)) {
          return;
        }
        const newId = generateNodeId();
        upsertNodeId(path.node, newId);
        actions.push({
          type: "id-regenerated",
          nodeId: newId,
          filePath,
          detail: "duplicate resolved",
        });
      });
      return;
    }

    if (classification.type === "foreign") {
      const fingerprint = buildFingerprint(classification.node);
      const candidates = byFingerprint.get(fingerprint) ?? [];
      const target = candidates.find(
        (path) => readNodeId(path.node) === classification.nodeId,
      );
      if (!target) return;

      const newId = generateNodeId();
      upsertNodeId(target.node, newId);
      actions.push({
        type: "id-regenerated",
        nodeId: newId,
        filePath,
        detail: "foreign id replaced",
      });
      return;
    }

    if (classification.type === "preserved") {
      actions.push({
        type: "id-preserved",
        nodeId: classification.nodeId,
        filePath,
      });
      return;
    }

    if (classification.type === "moved") {
      actions.push({
        type: "cross-file-moved",
        nodeId: classification.nodeId,
        filePath,
        detail: `from:${classification.fromFile}|to:${classification.toFile}`,
      });
      return;
    }

    if (classification.type === "deleted") {
      actions.push({
        type: "node-soft-deleted",
        nodeId: classification.nodeId,
        filePath: classification.filePath,
      });
      return;
    }

    if (classification.type === "reordered") {
      actions.push({
        type: "registry-updated",
        nodeId: classification.nodeId,
        filePath,
        detail: "position updated",
      });
    }
  });

  return { repairedAST, actions };
};

