import traverse from "@babel/traverse";
import * as t from "@babel/types";
import { StyleStrategyResult } from "./types";

const hasImportMatch = (content: string, fragments: string[]): boolean => {
  return fragments.some((fragment) => content.includes(fragment));
};

export const resolveStyleStrategy = (
  ast: t.File,
  fileContent: string,
): StyleStrategyResult => {
  if (
    hasImportMatch(fileContent, [
      'from "styled-components"',
      "from 'styled-components'",
    ])
  ) {
    return {
      system: "styled-components",
      confidence: "high",
      evidence: "Detected styled-components import",
    };
  }

  if (
    hasImportMatch(fileContent, [
      'from "@emotion/styled"',
      "from '@emotion/styled'",
      'from "@emotion/react"',
      "from '@emotion/react'",
    ])
  ) {
    return {
      system: "emotion",
      confidence: "high",
      evidence: "Detected emotion import",
    };
  }

  if (
    hasImportMatch(fileContent, ['.module.css"', ".module.css'"]) &&
    hasImportMatch(fileContent, ["import "])
  ) {
    return {
      system: "css-modules",
      confidence: "high",
      evidence: "Detected CSS module import pattern",
    };
  }

  let inlineCount = 0;
  let classNameCount = 0;

  traverse(ast, {
    JSXOpeningElement(path) {
      path.node.attributes.forEach((attr) => {
        if (!t.isJSXAttribute(attr) || !t.isJSXIdentifier(attr.name)) return;
        if (attr.name.name === "style") inlineCount += 1;
        if (attr.name.name === "className") classNameCount += 1;
      });
    },
  });

  if (inlineCount > classNameCount && inlineCount > 0) {
    return {
      system: "inline",
      confidence: "high",
      evidence: `Inline style props dominate (${inlineCount} vs ${classNameCount})`,
    };
  }

  if (inlineCount > 0 && classNameCount > 0) {
    return {
      system: "mixed",
      confidence: "low",
      evidence: `Both inline and className props present (${inlineCount}/${classNameCount})`,
    };
  }

  console.log("[visual-edit][strategy-debug]", {
  inlineCount,
  classNameCount,
  hasStyledImport: fileContent.includes("styled-components"),
  hasEmotionImport:
    fileContent.includes("@emotion/styled") ||
    fileContent.includes("@emotion/react"),
  hasCssModuleImport: fileContent.includes(".module.css"),
});

  return {
    system: "unknown",
    confidence: "low",
    evidence: "No clear style system pattern detected",
  };
};
