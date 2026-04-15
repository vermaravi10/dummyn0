# N0 Frontend Guide

This document is the authoritative guide for the N0 frontend repository.
It defines architecture, standards, constraints, and non-goals to ensure the frontend remains fast, secure, predictable, and production-grade.

This guide applies ONLY to the frontend repository.
Backend, AI, DevOps, and MLOps are owned by separate teams.

---

## 1. Product & System Overview

N0 is an AI-powered application builder where users describe ideas and receive fully functional web applications.

The frontend is a deterministic renderer, not a decision-maker.

### Frontend Responsibilities

- Render UI strictly based on backend + LLM events
- Consume Server-Sent Events (SSE)
- Render preview URLs explicitly provided by backend
- Follow Figma designs exactly
- Maintain high performance and responsiveness

### What the Frontend Must NOT Do

- Infer intent or missing events
- Interact directly with LLMs
- Perform build, deploy, or execution logic
- Contain backend or orchestration logic

---

## 2. Architecture & Ownership Model

### Ownership Boundaries

**LLM**

- Defines intent
- Emits events
- Generates code
- Owns event names and ordering

**Backend**

- Orchestration layer
- Auth and DB operations
- Builds and runs apps in external containers
- Streams events and preview URLs via SSE

**Frontend**

- Pure UI renderer
- Event consumer
- No orchestration or inference

No layer may infer responsibility of another.

---

## 3. Streaming & Event Model (SSE)

- Server-Sent Events (SSE) are the only streaming mechanism
- Events are authoritative
- Frontend reacts strictly to received events
- Preview URLs must come explicitly from backend events
- No polling, guessing, or fallback inference

If an event is missing, it is treated as **not occurred**.

---

## 4. LLM & Backend Contract

### Event Ownership

- Event names are defined by the LLM
- Event ordering is defined by the LLM
- Backend must pass events as-is
- Frontend treats event names as opaque identifiers

### File Generation

- Files may be emitted fully or as ordered chunks
- Each chunk must include:
  - `file_path`
  - `chunk_index`
  - `total_chunks`

Backend assembles files deterministically.  
Frontend must never stitch or reconstruct files.

### Failure Handling

- Missing or out-of-order chunks abort file write
- Backend may request re-emission
- Frontend only renders final state

---

## 5. Folder Structure & Rationale

All frontend code lives under `src/`.

### src/app

- Next.js App Router
- Routes, layouts, pages
- Loading and error boundaries
- No business logic

### src/components

- Pure, reusable UI components
- Grouped by feature/domain
- No API calls
- No orchestration logic

### src/components/ui

- shadcn/ui primitives only
- No feature logic
- No backend assumptions

### src/stores

- Zustand stores only
- Domain-based separation
- Metadata only
- No large objects or file trees

### src/hooks

- Shared reusable hooks
- Logic extracted from components

### src/lib

- API wrappers
- Utilities
- Helper functions
- Side effects live here

Do NOT create new top-level folders without approval.

---

## 6. React & Rendering Standards

| Item               | Rule                        | Notes                      |
| ------------------ | --------------------------- | -------------------------- |
| Component Style    | Functional Components ONLY  | No class components        |
| Rendering Strategy | Prefer Server Components    | Next.js App Router         |
| UI-heavy Screens   | Must be Client Components   | Editor, Preview, Deploy UI |
| Async UI           | Use Suspense                | Avoid custom loaders       |
| Effects            | Avoid unnecessary useEffect | Prefer derived state       |

---

## 7. State Management (Zustand)

| Item            | Rule                            | Notes                        |
| --------------- | ------------------------------- | ---------------------------- |
| Large Objects   | Never store file trees or diffs | Keep memory small            |
| Store Structure | Separate stores per domain      | useUserStore, useEditorStore |
| Selectors       | Always use selectors            | Prevent re-render cascades   |
| Persistence     | Lightweight metadata only       | No project files             |
| Sharing State   | No global store abuse           | Prefer per-module stores     |

---

## 8. API Integration Rules

| Item                    | Rule                   | Notes                   |
| ----------------------- | ---------------------- | ----------------------- |
| API Calls in Components | Not allowed            | Must use `/lib/api`     |
| API Wrapper             | Centralized `/lib/api` | Standard functions only |
| Retry Logic             | Only idempotent APIs   | GET, metadata           |
| Code Generation APIs    | MUST NOT retry         | Prevent duplicates      |

Example:

```ts
const res = await api.post("/generate-plan", payload);
```
