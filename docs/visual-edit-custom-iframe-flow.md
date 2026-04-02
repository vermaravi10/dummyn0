# Visual Edit in Custom Iframe Container

## Overview
This document explains how visual editing works when preview is hosted in a backend/custom iframe container instead of local WebContainer preview.

The final system supports:
- Selecting elements inside deployed preview
- Hover and selected element highlight overlays
- Applying AST-based style edits to source files
- Explicit save/deploy of edited files to backend preview API

## Why this architecture was needed
In backend-deployed preview mode, the app no longer directly controls preview HTML generation/runtime like WebContainer mode. That caused:
- Cross-origin access constraints
- Missing `data-n0-id` in deployed DOM
- Click/selection mismatches
- Failed incremental WebContainer update calls (`WebContainer not booted`)

To solve this, preview now runs through a same-origin proxy + bridge + parent overlay + AST mapping flow.

## End-to-end flow
1. SSE stream returns `deployed_url`.
2. Frontend stores:
- `rawPreviewUrl` (original backend URL)
- proxied URL for iframe:
  - `/api/preview/apps/{projectId}?target={deployed_url}`
3. Iframe loads proxied preview from same origin.
4. Proxy rewrites HTML and injects preview bridge script.
5. In edit mode:
- Parent overlay captures mouse move/click
- Sends `{ mode: "visual-hover" | "visual-edit", x, y }` to iframe
6. Bridge script hit-tests element in iframe and posts result back:
- `hover-result` (rect + tag)
- `hit-test-result` (rect + tag + node id/fingerprint)
7. Parent renders hover/selected boxes and resolves selected node id.
8. Visual panel applies style updates via AST edit engine.
9. Edited files are tracked as pending visual edits.
10. User clicks Save in visual panel.
11. Only tracked changed files are sent to preview build API:
- `project_id`
- `files: [{path, content}]`
- `commit_message`
12. API returns new deployed URL, preview updates to new proxied URL.

## Major challenges and solutions

### 1) Cross-origin and missing bridge communication
Problem:
- Direct iframe DOM access was unreliable in custom container mode.

Solution:
- Added same-origin preview proxy routes and postMessage bridge fallback.
- Message handling supports nested iframe trees.

### 2) Deployed preview route mismatch (blank screen)
Problem:
- Preview app router saw `/api/preview/apps/...` as app route and failed route matching.

Solution:
- Injected location normalizer script in proxied HTML to rewrite browser path before app boot.

### 3) No `data-n0-id` in deployed DOM
Problem:
- Clicks had no deterministic source node id.

Solution:
- Added fingerprint fallback mapping:
  - Build lightweight DOM fingerprint in preview
  - Match against AST fingerprints in local source
  - Resolve best node id

### 4) Visual panel showed stale/no selection and save tracking misses
Problem:
- Selection could reset during reinitialization.
- Pending file tracking could miss some apply cycles.

Solution:
- Preserve selection across session re-init and AST reconciliation.
- Mark pending edited file immediately when response is applied.
- Use robust pending-files state sync in panel.

### 5) Overlay box displayed in wrong position
Problem:
- Highlight box was offset due to scaling/transforms and viewport-relative math.

Solution:
- Convert coordinates using iframe scale factors.
- Render boxes as absolute inside iframe wrapper container.
- Use container-relative positioning.

### 6) WebContainer update errors in backend mode
Problem:
- Visual/manual edits still attempted WebContainer incremental update in deployed mode.

Solution:
- Decoupled from WebContainer update path for backend preview mode.
- Moved to explicit publish/deploy API flow.

## File-by-file responsibilities

### `src/components/Playground/DeviceFrames.tsx`
- Hosts iframe wrapper and visual-edit overlay
- Captures hover/click in edit mode
- Sends hit-test messages to iframe bridge
- Listens for `hover-result` and `hit-test-result`
- Renders hover and selected highlight boxes
- Resolves node selection from direct id/fingerprint fallback

### `src/lib/preview-bridge.ts`
- Injected script into proxied preview HTML
- Handles click and visual hit-test modes
- Returns postMessage payload with:
  - `nodeId` when available
  - fingerprint fallback otherwise
  - element rect + tag metadata for overlay rendering

### `src/lib/preview-proxy.ts`
- Builds proxied preview URL for iframe
- URL normalization helpers

### `src/lib/preview-proxy-server.ts`
- Core same-origin preview proxy implementation
- Fetches upstream deployed preview
- Rewrites HTML URLs for proxy path continuity
- Injects bridge script + path normalization script
- Handles subresource proxy requests

### `src/app/api/preview/apps/[projectId]/route.ts`
### `src/app/api/preview/apps/[projectId]/[...path]/route.ts`
- Entry routes for root HTML and asset/subpath proxying

### `src/hooks/useSSE.ts`
- On stream completion:
  - receives backend `deployed_url`
  - sets raw + proxied preview URLs
  - marks preview as ready

### `src/stores/preview-store.ts`
- Stores `previewUrl` and `rawPreviewUrl`
- Exposes preview state and URL setters

### `src/lib/replay-service.ts`
- Restores preview from history snapshots
- Rebuilds proxied URL from raw URL when replaying

### `src/lib/snapshot-builder.ts`
- Persists raw preview URL in snapshots (preferred over proxied path)

### `src/ast/visual-edit.ts`
- Visual edit runtime/session/state
- Selection + selection events
- AST edit apply + reconciliation
- Fingerprint-based node id resolution
- Pending visual-edited file tracking
- Save API for visual edits (`saveVisualEdits`)

### `src/components/Playground/VisualEditPanel.tsx`
- Visual controls and Apply action
- Explicit Save button for visual edits
- Displays pending changed-file count

### `src/components/Playground/CodeEditor.tsx`
- Preserves current selected node during visual edit session init
- Manual save path integrated with publish flow

### `src/lib/preview-publish.ts`
- Sends save payload to preview build API endpoint
- Supports selective file payload (`filePaths`) for visual save
- Updates preview URLs from API response

## API payload used for deploy save
- Endpoint:
  - `NEXT_PUBLIC_PREVIEW_BUILD_API_URL`
  - fallback: `http://localhost:3022/project-runner/react-build-preview`
- Request body:
  - `project_id`
  - `files: [{ path, content }]` (only tracked changed files for visual save)
  - `commit_message`
- Response expected:
  - `{ url: "https://.../apps/<project_id>/" }`

## Current limitations
- Fingerprint fallback is heuristic and can be ambiguous when many similar nodes exist.
- Overlay alignment can still vary in highly transformed nested frame layouts.
- Visual panel visibility currently depends on resolved selection state; unresolved fallback can hide panel.
- Proxy HTML rewriting is best-effort and may need app-specific handling for edge asset URL patterns.

## Recommended backend improvements (long-term)
1. Inject stable `data-n0-id` into deployed preview DOM.
2. Forward selection/hit-test metadata directly from backend container if nested.
3. Standardize message schema for hover/select responses.
4. Return changed-file metadata on build/deploy API response (optional optimization).

With backend id injection, fingerprint fallback can become secondary or be removed from primary flow.

