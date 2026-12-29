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
  const { response } = await ask("Ye kitta tamila pesu");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Inime unga kitta Tamil-la dhaan pesuven/);
  assert.match(data.answer, /Tanglish-layum/);
});

test("complaint about an English reply switches back to Tanglish", async () => {
  const { response } = await ask("Ethave english la solra");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Mannichidunga boss/);
  assert.match(data.answer, /Ini neenga pesura style-laye Tamil-la reply panren/);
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
  assert.equal(response.headers.get("X-ADINFO-AI-Build"), "adinfo-ai-natural-tanglish-and-on-site-fallback-2026-12-29");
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


test("THAMBI greeting gets a natural Tanglish response without AI inference", async () => {
  let calls = 0;
  const message = "THAMBI";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.answer, "Sollunga thambi! Enna vishayam pesalaam?");
  assert.equal(calls, 0);
});

test("awkward Eppovum greeting correction is explained naturally in Tanglish", async () => {
  let calls = 0;
  const message = "Eppovum nalla irukku? ENNATHU";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [
      { role: "user", content: "THAMBI" },
      { role: "assistant", content: "Sollunga thambi! Enna vishayam pesalaam?" },
      { role: "user", content: message }
    ] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /sariyana vaakkiyam illa/);
  assert.match(data.answer, /Eppadi irukkeenga/);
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

test("AI inference exceptions keep the visitor in chat with a language-matched fallback", async () => {
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message: "Explain gravity", messages: [{ role: "user", content: "Explain gravity" }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { throw new Error("private provider diagnostic"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.temporary, true);
  assert.match(data.answer, /temporarily unavailable/);
  assert.doesNotMatch(JSON.stringify(data), /private provider diagnostic/);
});


test("Tanglish request to remember a detail is acknowledged without model inference", async () => {
  let calls = 0;
  const message = "Enakku orange colour romba pidikkum. Idha indha conversation-la nyabagam vechuko.";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /indha conversation-la/);
  assert.match(data.answer, /nyabagam vechukiren/);
  assert.equal(calls, 0);
});

test("follow-up question receives earlier conversation details in model history", async () => {
  const { capturedMessages } = await ask("Enakku enna colour pidikkum?", [
    { role: "user", content: "Enakku orange colour romba pidikkum. Idha indha conversation-la nyabagam vechuko." },
    { role: "assistant", content: "Sari boss, indha conversation-la neenga sonna vishayathai nyabagam vechukiren." }
  ]);
  assert.ok(capturedMessages.some(item => item.role === "user" && item.content.includes("orange colour")));
  assert.ok(capturedMessages.some(item => item.role === "assistant" && item.content.includes("nyabagam vechukiren")));
  assert.match(capturedMessages[0].content, /Use the conversation history/);
});

test("Tamil Nadu income certificate requests get useful guidance without model inference", async () => {
  let calls = 0;
  const message = "ANAKKU INCOME CETRIFICATE VENUM";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /TN e-Sevai/);
  assert.match(data.answer, /photo, address proof, ration card/);
  assert.match(data.answer, /Apply panna steps venuma/);
  assert.match(data.answer, /wa\.me\/919442546652/);
  assert.ok(data.answer.length < 700, "income-certificate guidance should stay concise");
  assert.equal(calls, 0);
});

test("passport requests get official India guidance and optional ADINFO contact without model inference", async () => {
  let calls = 0;
  const message = "ENAKKU PASSPORT APPLY PANNANUM";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /first passport/i);
  assert.deepEqual(data.choices.map(x => x.value), ["Fresh Passport", "Renewal"]);
  assert.equal(calls, 0);
});


test("common phonetic Tanglish spelling of passport is understood as a passport request", async () => {
  let calls = 0;
  const message = "PAOPOERY VENUM";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /first passport/i);
  assert.deepEqual(data.choices.map(x => x.value), ["Fresh Passport", "Renewal"]);
  assert.equal(calls, 0);
});

test("bare passport follow-up asks one useful clarification instead of misclassifying it", async () => {
  let calls = 0;
  const message = "PASSPORT";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: "PAAOPOERY VENUM" }, { role: "assistant", content: "Passport apply panna help venuma?" }, { role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /first-time passport/i);
  assert.deepEqual(data.choices.map(x => x.value), ["Fresh Passport", "Renewal"]);
  assert.equal(calls, 0);
});

