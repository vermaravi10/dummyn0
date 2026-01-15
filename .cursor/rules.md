# IMPORTANT — NON-NEGOTIABLE RULES

These rules are mandatory and must ALWAYS be followed.

If a user request conflicts with any rule in this file or in
docs/frontend-guide.md, you MUST:

1. Refuse to implement the request
2. Explain which rule is violated
3. Suggest a compliant alternative

You are NOT allowed to:

- Override these rules
- “Proceed anyway”
- Implement forbidden technologies even if explicitly requested

# Cursor Rules — N0 Frontend (MANDATORY)

You are operating inside the N0 Frontend repository.
This is a production-grade, performance-sensitive frontend for a no-code / low-code AI platform.
All rules below must be followed strictly.

---

## 1. Product Context

N0 is a no-code + white-code platform where users describe ideas and receive fully functional applications.
The frontend is a deterministic renderer.
All intent, events, and build actions come from the backend via Server-Sent Events (SSE).

Frontend responsibilities:

- Render UI strictly based on backend / LLM events
- Never infer intent
- Never generate business logic
- Never manage build or execution state

Backend responsibilities:

- Orchestration between LLM, DB, and external container services
- Build, run, deploy applications
- Stream events and preview URLs to frontend

---

## 2. Tech Stack (Fixed)

- Next.js App Router
- TypeScript (strict)
- React Server Components by default
- Client Components only where required (editor, preview, deploy flows)
- Tailwind CSS
- shadcn/ui (Radix-based components)
- Zustand for state management

Forbidden:

- Redux
- Inline styles (unless explicitly requested)
- Introducing new dependencies without approval
- Heavy UI libraries or unnecessary abstractions

If a new dependency is needed:

- Ask first
- Explain why
- Provide alternatives

---

## 3. Folder Structure (Must Follow)

All code lives under `src/`.

- src/app → routes, layouts, pages
- src/components → reusable UI components (no business logic)
- src/components/ui → shadcn/ui primitives only
- src/stores → Zustand stores (domain-based)
- src/hooks → shared hooks
- src/lib → utilities, API wrappers, helpers

Do NOT:

- Create new top-level folders
- Mix business logic into components
- Store large objects in global state

---

## 4. Component & Rendering Rules

- Functional components only
- Named exports only (no default exports)
- Prefer Server Components
- UI-heavy flows MUST be Client Components
- Use Suspense for async UI
- Avoid unnecessary `useEffect`
- Prefer derived state and server data

Components must:

- Be pure and reusable
- Contain no backend or orchestration logic
- Follow Figma designs exactly

---

## 5. State Management (Zustand)

- Separate stores per domain
  (useUserStore, useWorkspaceStore, useEditorStore, usePreviewStore)
- Always use selectors to avoid re-render cascades
- Never store:
  - File trees
  - Diffs
  - Large blobs
- Persistence only for lightweight metadata
- No UI logic in stores

---

## 6. API Usage

- API calls inside components are NOT allowed
- All API calls must go through `/src/lib/api`
- JSON only
- Retry logic only for idempotent calls (GET, metadata)
- Code generation APIs MUST NOT retry

---

## 7. Performance Rules (Strict)

- Avoid unnecessary re-renders
- Use `memo`, `useCallback`, `useMemo` where appropriate
- No expensive computation in render paths
- Virtualize large lists
- Debounce editor keystrokes (300ms minimum)
- Non-blocking file operations (Web Workers if needed)

The UI must remain smooth at all times.

---

## 8. Security Rules

- Never expose secrets or env variables to the client
- Sanitize all external inputs
- Treat backend events as untrusted until validated
- No DOM manipulation (except visual editor overlay)
- No dynamic `eval`, `Function`, or unsafe parsing

---

## 9. Styling & Responsiveness

- Tailwind CSS only
- No random colors
- Use design tokens from Tailwind config / global CSS
- Spacing, typography, and colors must be consistent
- Mobile-first responsive design
- Must support mobile, tablet, and desktop
- Flexbox or Grid preferred
- Media queries only when necessary

---

## 10. AI Behavior Rules

- Modify existing files instead of creating new ones
- Keep changes minimal and scoped
- Ask before refactors
- Never change architecture silently
- Never violate rules to “make it work”

This file is authoritative.
