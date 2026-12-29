import test from "node:test";
import assert from "node:assert/strict";
import { validatePlan, planGoal } from "../src/planner.mjs";

test("validates and labels consequential steps for approval", () => {
  const plan = validatePlan({summary:"Prepare and send an enquiry",steps:[
    {title:"Find contact details",detail:"Identify the correct recipient",action:"research"},
    {title:"Send enquiry",detail:"Send the approved message",action:"send_message"}
  ]});
  assert.equal(plan.steps[0].requiresApproval,false);
  assert.equal(plan.steps[1].requiresApproval,true);
  assert.equal(plan.execution,"not_started");
});

test("rejects empty or malformed plans", () => {
  assert.throws(() => validatePlan({steps:[]}), /no actionable steps/);
  assert.throws(() => validatePlan({steps:[{title:"Missing detail"}]}), /incomplete/);
});

test("planner sends goal to AI and validates returned JSON", async () => {
  let seen = "";
  const env = {AI:{run:async (_model, input) => {
    seen = input.messages[1].content;
    return {response:JSON.stringify({summary:"Research plan",steps:[
      {title:"Research",detail:"Review reliable sources",action:"research"},
      {title:"Prepare draft",detail:"Create a draft for review",action:"draft"}
    ]})};
  }}};
  const plan = await planGoal(env,"Prepare a market report");
  assert.equal(seen,"Prepare a market report");
  assert.equal(plan.steps.length,2);
});

test("planner refuses to run without a goal or AI binding", async () => {
  await assert.rejects(() => planGoal({}, "Research"), /AI binding/);
  await assert.rejects(() => planGoal({AI:{run:async()=>({response:"{}"})}},""), /goal/);
});
