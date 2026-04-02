# Visual Edit Strategic Layer (Developer Documentation)

This document covers the new AST-backed Visual Edit strategic layer implemented for N0 frontend.
It explains architecture, module responsibilities, request/response contracts, safety behavior,
and verification steps.

## Goals

- Move visual edits to a typed, backend-compatible contract.
- Prevent unsafe AST mutations (especially shared style references).
- Add strategy detection before transform execution.
- Add safety checks before transform execution.
- Keep existing `src/ast/visual-edit.ts` integration working during migration.

---

## End-to-End Flow (Every Step)

This is the complete runtime path from code load to style mutation.

1. Code file is opened in editor.
2. `CodeEditor` parses active file via `runAstPipeline(...)`.
3. AST pipeline assigns deterministic `_n0Meta.id` to nodes.
4. AST pipeline injects `data-n0-id` into JSX opening elements.
5. `initializeVisualEdit(...)` stores session (`code + ast + filePath + selectedNodeId`).
6. Preview iframe renders code with injected `data-n0-id` attributes.
7. User clicks element in preview.
8. `attachPreviewClickHandler(...)` reads nearest `[data-n0-id]`.
9. `setSelectedNodeId(...)` updates session selection and emits selection event.
10. User enters visual style values in `VisualEditPanel`.
11. `applyStyleFromUI(...)` builds `VisualEditRequest`.
12. If current file/session does not contain selected node, filesystem hydration runs.
13. `executeVisualEdit(...)` validates request.
14. `findNodeById(...)` resolves target JSX node in AST.
15. `resolveStyleStrategy(...)` determines style system for current file.
16. `checkEditSafety(...)` blocks unsafe edits or asks for decision when needed.
17. `routeTransformer(...)` chooses transformer by strategy.
18. `inlineStyleTransformer.apply(...)` mutates AST (for supported paths).
19. Updated code is generated with `@babel/generator`.
20. `VisualEditResponse` is returned (`applied` / `blocked` / `needs-decision`).
21. On `applied`, editor + preview stores are updated with new code.
22. If unresolved in current file, fallback search applies edit in matching file from filesystem snapshot.

---

## AST Pipeline Implementation

The visual edit layer depends on the existing AST pipeline and its deterministic ID model.

### Pipeline Entry

- `src/ast/pipeline/runAstPipeline.ts`

Pipeline stages:
1. Parse source using Babel parser (TS/JS + JSX capable).
2. Assign deterministic node IDs (`_n0Meta.id`) for all nodes.
3. Inject `data-n0-id` attributes into JSX opening elements.
4. Run optional trackable transformers (if provided).
5. Generate transformed source code.

### Deterministic Node ID Assignment

- `src/ast/core/assignNodeIds.ts`

What it writes:
- `_n0Meta.id`
- `_n0Meta.parentType`

Why it matters:
- Stable mapping across parse-transform-generate cycles.
- Required for preview element selection -> AST node lookup.

### JSX Node ID Injection

- `src/ast/transformers/injectJsxNodeIds.ts`

Behavior:
1. Traverse `JSXOpeningElement`.
2. Read node `_n0Meta.id`.
3. Add `data-n0-id="..."` if missing.
4. Skip unsupported JSX shapes (e.g., fragments without attributes).

This injection is the bridge between DOM click targets and AST nodes.

### Tracking/Audit Hooks

- `src/ast/core/transformationTracker.ts`
- `src/ast/pipeline/trackableTransformer.ts`

These provide optional transformation logs for debugging and replay/audit paths.

---

## Implemented Structure

### New folder

- `src/ast-engine/visual/`

### Files added

1. `src/ast-engine/visual/types.ts`
2. `src/ast-engine/visual/nodeFinder.ts`
3. `src/ast-engine/visual/styleStrategyResolver.ts`
4. `src/ast-engine/visual/editSafetyChecker.ts`
5. `src/ast-engine/visual/inlineStyleTransformer.ts`
6. `src/ast-engine/visual/transformerRouter.ts`
7. `src/ast-engine/visual/visualEditController.ts`

### Existing files modified

1. `src/ast/visual-edit.ts`
2. `src/components/Playground/CodeEditor.tsx`
3. `src/components/Playground/DeviceFrames.tsx` (typing fix related to strict mode)
4. `docs/visual-edit-strategic-layer.md`

---

## Core Contracts

Defined in `src/ast-engine/visual/types.ts`.

### Request

`VisualEditRequest`
- `nodeId: string`
- `fileId: string`
- `changeType: "style.update"`
- `payload: VisualStyleInput`

### Response

`VisualEditResponse`
- `applied`: includes `updatedCode` + `updatedAST`
- `blocked`: includes `reason` + `suggestion`
- `needs-decision`: includes `reason` + `options[]`

### Session

`VisualEditSession`
- `currentCode`
- `currentAST`
- `currentFilePath`
- `selectedNodeId`

This replaces unsafe free-floating module state as the primary execution model.

---

## Execution Pipeline

Entry point:
- `executeVisualEdit(...)` in `src/ast-engine/visual/visualEditController.ts`

Steps:
1. Validate request (`nodeId` and non-empty style payload)
2. Find target node by id (`findNodeById`)
3. Resolve style strategy (`resolveStyleStrategy`)
4. Run safety checks (`checkEditSafety`)
5. Route to transformer (`routeTransformer`)
6. Return typed response (`VisualEditResponse`)

No mutation happens in controller directly. Mutations happen only in transformers.

---

