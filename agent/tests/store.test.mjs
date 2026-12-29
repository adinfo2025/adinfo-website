import test from "node:test";
import assert from "node:assert/strict";
import { approveStoredStep, createStoredTask, getStoredTask, listStoredTasks, safeTaskId, saveExecutionResult } from "../src/store.mjs";

function makeDb() {
  const rows = new Map();
  const events = [];
  return {
    rows, events,
    prepare(sql) {
      return { bind(...args) {
        return {
          async run() {
            if (sql.startsWith("INSERT INTO agent_tasks")) {
              const [id,goal,status,statusSummary,planJson,createdAt,updatedAt]=args;
              rows.set(id,{id,goal,status,summary:statusSummary,plan_json:planJson,approvals_json:"{}",completed_json:"[]",audit_json:"[]",error:"",created_at:createdAt,updated_at:updatedAt});
            } else if (sql.startsWith("UPDATE agent_tasks")) {
              if (args.length===6) { const [status,completed,audit,error,updatedAt,id]=args; const row=rows.get(id); Object.assign(row,{status,completed_json:completed,audit_json:audit,error,updated_at:updatedAt}); }
              else { const [approvals,audit,status,updatedAt,id]=args; const row=rows.get(id); Object.assign(row,{approvals_json:approvals,audit_json:audit,status,updated_at:updatedAt}); }
            } else if (sql.startsWith("INSERT INTO agent_audit_events")) events.push(args.length===3 ? [args[0],"owner_approved",args[1],"Owner approved this exact step; execution remains disabled until a tool adapter is configured.",args[2]] : args);
            return { success:true };
          },
          async first() { return rows.get(args[0]) || null; },
          async all() {
            if (sql.startsWith("SELECT event_type")) return {results:events.filter(item=>item[0]===args[0]).map(item=>({event_type:item[1],step_id:item[2],detail:item[3],created_at:item[4]}))};
            return {results:[...rows.values()]};
          }
        };
      }};
    }
  };
}

test("task ids accept only safe identifiers",()=>{
  assert.equal(safeTaskId("task_12345678"),"task_12345678");
  assert.equal(safeTaskId("../secret"),"");
});
test("creates, retrieves and lists a stored task",async()=>{
  const db=makeDb(); const plan={summary:"Research",steps:[{id:"step-1",requiresApproval:false}]};
  const created=await createStoredTask(db,{id:"task_12345678",goal:"Research local demand",plan,now:"2026-12-29T10:00:00Z"});
  assert.equal(created.status,"planned");
  assert.equal((await getStoredTask(db,created.id)).goal,"Research local demand");
  assert.equal((await listStoredTasks(db)).length,1);
});
test("approves only an exact approval-required step and audits it",async()=>{
  const db=makeDb(); const plan={summary:"Plan",steps:[{id:"step-1",requiresApproval:true,action:"publish"}]};
  await createStoredTask(db,{id:"task_12345678",goal:"Publish a post",plan});
  const result=await approveStoredStep(db,"task_12345678","step-1");
  assert.equal(result.approvals["step-1"],true);
  assert.equal(result.status,"approved_not_executed");
  assert.equal(result.audit.length,1);
  assert.equal(result.audit[0].type,"owner_approved");
  assert.equal(db.events.length,1);
});
test("rejects unknown and non-approval steps",async()=>{
  const db=makeDb(); const plan={summary:"Plan",steps:[{id:"step-1",requiresApproval:false}]};
  await createStoredTask(db,{id:"task_12345678",goal:"Research",plan});
  assert.deepEqual(await approveStoredStep(db,"task_12345678","step-1"),{error:"invalid_step"});
  assert.deepEqual(await approveStoredStep(db,"task_12345678","step-2"),{error:"invalid_step"});
});

test("persists execution status, evidence and audit events",async()=>{
  const db=makeDb();
  const plan={summary:"Audit",steps:[{id:"step-1",requiresApproval:false,action:"website_audit"}]};
  await createStoredTask(db,{id:"task_87654321",goal:"Audit ADINFO website",plan});
  const saved=await saveExecutionResult(db,"task_87654321",{
    status:"completed",
    completed:[{stepId:"step-1",action:"website_audit",result:"Audit completed",evidence:{httpStatus:200},verification:"Fetched live page"}],
    audit:[{type:"completed",stepId:"step-1",detail:"Audit completed",at:"2026-12-29T12:00:00Z"}]
  },"2026-12-29T12:00:00Z");
  assert.equal(saved.status,"completed");
  assert.equal(saved.completed[0].evidence.httpStatus,200);
  assert.equal(saved.audit[0].type,"completed");
});
