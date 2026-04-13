import generate from "@babel/generator";
import * as t from "@babel/types";
import { findNodeById } from "./nodeFinder";
import { VisualEditResponse, VisualEditSession, VisualStyleInput } from "./types";

type ClassValue =
  | { kind: "fontSize"; token: string }
  | { kind: "fontWeight"; token: string };

const FONT_SIZE_TOKENS = new Set([
  "text-xs",
  "text-sm",
  "text-base",
  "text-lg",
  "text-xl",
  "text-2xl",
  "text-3xl",
  "text-4xl",
  "text-5xl",
  "text-6xl",
  "text-7xl",
  "text-8xl",
  "text-9xl",
]);

const FONT_WEIGHT_TOKENS = new Set([
  "font-thin",
  "font-extralight",
  "font-light",
  "font-normal",
  "font-medium",
  "font-semibold",
  "font-bold",
  "font-extrabold",
  "font-black",
]);

const normalizeWhitespace = (value: string): string =>
  value
    .split(/\s+/)
    .map((v) => v.trim())
    .filter(Boolean)
    .join(" ");

const mapFontSizeToClass = (value: string): string => {
  const normalized = value.trim().toLowerCase();
  const pxMatch = normalized.match(/^(\d+(?:\.\d+)?)px$/);
  if (!pxMatch) return `text-[${value.trim()}]`;

  const px = Number(pxMatch[1]);
  if (px <= 12) return "text-xs";
  if (px <= 14) return "text-sm";
  if (px <= 16) return "text-base";
  if (px <= 18) return "text-lg";
  if (px <= 20) return "text-xl";
  if (px <= 24) return "text-2xl";
  if (px <= 30) return "text-3xl";
  if (px <= 36) return "text-4xl";
  if (px <= 48) return "text-5xl";
  if (px <= 60) return "text-6xl";
  return `text-[${value.trim()}]`;
};

const mapFontWeightToClass = (value: string): string | null => {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized === "normal") return "font-normal";
  if (normalized === "bold") return "font-bold";
  if (normalized === "bolder") return "font-extrabold";
  if (normalized === "lighter") return "font-light";

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) return null;
  if (numeric <= 150) return "font-thin";
  if (numeric <= 250) return "font-extralight";
  if (numeric <= 350) return "font-light";
  if (numeric <= 450) return "font-normal";
  if (numeric <= 550) return "font-medium";
  if (numeric <= 650) return "font-semibold";
  if (numeric <= 750) return "font-bold";
  if (numeric <= 850) return "font-extrabold";
  return "font-black";
};

const getClassNameAttribute = (
  node: t.JSXOpeningElement,
): t.JSXAttribute | undefined => {
  return node.attributes.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "className",
  ) as t.JSXAttribute | undefined;
};

const readClassName = (attr: t.JSXAttribute | undefined): string | null => {
  if (!attr?.value) return null;
  if (t.isStringLiteral(attr.value)) return attr.value.value;
  if (
    t.isJSXExpressionContainer(attr.value) &&
    t.isStringLiteral(attr.value.expression)
  ) {
    return attr.value.expression.value;
  }
  if (
    t.isJSXExpressionContainer(attr.value) &&
    t.isTemplateLiteral(attr.value.expression) &&
    attr.value.expression.expressions.length === 0
  ) {
    return attr.value.expression.quasis.map((q) => q.value.cooked ?? "").join("");
  }
  return null;
};

const writeClassName = (attr: t.JSXAttribute, next: string): void => {
  attr.value = t.stringLiteral(next);
};

const isVariantClass = (token: string): boolean => token.includes(":");

const isBaseFontSizeToken = (token: string): boolean => {
  if (isVariantClass(token)) return false;
  if (FONT_SIZE_TOKENS.has(token)) return true;
  return /^text-\[[^\]]+\]$/.test(token);
};

