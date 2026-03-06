# Reconciliation Layer (Developer Documentation)

This document describes the frontend reconciliation layer implemented for N0 before backend migration.

It covers:
- Architecture and contracts
- Every reconciliation file/module
- Integration points
- Tested scenarios with observed outcomes

---

## Purpose

Reconciliation runs after edits and normalizes node identity/registry state across files.

It handles:
1. Missing IDs
2. Duplicate IDs
3. Deleted node soft-delete
4. Structural reorder metadata updates
5. Cross-file movement / foreign IDs

---

## Folder Structure

All reconciliation modules:

- `src/ast-engine/reconciliation/types.ts`
- `src/ast-engine/reconciliation/nodeInventory.ts`
- `src/ast-engine/reconciliation/nodeClassifier.ts`
- `src/ast-engine/reconciliation/idRepairEngine.ts`
- `src/ast-engine/reconciliation/registryManager.ts`
- `src/ast-engine/reconciliation/reconciliationEngine.ts`
- `src/ast-engine/reconciliation/reconciliationAdapter.ts`

Integration files updated:

- `src/ast/visual-edit.ts`
- `src/components/Playground/CodeEditor.tsx`

---

## Contract Types (`types.ts`)

### Core
- `NodeInventory`
- `ReconciliationTrigger` (`visual | manual | ai`)
- `ReconciliationScope`
- `NodeClassification`
- `ReconciliationAction`
- `ReconciliationError`
- `ReconciliationReport`
- `ReconciliationResult`
- `InMemoryRegistryEntry`

### Notes
- `nodeId` in `NodeInventory` is `string | null` (supports missing IDs during scan).
- `ReconciliationResult.status` is `clean | repaired | failed`.

---

## Inventory Builder (`nodeInventory.ts`)

Exports:
- `buildInventory(ast, filePath)`
- `buildFingerprint(node)`

Collected fields per JSX opening element:
- `nodeId` from `data-n0-id`
- `filePath`
- `tag`
- `parentTag`
- `childCount`
- `textContent` (leaf JSX text only)
- `position` (sibling index under same parent)

Important fixes done:
- Parent lookup now resolves actual parent JSX element (not self).
- Position now compares against siblings under true parent.

---

## Classifier (`nodeClassifier.ts`)

Export:
- `classifyNodes(currentInventory, incomingInventory, allProjectInventories, filePath)`

Flow implemented:
1. Duplicate detection in incoming file
2. Cross-file checks
3. Remaining preserved/new/foreign
4. Deleted detection
5. Reorder detection

Important fix done:
- Cross-file detection skips nodes already present in current file before edit (prevents false `foreign` regeneration).

---

## ID Repair Engine (`idRepairEngine.ts`)

Export:
- `repairIds(ast, classifications, filePath)`

Behavior:
- `new` -> inject `data-n0-id="n0_<uuid>"`
- `duplicate` -> regenerate IDs for duplicate occurrences
- `foreign` -> regenerate ID with `foreign id replaced`
- `preserved` -> no AST mutation, record action
- `moved` -> no AST mutation, record `cross-file-moved`
- `deleted` -> record `node-soft-deleted`
- `reordered` -> record `registry-updated` detail `position updated`

ID generation:
- `n0_${crypto.randomUUID()}`

Safety:
- Operates on cloned AST (`t.cloneNode(ast, true)`), not input AST mutation.

---

## In-Memory Registry (`registryManager.ts`)

Singleton with API:
- `upsert`
- `softDelete`
- `markMoved`
- `getByFile`
- `getByNodeId`
- `isAlive`
- `getAll`
- `clearFile`
- `exportSnapshot`

Frontend phase behavior:
- Mirrors backend-table-like schema for migration readiness.
- Supports revive (upsert clears `deletedAt`).

---

## Engine (`reconciliationEngine.ts`)

Export:
- `reconcile(scope)`

Pipeline:
1. Build current inventories (cache/registry)
2. Build incoming inventories from AST
3. Build all-project inventories for cross-file checks
4. Classify per file
5. Repair IDs per file
6. Sync registry from actions + repaired inventory
7. Generate updated code (`generate(ast, {}, originalContent)`)
8. Return `ReconciliationResult`

Error model:
- Never throws out of engine
- Errors captured in `report.errors`

Important fix done:
- Registry fallback inventory uses `position: -1` (unknown), and reorder detection ignores unknown old positions to avoid false reorder storms.

---

## Adapter (`reconciliationAdapter.ts`)

Export:
- `runReconciliationAfterEdit(trigger, modifiedFiles)`

Current behavior:
- Calls local `reconcile(scope)`
- Writes changed files to code/preview stores
- Dev: logs full report
- Prod: logs summary only

Migration marker included:
- `/* BACKEND_MIGRATION */` at reconcile call site

---

## Integration

## Visual edits

In `src/ast/visual-edit.ts`:
- After successful visual edit (`applied`), adapter runs with trigger `"visual"`.
- Reconciled output is used as source of truth.
- Fallback retains non-reconciled output if reconciliation fails.

## Manual edits

In `src/components/Playground/CodeEditor.tsx`:
- Added editor `Save` button.
- On save:
  1. read Monaco content
  2. parse with `runAstPipeline`
  3. run reconciliation with trigger `"manual"`
  4. write reconciled code

---

## Scenario Test Evidence

Below reflects runs performed and outcomes observed.

## Scenario 1: Missing IDs (attempted)

Observed:
- Many `id-preserved`
- `id-regenerated` (`foreign id replaced`)
- `node-soft-deleted`

Interpretation:
- Edit was not a pure ID-strip case; it looked like structural replacement/move.

Status:
- Reconciliation executed correctly (`errors: []`), but not a pure missing-ID evidence run.

## Scenario 4: Reorder siblings

Observed:
- Mostly `id-preserved`
- `registry-updated` with `detail: "position updated"` for reordered nodes
- `errors: []`

Status:
- Pass

## Scenario 7: Fully clean pass

Observed:
- Only `id-preserved` actions
- No `id-injected`, `id-regenerated`, `node-soft-deleted`, `registry-updated`
- `errors: []`

Status:
- Functional clean pass (no repairs applied)

## Scenario 8: Parse failure

Input:
- Invalid JSX (`Expected corresponding JSX closing tag ...`)

Observed:
- Manual save catches parse exception before reconciliation
- UI shows save failure path, no crash

Status:
- Pass (graceful failure behavior verified)

---

## Known Behavior Notes

1. Duplicate classification uses inventory/fingerprint matching because classifier signature is inventory-based (not direct AST-path input).
2. `id-preserved` actions are intentionally verbose for auditability.
3. Parse errors in manual save currently fail before adapter-level `parse-failed` report emission.

---

## Suggested Next Enhancements

1. Add grouped action summary in logs (`count by action.type`) for easier QA evidence.
2. Add explicit synthetic reconciliation report for parse-failed manual saves.
3. Add optional “quiet mode” to suppress per-node `id-preserved` actions.
4. Add unit tests for:
- cross-file move
- duplicate resolution
- reorder detection
- unknown-position fallback behavior

