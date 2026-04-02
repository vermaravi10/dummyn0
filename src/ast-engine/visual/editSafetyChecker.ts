import { NodePath } from "@babel/traverse";
import * as t from "@babel/types";
import { SafetyCheckResult, StyleStrategyResult, VisualStyleInput } from "./types";

const hasStyleVariableReference = (
  node: NodePath<t.JSXOpeningElement>,
): boolean => {
  const styleAttr = node.node.attributes.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "style",
  );

  if (!styleAttr || !t.isJSXAttribute(styleAttr)) return false;
  if (!styleAttr.value || !t.isJSXExpressionContainer(styleAttr.value)) return false;

  const expr = styleAttr.value.expression;
  return t.isIdentifier(expr) || t.isMemberExpression(expr);
};

const getJsxTagName = (node: NodePath<t.JSXOpeningElement>): string | null => {
  const name = node.node.name;
  if (t.isJSXIdentifier(name)) return name.name;
  return null;
};

const isStyledDefinitionInit = (init: t.Expression | null | undefined): boolean => {
  if (!init) return false;

  if (t.isTaggedTemplateExpression(init)) {
    const tag = init.tag;
    if (t.isMemberExpression(tag) && t.isIdentifier(tag.object)) {
      return tag.object.name === "styled";
    }
    if (t.isCallExpression(tag) && t.isIdentifier(tag.callee)) {
      return tag.callee.name === "styled";
    }
  }

  return false;
};

const isStyledComponentUsage = (
  node: NodePath<t.JSXOpeningElement>,
): boolean => {
  const tagName = getJsxTagName(node);
  if (!tagName) return false;

  const programPath = node.findParent((path) => path.isProgram());
  if (!programPath) return false;

  let isStyled = false;
  programPath.traverse({
    VariableDeclarator(path) {
      if (
        t.isIdentifier(path.node.id) &&
        path.node.id.name === tagName &&
        isStyledDefinitionInit(path.node.init)
      ) {
        isStyled = true;
        path.stop();
      }
    },
  });

  return isStyled;
};

const hasCssModuleClassBinding = (
  node: NodePath<t.JSXOpeningElement>,
): boolean => {
  const classAttr = node.node.attributes.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "className",
  );

  if (!classAttr || !t.isJSXAttribute(classAttr)) return false;
  if (!classAttr.value || !t.isJSXExpressionContainer(classAttr.value)) return false;

  const expr = classAttr.value.expression;
  return t.isMemberExpression(expr);
};

const hasStyleAndClassName = (node: NodePath<t.JSXOpeningElement>): boolean => {
  let hasStyle = false;
  let hasClassName = false;

  node.node.attributes.forEach((attr) => {
    if (!t.isJSXAttribute(attr) || !t.isJSXIdentifier(attr.name)) return;
    if (attr.name.name === "style") hasStyle = true;
    if (attr.name.name === "className") hasClassName = true;
  });

  return hasStyle && hasClassName;
};

export const checkEditSafety = (
  node: NodePath<t.JSXOpeningElement>,
  edit: VisualStyleInput,
  strategy: StyleStrategyResult,
): SafetyCheckResult => {
  const hasIncomingStyleKeys = Object.values(edit).some(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  if (hasStyleVariableReference(node)) {
    return {
      status: "unsafe",
      reason: "Style is a variable reference - mutating it would affect all usages",
      suggestion: "Convert to inline style or edit the source variable directly",
    };
  }

  if (
    (strategy.system === "styled-components" || strategy.system === "emotion") &&
    isStyledComponentUsage(node)
  ) {
    return {
      status: "needs-decision",
      reason: "This is a styled component - styles live in the template literal",
      options: [
        {
          id: "edit-styled-def",
          label: "Edit styled definition",
          description: "Modify the styled component template directly",
        },
        {
          id: "add-style-override",
          label: "Add style override",
          description: "Add inline style prop to override for this instance only",
        },
      ],
    };
  }

  if (strategy.system === "css-modules" && hasCssModuleClassBinding(node)) {
    return {
      status: "needs-decision",
      reason: "Cannot determine which CSS class owns this property",
      options: [
        {
          id: "add-inline",
          label: "Add inline style",
          description: "Add style prop to this element directly",
        },
        {
          id: "edit-css-file",
          label: "Edit CSS module",
          description: "Open the CSS module file to edit the class",
        },
      ],
    };
  }

  if (hasIncomingStyleKeys && hasStyleAndClassName(node)) {
    return {
      status: "needs-decision",
      reason: "Node has both inline style and className",
      options: [
        {
          id: "apply-inline",
          label: "Apply to inline style",
          description: "Update the style prop directly",
        },
        {
          id: "apply-classname",
          label: "Apply to className",
          description: "Modify the associated class",
        },
      ],
    };
  }

  return { status: "safe" };
};
