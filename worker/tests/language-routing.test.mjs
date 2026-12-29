import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

async function ask(message, previousMessages = []) {
  let capturedMessages;
  const env = {
    AI: {
      async run(_model, input) {
        capturedMessages = input.messages;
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
  return { response, capturedMessages };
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
  const { capturedMessages } = await ask("sari", [
    { role: "user", content: "innaiku enna plan pannalam?" },
    { role: "assistant", content: "Edhavadhu pudhusa start pannalama?" }
  ]);
  assert.match(capturedMessages[0].content, /user is speaking Tamil in Latin letters \(Tanglish\)/);
});

test("plain English remains English", async () => {
  const { capturedMessages } = await ask("Please explain how a computer works.");
  assert.match(capturedMessages[0].content, /user's latest message is English/);
});

test("Tamil-script input retains Tamil-script instruction", async () => {
  const { capturedMessages } = await ask("தமிழில் இதை விளக்குங்கள்");
  assert.match(capturedMessages[0].content, /latest user message is in Tamil script/);
});
