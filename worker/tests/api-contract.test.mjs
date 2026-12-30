import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

const ORIGIN = "https://www.adinfo.in";
const AI = { async run() { return { response: "A clear test answer." }; } };

function request(path = "/api/ask", { method = "POST", origin = ORIGIN, body = { message: "Explain gravity" }, rawBody, authorization } = {}) {
  const headers = {};
  if (origin !== null) headers.Origin = origin;
  if (authorization) headers.Authorization = authorization;
  if (rawBody === undefined && body !== undefined) headers["Content-Type"] = "application/json";
  return new Request("https://worker.example" + path, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body)
  });
}

test("preflight requests return 204 with the allowed origin and required methods", async () => {
  const response = await worker.fetch(request("/api/ask", { method: "OPTIONS" }), { AI });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.match(response.headers.get("Access-Control-Allow-Methods"), /POST/);
});

test("requests from an unapproved website origin are rejected", async () => {
  const response = await worker.fetch(request("/api/ask", { origin: "https://malicious.example" }), { AI });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Origin not allowed" });
});

test("unknown API paths return a structured 404", async () => {
  const response = await worker.fetch(request("/unknown"), { AI });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Not found" });
});

test("GET requests to the chat endpoint are rejected", async () => {
  const getRequest = new Request("https://worker.example/api/ask", { method: "GET", headers: { Origin: ORIGIN } });
  const response = await worker.fetch(getRequest, { AI });
  assert.equal(response.status, 405);
  assert.deepEqual(await response.json(), { error: "Method not allowed" });
});

test("malformed JSON is rejected without invoking the model", async () => {
  let calls = 0;
  const response = await worker.fetch(request("/api/ask", { rawBody: "{" }), {
    AI: { async run() { calls++; return { response: "unexpected" }; } }
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Invalid JSON body" });
  assert.equal(calls, 0);
});

test("empty and non-string messages are rejected without invoking the model", async () => {
  for (const body of [{ message: "   " }, { message: 123 }, { message: null }]) {
    let calls = 0;
    const response = await worker.fetch(request("/api/ask", { body }), {
      AI: { async run() { calls++; return { response: "unexpected" }; } }
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Please enter a question" });
    assert.equal(calls, 0);
  }
});

test("missing AI binding returns a safe 503 response", async () => {
  const response = await worker.fetch(request(), {});
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "AI binding is not configured" });
});

test("public responses are JSON, non-cacheable, and expose the deployed build identifier", async () => {
  const response = await worker.fetch(request(), { AI });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type"), /application\/json/);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.ok(response.headers.get("X-ADINFO-AI-Build"));
  assert.deepEqual(await response.json(), { answer: "A clear test answer." });
});

test("AI returning no usable text produces a safe 502 response", async () => {
  const response = await worker.fetch(request(), { AI: { async run() { return {}; } } });
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "The AI returned an empty response" });
});

test("ADINFO Agent planning endpoint returns a structured plan without executing actions", async () => {
  let calls = 0;
  const response = await worker.fetch(request("/api/agent/plan", { body: { goal: "Research CCTV demand in Theni" }, authorization: "Bearer test-owner-secret" }), {
    AI: { async run(_model, input) {
      calls++;
      assert.match(input.messages[1].content, /Research CCTV demand in Theni/);
      return { response: JSON.stringify({ summary: "Research first", steps: [
        { title: "Review demand", detail: "Collect public market signals", action: "research" },
        { title: "Prepare outreach", detail: "Draft an enquiry for owner review", action: "send_message" }
      ] }) };
    } },
    AGENT_OWNER_TOKEN: "test-owner-secret"
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.plan.execution, "not_started");
  assert.equal(data.plan.steps[0].requiresApproval, false);
  assert.equal(data.plan.steps[1].requiresApproval, true);
  assert.equal(calls, 1);
});

test("ADINFO Agent planning endpoint rejects empty goals without invoking AI", async () => {
  let calls = 0;
  const response = await worker.fetch(request("/api/agent/plan", { body: { goal: "  " }, authorization: "Bearer test-owner-secret" }), {
    AI: { async run() { calls++; return { response: "{}" }; } },
    AGENT_OWNER_TOKEN: "test-owner-secret"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Please describe the task you want planned" });
  assert.equal(calls, 0);
});


test("Agent task history is protected by owner authentication", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/agent/tasks", {
    method: "GET", headers: { Origin: ORIGIN }
  }), {});
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "Owner authentication required" });
});

