import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

async function ask(message, previousMessages = []) {
  let capturedMessages;
  const runOptions = [];
  const env = {
    AI: {
      async run(_model, input) {
        capturedMessages = input.messages;
        runOptions.push(input);
        return { response: "test response" };
      }
    }
  };
  const conversation = [...previousMessages, { role: "user", content: message }];
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: conversation })
  });
  const response = await worker.fetch(request, env);
  return { response, capturedMessages, runOptions };
}

test("romanized Tamil is classified as Tanglish, including colloquial wording", async () => {
  const { response, capturedMessages } = await ask("enna da idhu semma irukku");
  assert.equal(response.status, 200);
  const system = capturedMessages[0].content;
  assert.match(system, /user is speaking Tamil in Latin letters \(Tanglish\)/);
  assert.match(system, /district slang and typos from context/);
});

test("mixed Tamil-English input preserves Tanglish writing style", async () => {
  const { capturedMessages } = await ask("boss, indha computer romba slow ah irukku");
  const system = capturedMessages[0].content;
  assert.match(system, /Reply in natural spoken Tamil written ONLY in Latin letters/);
  assert.doesNotMatch(system, /user's latest message is English/);
});

test("short follow-up preserves the previous Tanglish language", async () => {
  const { capturedMessages } = await ask("ok", [
    { role: "user", content: "innaiku enna plan pannalam?" },
    { role: "assistant", content: "Edhavadhu pudhusa start pannalama?" }
  ]);
  assert.match(capturedMessages[0].content, /user is speaking Tamil in Latin letters \(Tanglish\)/);
});

test("explicit Tanglish request to speak Tamil is honored in the same script", async () => {
  const { response, capturedMessages } = await ask("Ye kitta tamila pesu");
  assert.equal(response.status, 200);
  assert.match(capturedMessages[0].content, /EXPLICIT LANGUAGE REQUEST/);
  assert.match(capturedMessages[0].content, /Latin letters \(Tanglish\)/);
});

test("complaint about an English reply switches back to Tanglish", async () => {
  const { response, capturedMessages } = await ask("Ethave english la solra");
  assert.equal(response.status, 200);
  assert.match(capturedMessages[0].content, /LANGUAGE CORRECTION/);
  assert.match(capturedMessages[0].content, /Do not reply in English/);
});

test("plain English remains English", async () => {
  const { capturedMessages } = await ask("Please explain how a computer works.");
  assert.match(capturedMessages[0].content, /user's latest message is English/);
});

test("Tamil-script input retains Tamil-script instruction", async () => {
  const { capturedMessages } = await ask("தமிழில் இதை விளக்குங்கள்");
  assert.match(capturedMessages[0].content, /user's latest message is in Tamil script/);
});

test("Worker replies use stable low-temperature generation and expose build version", async () => {
  const { response, runOptions } = await ask("Please explain how a computer works.");
  assert.equal(response.headers.get("X-ADINFO-AI-Build"), "adinfo-ai-tanglish-detection-2026-12-29");
  assert.equal(runOptions[0].temperature, 0.1);
});

test("thank-you messages receive a deterministic reply without calling AI", async () => {
  let calls = 0;
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message: "thank you", messages: [{ role: "user", content: "thank you" }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.answer, "You're welcome! Happy to help.");
  assert.equal(calls, 0);
});

test("GLM/OpenAI-compatible choice content is extracted", async () => {
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message: "Explain gravity", messages: [{ role: "user", content: "Explain gravity" }] })
  });
  const response = await worker.fetch(request, { AI: { async run() {
    return { choices: [{ message: { content: "Gravity attracts objects with mass." } }] };
  } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.answer, "Gravity attracts objects with mass.");
});

test("AI inference exceptions return a safe error without exposing internals", async () => {
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message: "Explain gravity", messages: [{ role: "user", content: "Explain gravity" }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { throw new Error("private provider diagnostic"); } } });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.error, "AI service is temporarily unavailable");
  assert.doesNotMatch(JSON.stringify(data), /private provider diagnostic/);
});


test("explicit request to speak Tamil overrides Tanglish input and returns Tamil script", async () => {
  const { response, capturedMessages } = await ask("Ye kitta tamila pesu");
  assert.equal(response.status, 200);
  assert.match(capturedMessages[0].content, /EXPLICIT LANGUAGE REQUEST: The user asked you to speak Tamil/);
});

test("complaint about replying in English gets a Tamil-script correction", async () => {
  const { response } = await ask("Ethave english la solra");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /[\\u0B80-\\u0BFF]/);
  assert.match(data.answer, /மன்னிக்கவும்/);
});
