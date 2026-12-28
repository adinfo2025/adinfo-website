import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

async function ask(message) {
  let capturedMessages;
  const env = {
    AI: {
      async run(_model, input) {
        capturedMessages = input.messages;
        return { response: "test response" };
      }
    }
  };
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, env);
  return { response, capturedMessages };
}

test("unfamiliar romanized Tamil is delegated to semantic language understanding", async () => {
  const { response, capturedMessages } = await ask("enna da idhu semma irukku");
  assert.equal(response.status, 200);
  const system = capturedMessages[0].content;
  assert.match(system, /Do NOT assume Latin\/English letters mean the user is speaking English/);
  assert.match(system, /unfamiliar regional words and typos/);
});

test("mixed Latin-script language is not hard-forced to English", async () => {
  const { capturedMessages } = await ask("boss, indha computer romba slow ah irukku");
  const system = capturedMessages[0].content;
  assert.match(system, /reply in natural spoken Tamil using Latin letters/);
  assert.doesNotMatch(system, /latest user message is English/);
});

test("Tamil-script input retains Tamil-script instruction", async () => {
  const { capturedMessages } = await ask("தமிழில் இதை விளக்குங்கள்");
  assert.match(capturedMessages[0].content, /latest user message is in Tamil script/);
});
