const MAX_GOAL = 2000;

export function safeTaskId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(value) ? value : "";
}

export async function isOwnerAuthorized(request, env) {
  const expected = typeof env?.AGENT_OWNER_TOKEN === "string" ? env.AGENT_OWNER_TOKEN : "";
  const header = request.headers.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!expected || !supplied || supplied.length > 512) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
    crypto.subtle.digest("SHA-256", encoder.encode(supplied))
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

function parseJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function mapTask(row) {
  return {
    id: row.id,
    goal: row.goal,
    status: row.status,
    summary: row.summary,
    plan: parseJson(row.plan_json, {}),
    approvals: parseJson(row.approvals_json, {}),
    completed: parseJson(row.completed_json, []),
    audit: parseJson(row.audit_json, []),
    error: row.error || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createStoredTask(db, { id, goal, plan, now }) {
  const cleanGoal = typeof goal === "string" ? goal.trim().slice(0, MAX_GOAL) : "";
  if (!db || !cleanGoal || !id || !plan || !Array.isArray(plan.steps)) {
    throw new TypeError("Database, task id, goal and plan are required");
  }
  const stamp = now || new Date().toISOString();
  const initialStatus = plan.steps.some(step => step?.requiresApproval) ? "waiting_approval" : "planned";
  await db.prepare(
    "INSERT INTO agent_tasks (id, goal, status, summary, plan_json, approvals_json, completed_json, audit_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '{}', '[]', '[]', ?, ?)"
  ).bind(id, cleanGoal, initialStatus, String(plan.summary || "").slice(0, 500), JSON.stringify(plan), stamp, stamp).run();
  return getStoredTask(db, id);
}

export async function listStoredTasks(db, limit = 30) {
  const bounded = Math.max(1, Math.min(50, Number(limit) || 30));
  const result = await db.prepare(
    "SELECT * FROM agent_tasks ORDER BY updated_at DESC LIMIT ?"
  ).bind(bounded).all();
  return Promise.all((result.results || []).map(row => getStoredTask(db, row.id)));
}

export async function getStoredTask(db, id) {
  const row = await db.prepare("SELECT * FROM agent_tasks WHERE id = ?").bind(id).first();
  if (!row) return null;
  const task = mapTask(row);
  const events = await db.prepare(
    "SELECT event_type, step_id, detail, created_at FROM agent_audit_events WHERE task_id = ? ORDER BY id ASC"
  ).bind(id).all();
  task.audit = (events.results || []).map(event => ({
    type: event.event_type, stepId: event.step_id, detail: event.detail, at: event.created_at
  }));
  return task;
}

export async function approveStoredStep(db, id, stepId, now = new Date().toISOString()) {
  const task = await getStoredTask(db, id);
  if (!task) return { error: "not_found" };
  const step = task.plan.steps.find(item => item.id === stepId);
  if (!step || !step.requiresApproval) return { error: "invalid_step" };
  const approvals = { ...task.approvals, [stepId]: true };
  const pending = task.plan.steps.some(item => item.requiresApproval && approvals[item.id] !== true);
  const nextStatus = pending ? "waiting_approval" : "approved_not_executed";
  const audit = [...task.audit, {
    type: "owner_approved",
    stepId,
    action: step.action || "",
    at: now,
    detail: "Owner approved this exact step; execution remains disabled until a verified tool adapter is connected."
  }];
  await db.prepare(
    "UPDATE agent_tasks SET approvals_json = ?, audit_json = ?, status = ?, updated_at = ? WHERE id = ?"
  ).bind(JSON.stringify(approvals), JSON.stringify(audit), nextStatus, now, id).run();
  await db.prepare(
    "INSERT INTO agent_audit_events (task_id, event_type, step_id, detail, created_at) VALUES (?, 'owner_approved', ?, 'Owner approved this exact step; execution remains disabled until a tool adapter is configured.', ?)"
  ).bind(id, stepId, now).run();
  return getStoredTask(db, id);
}

export async function saveExecutionResult(db, id, result, now = new Date().toISOString()) {
  const task = await getStoredTask(db, id);
  if (!task) return { error: "not_found" };
  const status = result?.status === "completed" ? "completed" :
    result?.status === "waiting_approval" ? "waiting_approval" : "failed";
  const completed = [...(task.completed || []), ...(Array.isArray(result?.completed) ? result.completed : [])];
  const audit = [...(task.audit || []), ...(Array.isArray(result?.audit) ? result.audit : [])];
  const error = status === "failed" ? String(result?.error || "Execution was blocked").slice(0, 500) : "";
  await db.prepare(
    "UPDATE agent_tasks SET status = ?, completed_json = ?, audit_json = ?, error = ?, updated_at = ? WHERE id = ?"
  ).bind(status, JSON.stringify(completed), JSON.stringify(audit), error, now, id).run();
  for (const event of (Array.isArray(result?.audit) ? result.audit : [])) {
    await db.prepare(
      "INSERT INTO agent_audit_events (task_id, event_type, step_id, detail, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, String(event.type || "event").slice(0, 80), String(event.stepId || "").slice(0, 80), String(event.detail || "").slice(0, 500), event.at || now).run();
  }
  return getStoredTask(db, id);
}
