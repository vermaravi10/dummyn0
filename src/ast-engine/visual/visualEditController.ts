import { checkEditSafety } from "./editSafetyChecker";
import { findNodeById } from "./nodeFinder";
import { resolveStyleStrategy } from "./styleStrategyResolver";
import { routeTransformer } from "./transformerRouter";
import {
  VisualEditRequest,
  VisualEditResponse,
  VisualEditSession,
} from "./types";

const hasPayloadValues = (request: VisualEditRequest): boolean => {
  return Object.values(request.payload).some(
    (value) => typeof value === "string" && value.trim().length > 0,
  );
};

export const executeVisualEdit = (
  session: VisualEditSession,
  request: VisualEditRequest,
  decision?: string,
): VisualEditResponse => {
  if (!request.nodeId) {
    return {
      status: "blocked",
      reason: "Invalid request: nodeId is required",
      suggestion: "Select an element and retry",
    };
  }

  if (!hasPayloadValues(request)) {
    return {
      status: "blocked",
      reason: "Invalid request: style payload is empty",
      suggestion: "Provide at least one style value",
    };
  }
console.log("[visual-edit][file]", session.currentFilePath);

  const targetPath = findNodeById(session.currentAST, request.nodeId);
  if (!targetPath) {
    return {
      status: "blocked",
      reason: "Node not found - it may have been deleted",
      suggestion: "Reselect the element and retry",
    };
  }

  const strategyResult = resolveStyleStrategy(
    session.currentAST,
    session.currentCode,
  );
  const safetyResult = checkEditSafety(targetPath, request.payload, strategyResult);
  // console.log("[visual-edit][strategy]", strategyResult);

  if (safetyResult.status === "unsafe") {
    return {
      status: "blocked",
      reason: safetyResult.reason ?? "Visual edit is unsafe for this node",
      suggestion:
        safetyResult.suggestion ??
        "Apply the change manually in code to avoid side effects",
    };
  }

  if (safetyResult.status === "needs-decision") {
    return {
      status: "needs-decision",
      reason: safetyResult.reason ?? "Edit target requires clarification",
      options: safetyResult.options ?? [],
    };
  }

  const scopedSession: VisualEditSession = {
    ...session,
    selectedNodeId: request.nodeId,
  };

  return routeTransformer(scopedSession, request.payload, strategyResult, decision);
};

