# N0-frontend

Frontend for **N0** – an AI-powered No-code coding” platform (chat + code + live preview).  
Built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **Zustand**, and **Axios**.

---

## Tech Stack

**Core**

- **Framework:** Next.js `16.0.6` (App Router, ESM / `"type": "module"`)
- **Language:** TypeScript `^5`
- **Runtime:** React `19.2.0`, React DOM `19.2.0`

**Styling & UI**

- **Tailwind CSS:** `^3.4.18`
- **PostCSS / tooling:**
  - `@tailwindcss/postcss` `^4`
  - `postcss` `^8.5.6`
  - `autoprefixer` `^10.4.22`
- **Component system:** [shadcn/ui](https://ui.shadcn.com/)
  - `@radix-ui/react-slot` `^1.2.4`
  - `class-variance-authority` `^0.7.1`
  - `clsx` `^2.1.1`
  - `tailwind-merge` `^3.4.0`
  - `tailwindcss-animate` `^1.0.7`
- **Icons:** `lucide-react` `^0.555.0`

**State & Data**

- **State management:** `zustand` `^5.0.9`
- **HTTP client:** `axios` `^1.13.2`

**Tooling**

- **Linting:** `eslint` `^9`, `eslint-config-next` `16.0.6`
- **Types:** `@types/node` `^20`, `@types/react` `^19`, `@types/react-dom` `^19`
- **React compiler (opt-in):** `babel-plugin-react-compiler` `1.0.0`

---

## Getting Started

### Prerequisites

- **Node.js:** `>= 20`
- **npm** (bundled with Node)

### Install dependencies

```bash
npm install
```

---

## Frontend Documentation Template

Use this template whenever creating feature documentation via Codex or any prompt.

### 1. Task Details

- `Task Name:`
- `Sprint #:`
- `Monday.dev Link:`
- `Developer:`
- `Date Started:`
- `Date Completed:`

Example:

Task 1:

- `Task Name:` Initialize Next.js app + Tailwind theme
- `Sprint #:` 0
- `Monday.dev Link:` https://nmdc-data-centre-pvt-ltd.monday.com/boards/5025405670/pulses/2517750321
- `Developer:` Anuja Padhye
- `Date Started:` 2nd December 2025
- `Date Completed:` 4th December 2025

### 2. Purpose of This Task

(2-3 lines max; simple language)

What is the user-facing or functional objective of this implementation?

Example: "Add validation for email field in signup form to prevent invalid formats."

Task 1: Next.js app + Tailwind theme  
To setup the Nextjs repo

### 3. Affected Screens / Components

List all React components, pages, modals, or reusable components touched.

Example:

- `app/signup/page.tsx`
- `components/ui/input.tsx`

### 4. Behaviour Added or Modified

(Short bullets: simple + clear)

Describe exactly what changed in terms of UI behavior or logic.

Example:

- Added new email validation rule (regex + required check).
- Disabled "Continue" button until form is valid.

### 5. Validations & Rules

Document all rules, constraints, and state conditions.

Example:

- Field cannot be empty.
- Must contain `@`.

### 6. API Integrations / Dependencies

State which APIs this component interacts with.

Example:

- Calls `POST /auth/signup`

### 7. Temporary UI States

Quick list of state behaviours.

- `Loading:`
- `Error:`
- `Disabled:`
- `Empty:`
- `Success:`

### 8. Edge Cases Considered

(3-5 short points max)

Example:

- User edits input while API request is in progress -> button disabled.
- API returns HTML error text -> show generic error.

### 9. Known Limitations / TODOs

Identify anything intentionally left incomplete or pending.

Example:

- Future enhancement: add domain-specific suggestions.

### 10. Testing Notes (QA Helper)

Write 3-5 steps for QA or future devs to quickly verify.

Example:

1. Enter invalid email -> should show error.
2. Click submit -> loading spinner should appear.
