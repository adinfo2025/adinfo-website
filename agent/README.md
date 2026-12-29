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

## Implemented execution milestone

The owner workspace now has a real execution endpoint: `POST /api/agent/tasks/:id/run`.

Registered tools in `src/tools.mjs`:
- `website_audit`: read-only fetch of the fixed ADINFO homepage. It reports HTTP status, title, description, canonical URL, H1 count, image alt coverage, internal-link count and response time. Redirects are not followed.
- `draft_content`: uses Workers AI to prepare an unpublished draft. The result is stored with an explicit note that it has not been sent or published.

The runner only calls registered tools. Unsupported research actions are blocked and recorded; they are not represented as completed. Consequential actions still require approval and remain blocked until a real, permission-scoped executor is connected. Retries skip steps already recorded as completed.

## Cloudflare owner setup required

The repository intentionally does not contain a database ID or owner secret. To enable persistent task history and the owner dashboard:

1. Create a D1 database from the repository environment:
   `npx wrangler d1 create adinfo-agent-db`
2. Add the returned database ID to `wrangler.toml`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "adinfo-agent-db"
   database_id = "PASTE_THE_ID_RETURNED_BY_WRANGLER"
   migrations_dir = "agent/migrations"
   ```
3. Apply the schema:
   `npx wrangler d1 migrations apply adinfo-agent-db --remote`
4. Create a long random owner token and set it as a Worker secret:
   `npx wrangler secret put AGENT_OWNER_TOKEN`
5. Ensure GitHub Actions has `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets with Worker deployment permission, then deploy.

Never put the owner token or database credentials in Git, website HTML, or browser storage. The Agent UI accepts the owner token only in the open page session.

## Current capability boundary

This is a functioning first execution milestone, not yet a full Muse-class agent. Live general web search, external app/browser control, email/message sending, scheduling and background jobs are not connected. Add those only through explicit provider/tool adapters, with least-privilege credentials and approval gates. A market-demand task that needs live search must remain blocked until a search provider is configured; Workers AI drafting is not a substitute for live research.

### Automated D1 bootstrap

A manual GitHub Actions workflow is now provided at `.github/workflows/bootstrap-agent.yml`. It finds or creates the D1 database, writes its binding into `wrangler.toml`, applies `agent/migrations`, and deploys the Worker.

Before running it, confirm the repository Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` exist. The Cloudflare API token needs D1 database read/write and Workers script edit permissions for the correct account.

For owner login, create a separate high-entropy `AGENT_OWNER_TOKEN` value and add it as a GitHub Actions repository secret (Settings → Secrets and variables → Actions → New repository secret). Do not paste it into chat, commit it, or put it in the website. Rerun **Bootstrap ADINFO Agent Database** after adding it; the workflow will install it as a Cloudflare Worker secret. The owner enters that same value into the Agent page when prompted.

The workflow is safe to rerun: it reuses the named D1 database rather than creating a duplicate.