## Strategy Resolution

Implemented in `src/ast-engine/visual/styleStrategyResolver.ts`.

Priority order:
1. `styled-components` import -> `styled-components` (high)
2. `@emotion/styled` or `@emotion/react` import -> `emotion` (high)
3. CSS module import pattern (`*.module.css`) -> `css-modules` (high)
4. AST counts:
   - inline dominant -> `inline` (high)
   - both inline and className present -> `mixed` (low)
5. fallback -> `unknown` (low)

---

## Safety Rules

Implemented in `src/ast-engine/visual/editSafetyChecker.ts`.

Rules in order:
1. `style={identifier/memberExpression}` -> `unsafe`
2. styled-components/emotion styled component usage -> `needs-decision`
3. css-modules + class binding -> `needs-decision`
4. both `style` and `className` on node -> `needs-decision`
5. default -> `safe`

This prevents silent unsafe mutations.

---

## Transformer Routing

Implemented in `src/ast-engine/visual/transformerRouter.ts`.

- `inline` / `unknown` -> `inlineStyleTransformer`
- `css-modules` -> blocked stub
- `styled-components` -> blocked stub
- `emotion` -> blocked stub
- `mixed`:
  - `decision === "apply-inline"` -> inline transformer
  - `decision === "apply-classname"` -> `needs-decision`
  - no decision -> inline transformer (when no safety conflict blocked earlier)

All errors are caught and converted into typed `blocked` responses.

---

## Inline Transformer

Implemented in `src/ast-engine/visual/inlineStyleTransformer.ts`.

Cases handled:
1. No style prop -> creates `style={{...}}`
2. Existing `style={{...}}` object -> merges/overwrites incoming keys
3. Variable style reference -> blocks mutation (defense-in-depth)

Code generation uses:
- `@babel/generator` with original source (`generate(ast, {}, originalSource)`)

---

## Current Integration Layer (`visual-edit.ts`)

`src/ast/visual-edit.ts` now delegates style edits to `executeVisualEdit(...)`.

Key points:
- Preserves existing exported API used by UI:
  - `initializeVisualEdit`
  - `setSelectedNodeId`
  - `getSelectedNodeId`
  - `onSelectedNodeChange`
  - `attachPreviewClickHandler`
  - `applyStyleFromUI`
  - compatibility wrappers (`applyPaddingFromUI`, `applyStyleChange`)
- Uses filesystem hydration fallback when selected node is not in current AST.
- Applies successful edits to editor + preview stores.

Detailed integration behavior:
1. `initializeVisualEdit(...)` stores handlers and session.
2. `setSelectedNodeId(...)` updates session and emits `n0:selected-node`.
3. `applyStyleFromUI(...)` calls controller first.
4. If node missing in current session AST:
   - `hydrateSelectionFromFilesystem(...)` scans parseable files from code store snapshot.
   - if found, session is switched to matching file.
5. If controller returns `applied`:
   - `setAST/setCode/updateEditor/updatePreview` handlers are triggered for active file.
   - or store-level file update is used for non-active file.
6. If controller fails to apply on current session:
   - `applyStyleFromFilesystem(...)` attempts direct per-file fallback execution.

---

## Backend Migration Readiness

Because controller uses request/response contracts:
- frontend can later replace `executeVisualEdit(...)` implementation with
  HTTP call to `POST /edit/visual` using the same `VisualEditRequest` and
  `VisualEditResponse` types.
- UI integration can remain unchanged.

---

## How To Verify

### 1) Type safety
- `npm run typecheck`

### 2) Basic apply success
- Select node in preview
- Apply `padding` / `color` via Visual Edit panel
- Confirm editor code and preview update

### 3) Strategy resolver behavior
- Add temporary log in controller after resolver:
  - `console.log("[visual-edit][strategy]", strategyResult)`
- Validate expected systems:
  - styled-components file -> `styled-components`
  - emotion file -> `emotion`
  - CSS module file -> `css-modules`
  - mixed file -> `mixed`
  - no clear pattern -> `unknown`

### 4) Safety checker behavior
- Select node with `style={myStyle}` -> edit should be blocked
- Select node with both `style` and `className` -> should return `needs-decision`

### 5) Filesystem fallback behavior
- Select node that belongs to non-active parsed file
- Apply style
- Confirm target file is located and updated

### 6) Node ID injection validation
- Open generated preview DOM in devtools.
- Confirm elements contain `data-n0-id`.
- Click element and verify selected node id updates in visual panel/state.

### 7) Node lookup validation
- Add temporary debug in `executeVisualEdit(...)` before safety check:
  - log node id and whether `findNodeById` resolved a path.
- Click different elements and ensure lookup succeeds consistently.

### 8) Response contract validation
- Force each response state:
  - `applied`: edit inline-styled or style-less element
  - `blocked`: edit node using `style={myStyle}`
  - `needs-decision`: node with both `style` and `className`
- Confirm response shape always matches `VisualEditResponse` union.

---

## Known Limitations (Current)

- CSS modules transformer: not implemented (stubbed blocked response)
- styled-components transformer: not implemented (stubbed blocked response)
- emotion transformer: not implemented (stubbed blocked response)
- `needs-decision` UX is currently internal/log-based; no dedicated decision UI yet

---

## Recommended Next Steps

1. Add UI surface for `blocked` and `needs-decision` responses in visual edit panel.
2. Implement CSS module transformer.
3. Implement styled-components/emotion transformers.
4. Move controller execution to backend endpoint while keeping same contracts.
