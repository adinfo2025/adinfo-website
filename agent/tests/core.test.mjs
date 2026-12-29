import test from "node:test";
import assert from "node:assert/strict";
import { createTask, transitionTask, requiresApproval } from "../src/core.mjs";

test("creates a durable task record with a stable state shape", () => {
  const task = createTask({ id: "task-1", goal: "Research local CCTV demand", createdAt: "2026-12-29T09:00:00.000Z" });
  assert.equal(task.id, "task-1");
  assert.equal(task.status, "queued");
  assert.deepEqual(task.steps, []);
  assert.equal(task.approval, null);
});

test("task transitions reject invalid state changes", () => {
  const task = createTask({ id: "task-2", goal: "Prepare a business report", createdAt: "2026-12-29T09:00:00.000Z" });
  assert.throws(() => transitionTask(task, "completed"), /Invalid task transition/);
  assert.equal(transitionTask(task, "planning").status, "planning");
});

test("external side effects and sensitive actions require approval", () => {
  assert.equal(requiresApproval({ kind: "send_message" }), true);
  assert.equal(requiresApproval({ kind: "submit_form" }), true);
  assert.equal(requiresApproval({ kind: "purchase" }), true);
  assert.equal(requiresApproval({ kind: "search_web" }), false);
  assert.equal(requiresApproval({ kind: "summarize_file" }), false);
});

test("task transitions preserve immutable audit events", () => {
  const task = createTask({ id: "task-3", goal: "Draft a plan", createdAt: "2026-12-29T09:00:00.000Z" });
  const next = transitionTask(task, "planning", { at: "2026-12-29T09:01:00.000Z", note: "Planner started" });
  assert.equal(task.status, "queued");
  assert.equal(next.status, "planning");
  assert.equal(next.audit.length, 1);
  assert.equal(next.audit[0].note, "Planner started");
});
