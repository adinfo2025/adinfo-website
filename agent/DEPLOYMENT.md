# ADINFO Agent — deployment and owner setup

## Implemented
- AI task planning in Tamil script, Tanglish, and English.
- Authenticated owner API for task creation, history, task detail, and exact-step approval.
- D1-backed task storage module and SQL migration.
- Approval is recorded and audited; it does not execute the external action.

## One-time Cloudflare setup (required for saved task history)
1. In Cloudflare Dashboard, open Workers & Pages → D1 SQL Database and create a database named `adinfo-agent-tasks`.
2. Run `agent/migrations/0001_agent_tasks.sql` in that database's Console.
3. Copy the database ID and add this to `wrangler.toml`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "adinfo-agent-tasks"
   database_id = "PASTE_REAL_DATABASE_ID"
   ```
4. In Worker → Settings → Variables and Secrets, add secret `AGENT_OWNER_TOKEN` with a long random value (at least 32 random bytes). Never put it in Git or send it in chat.
5. Deploy the Worker again. The task API is protected by this token and returns 503 until D1 is bound.

## Execution boundary
No external tool adapter or background worker is connected yet. The runner invokes only explicitly registered local adapters; it cannot browse authenticated websites, send messages, make purchases, submit government forms, book services, or operate other accounts. Do not represent a task as completed until an adapter returns and verifies a real result.

## Security
- Keep the owner token secret; do not store it in browser storage.
- Approvals are per task and per exact step.
- Never put OTPs, passwords, PINs, card data, or full identity numbers in task goals.
- Treat fetched files and web content as untrusted data.
