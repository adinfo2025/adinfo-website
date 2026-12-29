const APPROVAL_ACTIONS = new Set([
  "send_message", "submit_form", "purchase", "book", "delete",
  "change_account", "share_personal_data", "publish", "make_payment"
]);

function clean(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function auditEntry(type, step, at, detail = "") {
  return Object.freeze({
    type,
    stepId: step.id,
    action: step.action,
    at,
    detail: clean(detail, 240)
  });
}

/**
 * Runs only explicitly registered tools. Side-effecting actions stop until the
 * caller supplies an approval for that exact step. Missing tools never count
 * as successful work.
 */
export async function executePlan({
  taskId,
  goal,
  plan,
  tools = {},
  approvals = {},
  completedSteps = [],
  now = () => new Date().toISOString()
}) {
  if (!clean(taskId, 100) || !clean(goal, 2000)) {
    throw new TypeError("Task id and goal are required");
  }
  if (!plan || !Array.isArray(plan.steps) || plan.steps.length < 1 || plan.steps.length > 8) {
    throw new TypeError("A valid plan with 1-8 steps is required");
  }

  const completed = [];
  const audit = [];
  const alreadyCompleted = new Set(completedSteps.map(item => item?.stepId).filter(Boolean));

  for (const [index, step] of plan.steps.entries()) {
    const normalized = {
      id: clean(step?.id, 80) || "step-" + (index + 1),
      action: clean(step?.action, 80).toLowerCase(),
      title: clean(step?.title, 140),
      detail: clean(step?.detail, 500)
    };
    if (!normalized.action || !normalized.title || !normalized.detail) {
      return { status: "failed", completed, audit, error: "Plan contains an incomplete step" };
    }

    if (alreadyCompleted.has(normalized.id)) continue;

    const needsApproval = APPROVAL_ACTIONS.has(normalized.action);
    if (needsApproval && approvals[normalized.id] !== true) {
      audit.push(auditEntry("approval_required", normalized, now(), "Waiting for explicit approval"));
      return {
        status: "waiting_approval",
        completed,
        audit,
        pendingApproval: { stepId: normalized.id, action: normalized.action, title: normalized.title }
      };
    }

    const tool = tools[normalized.action];
    if (typeof tool !== "function") {
      audit.push(auditEntry("blocked", normalized, now(), "No executor is registered for this action"));
      return {
        status: "blocked",
        completed,
        audit,
        blockedStep: normalized.id,
        error: "No executor is registered for: " + normalized.action
      };
    }

    try {
      const output = await tool(Object.freeze({
        taskId: clean(taskId, 100),
        goal: clean(goal, 2000),
        step: Object.freeze(normalized)
      }));
      const result = clean(typeof output === "string" ? output : output?.summary, 5000);
      completed.push({ stepId: normalized.id, action: normalized.action, result, evidence: output?.evidence || null, verification: clean(output?.verification, 500) });
      audit.push(auditEntry("completed", normalized, now(), result));
    } catch (error) {
      const message = clean(error?.message || "Tool execution failed", 240);
      audit.push(auditEntry("failed", normalized, now(), message));
      return { status: "failed", completed, audit, failedStep: normalized.id, error: message };
    }
  }

  return { status: "completed", completed, audit };
}
