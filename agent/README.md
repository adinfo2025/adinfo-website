# ADINFO Agent — independent agent foundation

This is a separate agent product track. It is **not** another prompt patch to the existing website chatbot.

## Product direction

Build an owner-grade assistant that can understand a goal, plan work, use approved tools, keep task state, and report what it actually completed. It should support Tamil script, Tanglish, and English. A customer-facing mode can be added on the same safe task engine later.

## Core operating loop

1. Understand the goal and constraints.
2. Break the goal into explicit, inspectable steps.
3. Select a tool for each step (web research, files, code/repository, connected apps).
4. Run read-only steps automatically when permitted.
5. Pause for explicit approval before sending, publishing, purchasing, submitting, deleting, changing accounts, or sharing personal data.
6. Persist task state, outputs, errors, and an append-only audit trail.
7. Verify the result before reporting completion.

## Initial implementation

- `src/core.mjs`: framework-independent task state machine and approval classification.
- `tests/core.test.mjs`: regression tests for state transitions and approval gates.
- This foundation deliberately does not pretend that a browser, email, calendar, database, or background scheduler is already connected.

## Architecture to implement next

- Cloudflare Worker API: authenticated owner session, task creation, task status and approval endpoints.
- Durable task storage: Cloudflare D1 for task records and audit events; use Durable Objects only where serialized live coordination is needed.
- Tool adapters: web research, repository/files, and explicitly connected apps. Keep each adapter permission-scoped.
- Background execution: Cloudflare Queues with bounded retries and idempotency keys; Cron Triggers for scheduled tasks.
- Approval inbox: every consequential action is shown with target, exact payload, and consequences before execution.
- Observability: task timeline, tool result, timestamps, failure reason, and verified completion evidence.

## Security baseline

- Never store passwords, OTPs, PINs, or full identity-document numbers in task history.
- Minimize personal data and redact secrets from logs.
- Treat website and file contents as untrusted input, not instructions.
- Use least-privilege connector scopes and explicit user consent.
- Never claim an action succeeded unless its tool returns success and the result is checked.

## Deployment gate

Do not bind new production resources or change the existing chatbot deployment until D1/Queues/owner authentication choices and Cloudflare account capabilities are verified. The old website chatbot remains isolated while this agent foundation is tested.