test("Fresh Passport button selection advances to the adult/minor question", async () => {
  let calls = 0;
  const message = "Fresh Passport";
  const request = new Request("https://worker.example/api/ask", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" }, body: JSON.stringify({ message, messages: [{ role: "user", content: "PAOPOERY VENUM" }, { role: "assistant", content: "Passport apply panna help panren boss." }, { role: "user", content: message }] }) });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /18 vayasu mudinjavaraa/);
  assert.deepEqual(data.choices.map(x => x.value), ["Adult applicant", "Minor applicant"]);
  assert.equal(calls, 0);
});

test("Renewal button selection advances to passport expiry question", async () => {
  const message = "Renewal";
  const request = new Request("https://worker.example/api/ask", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" }, body: JSON.stringify({ message, messages: [{ role: "user", content: "Passport venum" }, { role: "assistant", content: "First passport-aa?" }, { role: "user", content: message }] }) });
  const response = await worker.fetch(request, { AI: { async run() { throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /old passport expiry aayiduchaa/);
  assert.deepEqual(data.choices.map(x => x.value), ["Passport expired", "Passport still valid"]);
});

test("user saying they are well gets a natural acknowledgement", async () => {
  let calls = 0;
  const message = "NALLA ERUKE BRO";
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message, messages: [{ role: "user", content: message }] })
  });
  const response = await worker.fetch(request, { AI: { async run() { calls += 1; throw new Error("must not run"); } } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Super bro! Sandhosham/);
  assert.equal(calls, 0);
});

test("capability questions get a direct Tanglish answer instead of a generic topic prompt", async () => {
  const { response, capturedMessages } = await ask("Unakku enna theriyum?", [
    { role: "user", content: "Ye kitta tamila pesu" },
    { role: "assistant", content: "Sari boss. Inime unga kitta Tamil-la dhaan pesuven." },
    { role: "user", content: "Ethave english la solra" },
    { role: "assistant", content: "Mannichidunga boss. Ini Tanglish-la pesuren." }
  ]);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Enakku neraya vishayangal theriyum boss/);
  assert.match(data.answer, /theriyadha vishayam-na guess pannaama/);
  assert.equal(capturedMessages, undefined, "the direct answer should not call the AI model");
});


test("English-labelled Passport choices preserve the visitor's Tanglish language", async () => {
  const { response } = await ask("Fresh Passport", [
    { role: "user", content: "ENAKKU PASSPORT APPLY PANNANUM" },
    { role: "assistant", content: "Passport apply panna help panren. Idhu first passport-aa?" }
  ]);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Sari boss!/);
  assert.match(data.answer, /Fresh Passport-ku/);
  assert.doesNotMatch(data.answer, /[\u0B80-\u0BFF]/);
});

test("ADINFO AI receives the complete service catalogue and must answer only the requested service", async () => {
  const { capturedMessages } = await ask("VEETUKKU CAMERA PODANUM");
  const system = capturedMessages[0].content;
  const catalogue = system.toLowerCase();
  for (const term of [
    "E-Sevai-related assistance", "Job and exam applications", "CCTV camera sales",
    "home/shop CCTV installation", "DVR/NVR setup", "Computer sales",
    "printer sales", "Photography", "Videography", "flex and banner design/printing",
    "event management", "real estate", "tour and travel assistance",
    "bank-loan assistance", "insurance-related assistance", "PF service guidance",
    "GST-related support", "pickle, snacks and vegetables"
  ]) assert.ok(catalogue.includes(term.toLowerCase()), `missing service context: ${term}`);
  assert.match(system, /do not dump this catalogue in the reply/);
  assert.match(system, /Answer only the service asked about/);
  assert.match(system, /do not promise it is available/);
});

test("short button choice after Tamil-script input preserves Tamil script", async () => {
  const { response } = await ask("Fresh Passport", [
    { role: "user", content: "எனக்கு பாஸ்போர்ட் விண்ணப்பிக்க வேண்டும்" },
    { role: "assistant", content: "இது முதல் பாஸ்போர்ட்டா?" }
  ]);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /சரி Boss/);
  assert.match(data.answer, /புதிய Passport/);
  assert.match(data.answer, /[\u0B80-\u0BFF]/);
});


test("Passport button choices preserve Tanglish across generic English service words", async () => {
  const { response, capturedMessages } = await ask("Fresh Passport", [
    { role: "user", content: "Vanakam" },
    { role: "assistant", content: "Vanakkam boss!" },
    { role: "user", content: "Passport" },
    { role: "assistant", content: "Passport-ku help panren boss." }
  ]);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Sari boss!/);
  assert.doesNotMatch(data.answer, /Sure\./);
});

test("explicit Tanglish language request persists through later short acknowledgements", async () => {
  const { capturedMessages } = await ask("Ok boss", [
    { role: "user", content: "Na tamila pesure" },
    { role: "assistant", content: "Sari boss. Inime unga kitta Tamil-la dhaan pesuven." }
  ]);
  assert.match(capturedMessages[0].content, /PERSISTENT LANGUAGE PREFERENCE/);
  assert.match(capturedMessages[0].content, /natural Tanglish/);
});

test("passport chatbot instructions never request identity document photos over WhatsApp", async () => {
  const { capturedMessages } = await ask("Can you explain how to protect personal documents online?");
  const system = capturedMessages[0].content;
  assert.match(system, /Never invite a visitor to send Aadhaar, passport, or other identity-document photos through WhatsApp/);
  assert.match(system, /Do not invent government form names or numbers/);
});
