import * as parser from "@babel/parser";
import generate from "@babel/generator";
import { assignNodeIds } from "../core/assignNodeIds";
import {
  getTransformationLog,
  resetTransformationLog,
} from "../core/transformationTracker";
import type { AstTransformer } from "./trackableTransformer";
import { injectJsxNodeIds } from "../transformers/injectJsxNodeIds";
import { injectNonEditableDynamicMarkers } from "../transformers/injectNonEditableDynamicMarkers";

export function runAstPipeline(code: string, transformers: AstTransformer[] = []) {
  resetTransformationLog();
  const ast = parser.parse(code, {
    sourceType: "module",
    plugins: ["typescript", "jsx"],
    ranges: true,
    tokens: true,
  });

  const withIds = assignNodeIds(ast);
  const injectedNodes = injectJsxNodeIds(withIds);
  if (injectedNodes.length > 0) {
    // console.log("[ast] Injected data-n0-id nodes:", injectedNodes);
  }
  injectNonEditableDynamicMarkers(withIds);
  transformers.forEach((transformer) => transformer(withIds));

  const output = generate(withIds, {}, code);

  return {
    code: output.code,
    ast: withIds,
    transformations: getTransformationLog(),
  };
}
