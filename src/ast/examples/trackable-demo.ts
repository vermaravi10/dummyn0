import traverse from "@babel/traverse";
import type { AstTransformer } from "../pipeline/trackableTransformer";
import { trackableTransformer } from "../pipeline/trackableTransformer";
import { runAstPipeline } from "../pipeline/runAstPipeline";

const dummyTransformer: AstTransformer = trackableTransformer(
  "dummy-mark",
  (ast, { markTransformed }) => {
    traverse(ast, {
      enter(path) {
        if (path.node.type === "Identifier" && path.node.name === "foo") {
          // Mark only - IDs remain stable for diffing.
          markTransformed(path.node);
        }
      },
    });
  },
);

const inputCode = "const foo = 1; const bar = foo + 2;";
const result = runAstPipeline(inputCode, [dummyTransformer]);

console.log("Transformed code:");
console.log(result.code);
console.log("Transformation log:");
console.log(result.transformations);
