# AST Pipeline (Developer Notes)

This document summarizes the AST pipeline work added to the N0 frontend. It focuses
on deterministic node IDs, transformation tracking, JSX attribute injection, and
history replay integration.

## Overview

The AST pipeline runs Babel parse -> ID assignment -> optional transformers ->
code generation. It is designed for browser usage and supports TSX/JSX.

Primary goals:
- Stable node IDs for diffing and UI mapping.
- Optional transformation tracking for audit/debug.
- JSX attribute injection for DOM mapping.
- Safe integration with history replay.

## Core Flow

Entry point: `runAstPipeline(code, transformers?)`

Steps:
1. Parse code with `@babel/parser` using `typescript` + `jsx` plugins.
2. Assign deterministic `_n0Meta.id` to all nodes.
3. Inject `data-n0-id` into JSX opening elements.
4. Apply any provided trackable transformers.
5. Generate output code with `@babel/generator`.

Returns:
- `code` (string)
- `ast` (Babel AST with `_n0Meta`)
- `transformations` (tracking log)

File: `src/ast/pipeline/runAstPipeline.ts`

## Deterministic IDs

`assignNodeIds` attaches `_n0Meta` to each node with:
- `id`: stable deterministic ID based on node type + start/end.
- `parentType`: parent node type for context.

File: `src/ast/core/assignNodeIds.ts`

## Transformation Tracking

Tracking is opt-in. A transformer must call `markNodeTransformed` to log entries.

APIs:
- `markNodeTransformed(node, transformationName)`
  - Sets `_n0Meta.transformed = true`
  - Increments `_n0Meta.version`
  - Records log entry (node id, type, parent type, transformation name, timestamp)

- `getTransformationLog()`
- `resetTransformationLog()`

File: `src/ast/core/transformationTracker.ts`

### Trackable Transformers

Use `trackableTransformer` to wrap a transformer and get helper functions:
- `helpers.markTransformed(node)`

File: `src/ast/pipeline/trackableTransformer.ts`

## JSX `data-n0-id` Injection

Transformer: `injectJsxNodeIds`

Behavior:
- Traverses `JSXOpeningElement` nodes.
- Reads `_n0Meta.id`.
- Adds `data-n0-id="..."` if missing.
- Skips fragments.
- Returns list of injected nodes `{ id, type, meta }` for logging.

File: `src/ast/transformers/injectJsxNodeIds.ts`

## Logging

`runAstPipeline` logs injected node metadata:

```
[ast] Injected data-n0-id nodes: [
  { id: "JSXOpeningElement:12-34", type: "JSXOpeningElement", meta: { ... } }
]
```

Transformation logs are empty unless a trackable transformer calls
`markNodeTransformed`.

## History Replay Integration

During history replay, code files (`ts/tsx/js/jsx`) are passed through
`runAstPipeline`. This ensures injected `data-n0-id` attributes are present
in replayed code.

File: `src/lib/replay-service.ts`

### Temporary Replay Transformer (debug)

During replay we currently attach a debug trackable transformer that marks all
`JSXOpeningElement` nodes as transformed so transformation logs are non-empty.
This is for testing; remove when no longer needed.

## Example Usage

Basic run:

```
const result = runAstPipeline(code);
console.log(result.code);
```

With trackable transformer:

```
const transformer = trackableTransformer("demo", (ast, helpers) => {
  traverse(ast, {
    JSXOpeningElement(path) {
      helpers.markTransformed(path.node);
    },
  });
});

const result = runAstPipeline(code, [transformer]);
console.log(result.transformations);
```

## Testing Notes

- Inspect console logs for injected node metadata.
- Use the replay path to verify injection on project load.
- Use a trackable transformer to populate `transformations`.
