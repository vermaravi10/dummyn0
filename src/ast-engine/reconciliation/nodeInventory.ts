import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";
import { NodeInventory } from "./types";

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

const readNodeId = (openingElement: t.JSXOpeningElement): string | null => {
  const attr = openingElement.attributes.find(
    (attribute) =>
      t.isJSXAttribute(attribute) &&
      t.isJSXIdentifier(attribute.name) &&
      attribute.name.name === "data-n0-id" &&
      t.isStringLiteral(attribute.value),
  );

  if (!attr || !t.isJSXAttribute(attr) || !t.isStringLiteral(attr.value)) {
    return null;
  }

  return attr.value.value;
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
      if (t.isJSXElement(sibling)) {
        return sibling === currentElement;
      }
      return false;
    });
    return index >= 0 ? index : 0;
  }

  return 0;
};

export const buildInventory = (ast: t.File, filePath: string): NodeInventory[] => {
  const inventory: NodeInventory[] = [];

  traverse(ast, {
    JSXOpeningElement(path) {
      const parentElementPath = path.parentPath;
      if (!parentElementPath || !parentElementPath.isJSXElement()) {
        return;
      }

      const parentElement = parentElementPath.node;
      const tag = getJsxTagName(path.node.name);
      const parentTag = getParentTag(path);
      const childCount = getElementChildren(parentElement).length;
      const textContent = getTextContent(parentElement);
      const position = getPositionAmongSiblings(path);

      inventory.push({
        nodeId: readNodeId(path.node),
        filePath,
        tag,
        parentTag,
        childCount,
        textContent,
        position,
      });
    },
  });

  return inventory;
};

export const buildFingerprint = (node: NodeInventory): string => {
  return `${node.tag}|${node.parentTag ?? "root"}|${node.childCount}|${
    node.textContent ?? ""
  }|${node.position}`;
};

