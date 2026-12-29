import test from "node:test";
import assert from "node:assert/strict";
import { createAgentTools } from "../src/tools.mjs";

test("website audit fetches the fixed ADINFO homepage and returns verifiable SEO evidence", async () => {
  let requested = "";
  const html = '<html><head><title>ADINFO ENTERPRISES</title><meta name="description" content="Digital and offline services"><link rel="canonical" href="https://www.adinfo.in/"></head><body><h1>ADINFO</h1><img src="/logo.svg" alt="ADINFO"><a href="/about">About</a></body></html>';
  const tools = createAgentTools({}, async (url, options) => {
    requested = url;
    assert.equal(options.redirect, "manual");
    return new Response(html, {status:200,headers:{"content-type":"text/html; charset=utf-8"}});
  });
  const result = await tools.website_audit();
  assert.equal(requested,"https://www.adinfo.in/");
  assert.equal(result.evidence.httpStatus,200);
  assert.equal(result.evidence.title,"ADINFO ENTERPRISES");
  assert.equal(result.evidence.imagesMissingAlt,0);
  assert.match(result.verification,/Fetched the live ADINFO homepage/);
});

test("website audit refuses redirects instead of following an unverified destination", async () => {
  const tools=createAgentTools({},async()=>new Response(null,{status:302,headers:{location:"https://example.com"}}));
  await assert.rejects(()=>tools.website_audit(),/redirected/);
});

test("draft tool uses Workers AI and labels output as an unpublished draft",async()=>{
  let prompt="";
  const tools=createAgentTools({AI:{run:async(_model,input)=>{prompt=input.messages[1].content;return {response:"Draft proposal"};}}});
  const result=await tools.draft_content({goal:"Prepare a proposal",step:{detail:"Write a short proposal"}});
  assert.match(prompt,/Prepare a proposal/);
  assert.equal(result.summary,"Draft proposal");
  assert.match(result.verification,/not been published or sent/);
});