test("Agent task history fails closed when D1 is not configured", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/agent/tasks", {
    method: "GET", headers: { Origin: ORIGIN, Authorization: "Bearer test-owner-secret" }
  }), { AGENT_OWNER_TOKEN: "test-owner-secret" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /D1 binding DB is required/);
});

test("Agent task creation requires owner authentication before invoking AI", async () => {
  let calls = 0;
  const response = await worker.fetch(request("/api/agent/tasks", { body: { goal: "Prepare a business plan" } }), {
    AI: { async run() { calls++; return { response: "{}" }; } }
  });
  assert.equal(response.status, 401);
  assert.equal(calls, 0);
});

test("customer enquiry requires explicit consent and a valid description", async () => {
  let inserts = 0;
  const DB = { prepare(sql) {
    if (sql.includes("customer_request_rate_limits")) return { bind() { return { async first() { return { request_count: 1 }; }, async run() { return {}; } }; } };
    if (sql.startsWith("DELETE FROM customer_request_rate_limits")) return { bind() { return { async run() { return {}; } }; } };
    assert.match(sql, /INSERT INTO customer_requests/);
    return { bind(...values) { assert.equal(values[3], "I need CCTV service"); return { async run() { inserts++; return {}; } }; } };
  } };
  const noConsent = await worker.fetch(request("/api/customer/request", { body: { message: "I need CCTV service", consent: false, website: "" } }), { DB });
  assert.equal(noConsent.status, 400);
  assert.equal(inserts, 0);
  const accepted = await worker.fetch(new Request("https://worker.example/api/customer/request", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.10" }, body: JSON.stringify({ message: "I need CCTV service", name: "Test", contact: "", consent: true, website: "" }) }), { DB, AGENT_OWNER_TOKEN: "test-owner-secret" });
  assert.equal(accepted.status, 201);
  assert.equal((await accepted.json()).accepted, true);
  assert.equal(inserts, 1);
});

test("customer enquiry honeypot rejects automated form submissions", async () => {
  let inserts = 0;
  const DB = { prepare(sql) {
    if (sql.includes("customer_request_rate_limits")) return { bind() { return { async first() { return { request_count: 1 }; }, async run() { return {}; } }; } };
    if (sql.startsWith("DELETE FROM customer_request_rate_limits")) return { bind() { return { async run() { return {}; } }; } };
    return { bind() { return { async run() { inserts++; return {}; } }; } };
  } };
  const response = await worker.fetch(request("/api/customer/request", { body: { message: "I need CCTV service", consent: true, website: "bot-filled" } }), { DB });
  assert.equal(response.status, 400);
  assert.equal(inserts, 0);
});


test("customer enquiry rate limit blocks the sixth request in one minute", async () => {
  let saved = 0;
  const DB = { prepare(sql) {
    if (sql.includes("INSERT INTO customer_request_rate_limits")) return { bind() { return { async first() { return { request_count: 6 }; } }; } };
    if (sql.startsWith("DELETE FROM customer_request_rate_limits")) return { bind() { return { async run() { return {}; } }; } };
    return { bind() { return { async run() { saved++; return {}; } }; } };
  } };
  const response = await worker.fetch(new Request("https://worker.example/api/customer/request", {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.11" },
    body: JSON.stringify({ message: "I need CCTV service", consent: true, website: "" })
  }), { DB, AGENT_OWNER_TOKEN: "test-owner-secret" });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After") !== null, true);
  assert.equal(saved, 0);
});

test("customer enquiries are private behind owner authentication", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/agent/requests", { method: "GET", headers: { Origin: ORIGIN } }), {});
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "Owner authentication required" });
});
