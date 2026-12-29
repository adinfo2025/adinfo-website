import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
const chatStart = html.indexOf("/* ADINFO multilingual AI chat.");
const chatEnd = html.indexOf("</script>", chatStart);
const chat = html.slice(chatStart, chatEnd);

test("website chat points to the deployed ADINFO Worker endpoint", () => {
  assert.match(chat, /https:\/\/adinfo-ai-assistant\.adinfo2025\.workers\.dev\/api\/ask/);
  assert.match(chat, /method:'POST'/);
  assert.match(chat, /cache:'no-store'/);
  assert.match(chat, /JSON\.stringify\(\{message:v,messages:conversation\}\)/);
});

test("website sends recent conversation history and stores both sides of the exchange", () => {
  assert.match(chat, /let aiHistory=\[\]/);
  assert.match(chat, /aiHistory\.push\(\{role:'user',content:v\}\)/);
  assert.match(chat, /aiHistory\.push\(\{role:'assistant',content:answer\}\)/);
  assert.match(chat, /aiHistory\.slice\(-24\)/);
});

test("server-provided choices are rendered as tappable buttons and submitted as the next turn", () => {
  assert.match(chat, /Array\.isArray\(data\.choices\)/);
  assert.match(chat, /button\.textContent=choice\.label/);
  assert.match(chat, /aiInput\.value=choice\.value;row\.remove\(\);aiForm\.requestSubmit\(\)/);
});

test("chat safely renders visitor and assistant messages as text, not injected HTML", () => {
  assert.match(chat, /document\.createTextNode\(text\)/);
  assert.match(chat, /document\.createTextNode\(answer\)/);
  assert.doesNotMatch(chat, /aiMsgs\.innerHTML\s*\+=/);
});

test("stale replies from a closed or reopened chat session are ignored", () => {
  assert.match(chat, /let aiSession=0/);
  assert.match(chat, /if\(thisSession!==aiSession\)return/g);
  assert.match(chat, /function closeAIChat\(\)\{aiSession\+\+/);
});

test("customer enquiry form requires consent and sends only explicitly entered fields", () => {
  assert.match(html, /id="aiEnquiryForm"/);
  assert.match(html, /id="aiEnquiryConsent" type="checkbox" required/);
  assert.match(chat, /api\/customer\/request/);
  assert.match(chat, /consent:document\.getElementById\('aiEnquiryConsent'\)\.checked/);
  assert.match(chat, /website:document\.getElementById\('aiEnquiryWebsite'\)\.value/);
});
