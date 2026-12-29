import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.js";

async function choose(value, original = "ENAKKU PASSPORT APPLY PANNANUM", originalReply = "Passport apply panna help panren boss.") {
  const messages = [
    { role: "user", content: original },
    { role: "assistant", content: originalReply },
    { role: "user", content: value }
  ];
  const request = new Request("https://worker.example/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://www.adinfo.in" },
    body: JSON.stringify({ message: value, messages })
  });
  let calls = 0;
  const response = await worker.fetch(request, {
    AI: { async run() { calls += 1; throw new Error("deterministic passport choice must not call the model"); } }
  });
  return { response, calls };
}

test("minor applicant age choice advances to parent or guardian passport question", async () => {
  const { response, calls } = await choose("Applicant age 5 to 17");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Applicant age group 5–17/);
  assert.match(data.answer, /Parent\/guardian passport irukka/);
  assert.match(data.answer, /Passport number, Aadhaar number, OTP/);
  assert.equal(calls, 0);
});

test("young minor age choice advances in the visitor's language", async () => {
  const { response } = await choose("Applicant age 0 to 4", "எனக்கு பாஸ்போர்ட் விண்ணப்பிக்க வேண்டும்", "புதிய Passport-ஆ?");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /பெற்றோர்\/பாதுகாவலரிடம் Passport உள்ளதா/);
  assert.match(data.answer, /OTP/);
});

test("Aadhaar available choice asks a safe matching-details question without requesting its number", async () => {
  const { response, calls } = await choose("Aadhaar available");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Aadhaar number inga anuppa vendam/);
  assert.match(data.answer, /name, date of birth/);
  assert.equal(calls, 0);
});

test("No Aadhaar choice gives a non-discriminatory next step without promising eligibility", async () => {
  const { response, calls } = await choose("No Aadhaar");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Aadhaar illadhadhu mattum vechu eligibility decide panna mudiyadhu/);
  assert.match(data.answer, /accepted photo ID\/address proof/);
  assert.equal(calls, 0);
});

test("expired passport choice asks only for month and year, not document numbers", async () => {
  const { response, calls } = await choose("Passport expired", "Passport renewal venum");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /Month and year mattum sollunga/);
  assert.match(data.answer, /passport number\/photo inga share panna vendam/);
  assert.equal(calls, 0);
});

test("still-valid passport choice asks for the reason for reissue", async () => {
  const { response, calls } = await choose("Passport still valid", "Passport renewal venum");
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /pages mudinjiducha/);
  assert.match(data.answer, /personal details change/);
  assert.match(data.answer, /damage aayiducha/);
  assert.equal(calls, 0);
});
