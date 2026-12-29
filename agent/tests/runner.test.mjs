import test from "node:test";
import assert from "node:assert/strict";
import { executePlan } from "../src/runner.mjs";

const plan = { steps: [
  { id: "step-1", title: "Research", detail: "Read public information", action: "research" },
  { id: "step-2", title: "Send message", detail: "Send only after owner approval", action: "send_message" }
] };
const fixedNow = () => "2026-12-29T10:00:00.000Z";

test("runner executes registered read-only tools and records an audit trail", async () => {
  const seen = [];
  const result = await executePlan({
    taskId: "task-1", goal: "Research and prepare outreach", plan,
    tools: { research: async ({ step }) => { seen.push(step.id); return { summary: "Research completed" }; } },
    now: fixedNow
  });
  assert.deepEqual(seen, ["step-1"]);
  assert.equal(result.status, "waiting_approval");
  assert.equal(result.completed.length, 1);
  assert.equal(result.pendingApproval.stepId, "step-2");
  assert.equal(result.audit[1].type, "approval_required");
});

test("side-effecting tools are not called without exact-step approval", async () => {
  let calls = 0;
  const result = await executePlan({
    taskId: "task-2", goal: "Send an enquiry", plan: { steps: [plan.steps[1]] },
    tools: { send_message: async () => { calls++; return "sent"; } },
    now: fixedNow
  });
  assert.equal(result.status, "waiting_approval");
  assert.equal(calls, 0);
});

test("an explicitly approved step can run only when its tool is registered", async () => {
  let calls = 0;
  const result = await executePlan({
    taskId: "task-3", goal: "Send an enquiry", plan: { steps: [plan.steps[1]] },
    approvals: { "step-2": true },
    tools: { send_message: async () => { calls++; return "sent after approval"; } },
    now: fixedNow
  });
  assert.equal(result.status, "completed");
  assert.equal(calls, 1);
});

test("missing executors are blocked rather than reported as completed", async () => {
  const result = await executePlan({
    taskId: "task-4", goal: "Research", plan: { steps: [plan.steps[0]] }, now: fixedNow
  });
  assert.equal(result.status, "blocked");
  assert.equal(result.completed.length, 0);
  assert.equal(result.blockedStep, "step-1");
});

test("tool failures stop the plan and preserve the failed step in the audit", async () => {
  const result = await executePlan({
    taskId: "task-5", goal: "Research", plan: { steps: [plan.steps[0]] },
    tools: { research: async () => { throw new Error("source unavailable"); } },
    now: fixedNow
  });
  assert.equal(result.status, "failed");
  assert.equal(result.failedStep, "step-1");
  assert.match(result.error, /source unavailable/);
});

test("invalid plans are rejected before any tool can run", async () => {
  let calls = 0;
  await assert.rejects(() => executePlan({
    taskId: "task-6", goal: "Research", plan: { steps: [] },
    tools: { research: async () => { calls++; } }
  }), /valid plan/);
  assert.equal(calls, 0);
});

test("task retries skip previously completed steps",async()=>{
  let calls=0;
  const result=await executePlan({
    taskId:"task-retry",goal:"Create a draft",plan:{steps:[
      {id:"step-1",title:"Audit",detail:"Audit site",action:"website_audit"},
      {id:"step-2",title:"Draft",detail:"Draft report",action:"draft_content"}
    ]},
    completedSteps:[{stepId:"step-1",action:"website_audit",result:"Already done"}],
    tools:{website_audit:async()=>{calls++;return "duplicate";},draft_content:async()=>{calls++;return "draft ready";}},
    now:fixedNow
  });
  assert.equal(result.status,"completed");
  assert.equal(calls,1);
  assert.equal(result.completed[0].stepId,"step-2");
});
