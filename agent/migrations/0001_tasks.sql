PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS agent_tasks (
  id TEXT PRIMARY KEY,
  goal TEXT NOT NULL CHECK(length(goal) <= 2000),
  status TEXT NOT NULL CHECK(status IN ('queued','planned','planning','waiting_approval','approved_not_executed','running','completed','failed','cancelled')),
  summary TEXT NOT NULL DEFAULT '',
  plan_json TEXT NOT NULL DEFAULT '{}',
  approvals_json TEXT NOT NULL DEFAULT '{}',
  completed_json TEXT NOT NULL DEFAULT '[]',
  audit_json TEXT NOT NULL DEFAULT '[]',
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_tasks_updated ON agent_tasks(updated_at DESC);

CREATE TABLE IF NOT EXISTS agent_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL REFERENCES agent_tasks(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  step_id TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_audit_task ON agent_audit_events(task_id, id);
