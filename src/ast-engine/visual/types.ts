import * as t from "@babel/types";

export type VisualStyleInput = {
  fontSize?: string;
  fontWeight?: string;
  padding?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  margin?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  color?: string;
  backgroundColor?: string;
};

export type StyleSystem =
  | "inline"
  | "css-modules"
  | "styled-components"
  | "emotion"
  | "mixed"
  | "unknown";

export type StyleStrategyResult = {
  system: StyleSystem;
  confidence: "high" | "low";
  evidence: string;
};

export type SafetyStatus = "safe" | "unsafe" | "needs-decision";

export type SafetyCheckResult = {
  status: SafetyStatus;
  reason?: string;
  suggestion?: string;
  options?: DecisionOption[];
};

export type DecisionOption = {
  id: string;
  label: string;
  description: string;
};

export type VisualEditRequest = {
  nodeId: string;
  fileId: string;
  changeType: "style.update";
  payload: VisualStyleInput;
};

export type VisualEditResponse =
  | { status: "applied"; updatedCode: string; updatedAST: t.File }
  | { status: "blocked"; reason: string; suggestion: string }
  | { status: "needs-decision"; reason: string; options: DecisionOption[] };

export type VisualEditSession = {
  currentCode: string;
  currentAST: t.File;
  currentFilePath: string;
  selectedNodeId: string | null;
};
