import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

async function ask(message, previousMessages = []) {
  let capturedMessages;
  let calls = 0;
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({
      message,
      messages: [...previousMessages, { role: "user", content: message }]
    })
  });
  const response = await worker.fetch(request, {
    AI: {
      async run(_model, input) {
        calls += 1;
        capturedMessages = input.messages;
        return { response: /[\u0B80-\u0BFF]/.test(input.messages.at(-1).content) ? "சரி, உதவி செய்கிறேன்." : input.messages[0].content.includes("written ONLY in Latin letters") ? "Sari boss, purinjiduchu." : "A concise test reply." };
      }
    }
  });
  return { response, capturedMessages, calls };
}

test("service requests in Tanglish preserve Tanglish and carry the exact customer request", async () => {
  const message = "Enakku veetukku CCTV camera venum";
  const { response, capturedMessages } = await ask(message);
  assert.equal(response.status, 200);
  assert.match(capturedMessages[0].content, /Reply in natural spoken Tamil written ONLY in Latin letters/);
  assert.ok(capturedMessages.some(item => item.role === "user" && item.content === message));
  assert.match(capturedMessages[0].content, /CCTV camera sales/);
  assert.match(capturedMessages[0].content, /home\/shop CCTV installation/);
});

test("Tamil-script E-Sevai requests preserve Tamil script and private-business boundaries", async () => {
  const message = "எனக்கு E-Sevai உதவி வேண்டும்";
  const { capturedMessages } = await ask(message);
  assert.match(capturedMessages[0].content, /user's latest message is in Tamil script/);
  assert.match(capturedMessages[0].content, /ADINFO is a private business, never a government office/);
  assert.match(capturedMessages[0].content, /Government applications remain subject to official eligibility and decisions/);
  assert.equal(capturedMessages.at(-1).content, message);
});

test("English bank-loan enquiries preserve English and do not promise approval", async () => {
  const message = "Can you help me prepare documents for a bank loan?";
  const { capturedMessages } = await ask(message);
  assert.match(capturedMessages[0].content, /user's latest message is English/);
  assert.match(capturedMessages[0].content, /Do not guarantee loan approval/);
  assert.match(capturedMessages[0].content, /Never invent prices, stock, appointments, timelines, guarantees, or eligibility/);
  assert.equal(capturedMessages.at(-1).content, message);
});

test("a CCTV follow-up retains the earlier service and the customer's new detail", async () => {
  const { capturedMessages } = await ask("4 cameras podanum, veedu small size", [
    { role: "user", content: "Enakku veetukku CCTV camera venum" },
    { role: "assistant", content: "Veetukka shop-kka? Ethana camera venum?" }
  ]);
  assert.ok(capturedMessages.some(item => item.role === "user" && item.content === "Enakku veetukku CCTV camera venum"));
  assert.ok(capturedMessages.some(item => item.role === "assistant" && item.content.includes("Ethana camera")));
  assert.equal(capturedMessages.at(-1).content, "4 cameras podanum, veedu small size");
  assert.match(capturedMessages[0].content, /Use the conversation history/);
});

test("the full catalogue includes online, offline, computer, printer, creative, property and product requests", async () => {
  const { capturedMessages } = await ask("Do you offer services?");
  const system = capturedMessages[0].content.toLowerCase();
  for (const term of [
    "job and exam applications", "certificate application assistance", "bill-payment assistance",
    "pdf editing/conversion", "flex and banner design/printing", "visiting cards",
    "cctv camera sales", "dvr/nvr setup", "computer sales", "printer sales",
    "photography", "advertising shoots", "event management", "real estate",
    "tour and travel assistance", "bank-loan assistance", "insurance-related assistance",
    "pf service guidance", "gst-related support", "pickle, snacks and vegetables"
  ]) assert.ok(system.includes(term), `missing catalogue item: ${term}`);
  assert.match(system, /do not dump this catalogue in the reply/);
  assert.match(system, /answer only the service asked about/);
});

test("image requests are not redirected into photography-service sales", async () => {
  const { capturedMessages } = await ask("Can you give me a picture of a mountain?");
  const system = capturedMessages[0].content;
  assert.match(system, /Do not misclassify .* as a photography\/videography service enquiry/);
  assert.match(system, /If the visitor asks for an image, ask what image they want/);
  assert.match(system, /Mention ADINFO photography\/videography only when the visitor clearly asks about those services/);
});

test("customer privacy rules cover identity, banking credentials and OTPs", async () => {
  const { capturedMessages } = await ask("Can you help me with an online application?");
  const system = capturedMessages[0].content;
  assert.match(system, /Never ask for OTPs, passwords, UPI PINs, ATM PINs, bank PINs, full card details, or full Aadhaar numbers/);
  assert.match(system, /direct the visitor to official channels/);
});
