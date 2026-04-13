import generate from "@babel/generator";
import * as t from "@babel/types";
import { findNodeById } from "./nodeFinder";
import { VisualEditResponse, VisualEditSession, VisualStyleInput } from "./types";

const getStyleAttribute = (attributes: t.JSXAttribute[]): t.JSXAttribute | undefined => {
  return attributes.find(
    (attr) => t.isJSXIdentifier(attr.name) && attr.name.name === "style",
  );
};

const buildStyleProperties = (style: VisualStyleInput): t.ObjectProperty[] =>
  Object.entries(style)
    .filter(([, value]) => typeof value === "string" && value.trim().length > 0)
    .map(([key, value]) =>
      t.objectProperty(t.identifier(key), t.stringLiteral(String(value))),
    );

export const apply = (
  session: VisualEditSession,
  edit: VisualStyleInput,
): VisualEditResponse => {
  try {
    const nodeId = session.selectedNodeId;
    if (!nodeId) {
      return {
        status: "blocked",
        reason: "No node selected for visual edit",
        suggestion: "Select a node in preview and retry",
      };
    }

    const targetPath = findNodeById(session.currentAST, nodeId);
    if (!targetPath) {
      return {
        status: "blocked",
        reason: "Node not found - it may have been deleted",
        suggestion: "Reselect the element and retry",
      };
    }

    const styleProperties = buildStyleProperties(edit);
    if (styleProperties.length === 0) {
      return {
        status: "blocked",
        reason: "No valid style properties provided",
        suggestion: "Provide at least one non-empty style field",
      };
    }

    const attributes = targetPath.node.attributes.filter((attr) =>
      t.isJSXAttribute(attr),
    ) as t.JSXAttribute[];
    let styleAttribute = getStyleAttribute(attributes);

    // CASE_1: No style prop -> create and inject new style prop
    if (!styleAttribute) {
      styleAttribute = t.jsxAttribute(
        t.jsxIdentifier("style"),
        t.jsxExpressionContainer(t.objectExpression(styleProperties)),
      );
      targetPath.node.attributes.push(styleAttribute);
      const output = generate(session.currentAST, {}, session.currentCode).code;
      return {
        status: "applied",
        updatedCode: output,
        updatedAST: session.currentAST,
      };
    }

    const styleValue = styleAttribute.value;

    // CASE_2: Existing style object expression -> merge properties
    if (
      styleValue &&
      t.isJSXExpressionContainer(styleValue) &&
      t.isObjectExpression(styleValue.expression)
    ) {
      const { properties } = styleValue.expression;
      styleProperties.forEach((incomingProperty) => {
        const incomingKey = (incomingProperty.key as t.Identifier).name;
        const existing = properties.find(
          (prop) =>
            t.isObjectProperty(prop) &&
            ((t.isIdentifier(prop.key) && prop.key.name === incomingKey) ||
              (t.isStringLiteral(prop.key) && prop.key.value === incomingKey)),
        ) as t.ObjectProperty | undefined;

        if (existing) {
          existing.value = incomingProperty.value;
        } else {
          properties.push(incomingProperty);
        }
      });

      const output = generate(session.currentAST, {}, session.currentCode).code;
      return {
        status: "applied",
        updatedCode: output,
        updatedAST: session.currentAST,
      };
    }

    // CASE_3: Variable reference -> return blocked (defense in depth)
    if (
      styleValue &&
      t.isJSXExpressionContainer(styleValue) &&
      (t.isIdentifier(styleValue.expression) ||
        t.isMemberExpression(styleValue.expression))
    ) {
      return {
        status: "blocked",
        reason: "Style is a variable reference - mutating it would affect all usages",
        suggestion: "Convert to inline style or edit the source variable directly",
      };
    }

    styleAttribute.value = t.jsxExpressionContainer(
      t.objectExpression(styleProperties),
    );
    const output = generate(session.currentAST, {}, session.currentCode).code;
    return {
      status: "applied",
      updatedCode: output,
      updatedAST: session.currentAST,
    };
  } catch (error) {
    return {
      status: "blocked",
      reason: "Inline style transformer failed",
      suggestion:
        error instanceof Error ? error.message : "Unknown transformer error",
    };
  }
};