const isBaseFontWeightToken = (token: string): boolean => {
  if (isVariantClass(token)) return false;
  return FONT_WEIGHT_TOKENS.has(token);
};

const getStyleAttribute = (
  node: t.JSXOpeningElement,
): t.JSXAttribute | undefined =>
  node.attributes.find(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "style",
  ) as t.JSXAttribute | undefined;

const removeInlineStyleKeys = (
  node: t.JSXOpeningElement,
  keys: string[],
): void => {
  if (keys.length === 0) return;
  const styleAttr = getStyleAttribute(node);
  if (!styleAttr?.value || !t.isJSXExpressionContainer(styleAttr.value)) return;
  if (!t.isObjectExpression(styleAttr.value.expression)) return;

  styleAttr.value.expression.properties = styleAttr.value.expression.properties.filter(
    (prop) => {
      if (!t.isObjectProperty(prop)) return true;
      if (t.isIdentifier(prop.key)) return !keys.includes(prop.key.name);
      if (t.isStringLiteral(prop.key)) return !keys.includes(prop.key.value);
      return true;
    },
  );
};

const mapEditableClassValues = (edit: VisualStyleInput): ClassValue[] => {
  const output: ClassValue[] = [];
  if (edit.fontSize && edit.fontSize.trim().length > 0) {
    output.push({ kind: "fontSize", token: mapFontSizeToClass(edit.fontSize) });
  }
  if (edit.fontWeight && edit.fontWeight.trim().length > 0) {
    const mapped = mapFontWeightToClass(edit.fontWeight);
    if (mapped) {
      output.push({ kind: "fontWeight", token: mapped });
    }
  }
  return output;
};

export const apply = (
  session: VisualEditSession,
  edit: VisualStyleInput,
): VisualEditResponse => {
  try {
    const nodeId = session.selectedNodeId;
    if (!nodeId) {
      return {
        status: "blocked",
        reason: "No node selected for class edit",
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

    const classAttr = getClassNameAttribute(targetPath.node);
    if (!classAttr) {
      return {
        status: "blocked",
        reason: "Node has no className to update",
        suggestion: "Falling back to inline style update",
      };
    }

    const classValue = readClassName(classAttr);
    if (classValue === null) {
      return {
        status: "blocked",
        reason: "className is dynamic and cannot be safely rewritten",
        suggestion: "Falling back to inline style update",
      };
    }

    const mapped = mapEditableClassValues(edit);
    if (mapped.length === 0) {
      return {
        status: "blocked",
        reason: "No class-compatible properties found for this edit",
        suggestion: "Falling back to inline style update",
      };
    }

    let tokens = normalizeWhitespace(classValue)
      .split(" ")
      .filter(Boolean);

    const appliedInlineKeys: string[] = [];

    for (const item of mapped) {
      if (item.kind === "fontSize") {
        tokens = tokens.filter((token) => !isBaseFontSizeToken(token));
        tokens.push(item.token);
        appliedInlineKeys.push("fontSize");
      } else if (item.kind === "fontWeight") {
        tokens = tokens.filter((token) => !isBaseFontWeightToken(token));
        tokens.push(item.token);
        appliedInlineKeys.push("fontWeight");
      }
    }

    const nextClassValue = normalizeWhitespace(tokens.join(" "));
    if (!nextClassValue) {
      return {
        status: "blocked",
        reason: "Class rewrite produced empty className",
        suggestion: "Falling back to inline style update",
      };
    }

    writeClassName(classAttr, nextClassValue);
    removeInlineStyleKeys(targetPath.node, appliedInlineKeys);

    const output = generate(session.currentAST, {}, session.currentCode).code;
    return {
      status: "applied",
      updatedCode: output,
      updatedAST: session.currentAST,
    };
  } catch (error) {
    return {
      status: "blocked",
      reason: "ClassName transformer failed",
      suggestion: error instanceof Error ? error.message : "Unknown class transformer error",
    };
  }
};

