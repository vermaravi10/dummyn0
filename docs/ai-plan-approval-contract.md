# AI Plan Event + Approval Contract

This document defines a small contract between frontend and AI/backend for AI-generated plans and user approval flow.

## 1) SSE Event From Backend -> Frontend

When AI generates a proposed plan, backend emits an SSE event with:

```json
{
  "event_type": "plan",
  "payload": {
    "id": "plan_123",
    "content": "Step 1: ...\nStep 2: ...\nStep 3: ..."
  }
}
```

### Fields
- `event_type`: must be `"plan"`.
- `payload.id`: unique plan id (string), used later for approval/rejection.
- `payload.content`: full plan text (string), rendered in chat as a separate plan component.

## 2) Frontend Action (Approve / Decline)

User sees the plan card in chat and can choose:
- `approve`
- `decline`

On either action, frontend calls the same generate API used for follow-up responses, and includes `plan_approval`.

## 3) Generate API Request Extension (Frontend -> Backend)

Keep existing follow-up payload contract unchanged, and add optional `plan_approval`:

```json
{
  "project_id": "prj_abc",
  "chat_id": "conversation_123",
  "responses": [],
  "prompt": "",
  "plan_approval": {
    "id": "plan_123",
    "selection": "approve"
  }
}
```

### `plan_approval` schema
```json
{
  "id": "string",
  "selection": "approve | decline"
}
```

### Notes
- `plan_approval` is sent when user clicks either action.
- Backend should use `plan_approval.id` to identify which plan was acted on.
- Existing `responses` behavior remains as-is.
- `selection` enum is strictly: `"approve"` or `"decline"`.

