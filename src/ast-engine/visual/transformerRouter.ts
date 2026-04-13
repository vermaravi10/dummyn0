import { apply as applyInlineStyle } from "./inlineStyleTransformer";
import { apply as applyClassNameStyle } from "./classNameTransformer";
import {
  StyleStrategyResult,
  VisualEditResponse,
  VisualEditSession,
  VisualStyleInput,
} from "./types";

const blockedNotImplemented = (
  transformerName: string,
): VisualEditResponse => ({
  status: "blocked",
  reason: `${transformerName} not yet implemented`,
  suggestion: "Use inline style edits for now",
});

export const routeTransformer = (
  session: VisualEditSession,
  edit: VisualStyleInput,
  strategy: StyleStrategyResult,
  decision?: string,
): VisualEditResponse => {
  try {
    if (strategy.system === "inline" || strategy.system === "unknown") {
      return applyInlineStyle(session, edit);
    }

    if (strategy.system === "css-modules") {
      return blockedNotImplemented("CSS module transformer");
    }

    if (strategy.system === "styled-components") {
      return blockedNotImplemented("Styled component transformer");
    }

    if (strategy.system === "emotion") {
      return blockedNotImplemented("Emotion transformer");
    }

    if (strategy.system === "mixed") {
      if (decision === "apply-inline") {
        return applyInlineStyle(session, edit);
      }
      const classResult = applyClassNameStyle(session, edit);
      if (classResult.status === "applied") {
        return classResult;
      }
      return applyInlineStyle(session, edit);
    }

    return {
      status: "blocked",
      reason: "Unsupported style strategy",
      suggestion: "Retry after selecting a supported style target",
    };
  } catch (error) {
    return {
      status: "blocked",
      reason: "Transformer routing failed",
      suggestion:
        error instanceof Error ? error.message : "Unknown routing error",
    };
  }
};
