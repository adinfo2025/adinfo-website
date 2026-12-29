const TRANSITIONS = {
  queued: new Set(["planning", "cancelled"]),
  planning: new Set(["waiting_approval", "running", "failed", "cancelled"]),
  waiting_approval: new Set(["running", "cancelled", "failed"]),
  running: new Set(["waiting_approval", "completed", "failed", "cancelled"]),
  completed: new Set(),
  failed: new Set(["queued", "cancelled"]),
  cancelled: new Set()
};

const APPROVAL_REQUIRED = new Set([
  "send_message", "submit_form", "purchase", "book", "delete",
  "change_account", "share_personal_data", "publish", "make_payment"
]);

export function createTask({ id, goal, createdAt }) {
  if (!id || !goal || !createdAt) throw new TypeError("Task id, goal and createdAt are required");
  return {
    id, goal, status: "queued", createdAt, updatedAt: createdAt,
    steps: [], approval: null, audit: []
  };
}

export function requiresApproval(action) {
  return APPROVAL_REQUIRED.has(String(action?.kind || "").toLowerCase());
}

export function transitionTask(task, nextStatus, event = null) {
  if (!task || !TRANSITIONS[task.status]?.has(nextStatus)) {
    throw new Error(`Invalid task transition: ${task?.status || "unknown"} -> ${nextStatus}`);
  }
  const audit = event ? [...task.audit, Object.freeze({ ...event, from: task.status, to: nextStatus })] : task.audit;
  return { ...task, status: nextStatus, updatedAt: event?.at || task.updatedAt, audit };
}
