import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";

const NON_EDITABLE_ATTR = "data-n0-noneditable";

const hasAttribute = (
  opening: t.JSXOpeningElement,
  name: string,
): boolean =>
  opening.attributes.some(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === name,
  );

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

const isDynamicAttribute = (attribute: t.JSXAttribute | t.JSXSpreadAttribute): boolean => {
  if (t.isJSXSpreadAttribute(attribute)) return false;
  if (!t.isJSXAttribute(attribute)) return false;
  if (!t.isJSXIdentifier(attribute.name)) return false;
  if (!isStyleRelevantAttribute(attribute.name.name)) return false;
  if (!attribute.value) return false;
  if (t.isStringLiteral(attribute.value)) return false;
  if (!t.isJSXExpressionContainer(attribute.value)) return false;
  if (t.isJSXEmptyExpression(attribute.value.expression)) return false;
  const expression = attribute.value.expression;
  if (!t.isExpression(expression)) return true;
  return !isStaticExpression(expression);
};

const isCollectionRenderExpression = (expression: t.Expression): boolean => {
  if (!t.isCallExpression(expression)) return false;
  const callee = expression.callee;
  if (!t.isMemberExpression(callee)) return false;
  if (!t.isIdentifier(callee.property)) return false;
  return callee.property.name === "map" || callee.property.name === "filter";
};

const isInsideDynamicRender = (path: NodePath<t.JSXElement>): boolean =>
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

export const injectNonEditableDynamicMarkers = (ast: t.File): number => {
  let markedCount = 0;

  traverse(ast, {
    JSXElement(path) {
      const opening = path.node.openingElement;
      if (hasAttribute(opening, NON_EDITABLE_ATTR)) return;

      const hasDynamicAttrs = opening.attributes.some((attr) => isDynamicAttribute(attr));
      const dynamicByRenderContext = isInsideDynamicRender(path);

      if (!hasDynamicAttrs && !dynamicByRenderContext) return;

      opening.attributes.push(
        t.jsxAttribute(t.jsxIdentifier(NON_EDITABLE_ATTR), t.stringLiteral("true")),
      );
      markedCount += 1;
    },
  });

  return markedCount;
};
