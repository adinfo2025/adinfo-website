import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

const ORIGIN = "https://www.adinfo.in";
const AI = { async run() { return { response: "A clear test answer." }; } };

function request(path = "/api/ask", { method = "POST", origin = ORIGIN, body = { message: "Explain gravity" }, rawBody } = {}) {
  const headers = {};
  if (origin !== null) headers.Origin = origin;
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
