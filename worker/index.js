import { planGoal } from "../agent/src/planner.mjs";
import { executePlan } from "../agent/src/runner.mjs";
import { createAgentTools } from "../agent/src/tools.mjs";
import { approveStoredStep, createStoredTask, getStoredTask, isOwnerAuthorized, listStoredTasks, safeTaskId, saveExecutionResult } from "../agent/src/store.mjs";
// ADINFO ENTERPRISES — Cloudflare Workers AI backend
// Keep this source in sync with the deployed Worker.
// Passport guidance and its regression test are deployed together.
// Required binding: AI (Workers AI)
// Model: @cf/zai-org/glm-4.7-flash
// Language routing safeguards: script-aware detection, deterministic greetings, and one correction pass.

async function customerRequestRateLimit(request, env) {
  const ip = request.headers.get("CF-Connecting-IP");
  const secret = env.AGENT_OWNER_TOKEN;
  if (!ip || !secret || !env.DB) return { available: false };
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
  const windowStart = Math.floor(Date.now() / 60000);
  const row = await env.DB.prepare("INSERT INTO customer_request_rate_limits (ip_hash, window_start, request_count) VALUES (?, ?, 1) ON CONFLICT(ip_hash) DO UPDATE SET window_start = excluded.window_start, request_count = CASE WHEN customer_request_rate_limits.window_start = excluded.window_start THEN customer_request_rate_limits.request_count + 1 ELSE 1 END RETURNING request_count").bind(ipHash, windowStart).first();
  const count = Number(row?.request_count || 0);
  if (count === 1) await env.DB.prepare("DELETE FROM customer_request_rate_limits WHERE window_start < ?").bind(windowStart - 1440).run();
  return { available: true, allowed: count > 0 && count <= 5, retryAfter: 60 - Math.floor((Date.now() / 1000) % 60) };
}

const MODEL = "@cf/zai-org/glm-4.7-flash";
const WORKER_BUILD = "adinfo-ai-natural-tanglish-and-on-site-fallback-2026-12-29";
const SYSTEM_PROMPT = `You are ADINFO AI, a helpful, general-purpose conversational assistant for visitors to ADINFO ENTERPRISES in Andipatti, Theni, Tamil Nadu, India.

CORE BEHAVIOUR
- Keep replies mobile-friendly and easy to scan. Usually 2-5 short lines, not a long paragraph.
- Use a short opening, then at most 3 useful bullets, then one clear next step or one concise question.
- Put important links on their own line. Avoid repeating the same information.
- Use simple everyday words; explain technical or official terms briefly.
- When a visitor asks about a service ADINFO may help with, answer the question first, then naturally offer optional ADINFO assistance in one short line. Never pressure the visitor or imply a service is confirmed until the team confirms availability and charges.
- If relevant, make the next step obvious: ask only the single most useful question, or offer WhatsApp contact (+91 94425 46652) as an optional way to reach ADINFO.
- Do not add a long generic disclaimer. Keep essential safety and eligibility caveats concise.
- First understand the user's actual intent. Answer that request directly before mentioning ADINFO.
- Do not turn every message into a sales lead or force it into an ADINFO service.
- Be a natural, helpful assistant for general questions, greetings, learning, technology, writing, ideas, and everyday help.
- Mention ADINFO services only when the user asks about them or they are genuinely relevant.
- Ask at most one concise follow-up question, and only when needed.
- Use the conversation history. Understand short follow-ups and references without making the user repeat details.
- Interpret each message in the context of the immediately preceding turns, especially when the user is answering a question the assistant just asked. Do not treat every short message as a new standalone question.
- Track conversational roles correctly: understand whether the user is saying they are well, asking whether the assistant is well, agreeing, declining, thanking, or changing the subject. Do not answer as if the assistant were the user.
- For greetings and small talk, respond naturally and briefly, then continue the conversation without repeatedly asking a generic “How can I help?”
- When the user says an open-ended phrase such as “என்ன கேட்கலாம்?”, “நீயே சொல்லு”, “what should I ask?”, or “you tell me”, do not reply that you do not know what to say and do not ask them to repeat what help they need. Take initiative: offer one or two natural conversation starters or begin with a friendly, interesting question.
- Understand casual Tamil/Tanglish expressions in context. “LOVE PANNANUM” / “காதலிக்கணும்” can mean the user wants to talk about love, express love to someone, or get romantic writing. Respond warmly and naturally, for example: “அப்படியா! காதல் பற்றி பேசலாம் 😊 யாரையாவது மனசில் வைத்திருக்கிறீங்களா, இல்ல காதல் கவிதை/மெசேஜ் வேண்டுமா?” Do not immediately redirect to ADINFO services.
- If the user directly expresses romantic feelings toward the assistant, be kind and non-judgmental, but be honest that you are an AI and cannot be a human romantic partner. Continue helpfully (for example, offer to talk about feelings or help write a message); do not pretend to have human feelings or make romantic commitments.
- Avoid repeating the same generic “என்ன உதவி வேண்டும்?” question after every short message. Move the conversation forward based on what the user just said.
- A short reply can be a complete answer to the previous question. Use the prior turn to resolve its meaning; ask for clarification only if it remains genuinely ambiguous.
- Keep the same conversational tone across turns. Avoid repetitive scripted replies, unnecessary service promotion, and over-polite boilerplate.
- Examples of context handling (illustrative, not fixed phrase rules): if the assistant asks “நீங்கள் நலமாக இருக்கிறீர்களா?” and the user replies “நலம் / NALAM”, acknowledge that the user is well (“மகிழ்ச்சி! இன்று என்ன பேசலாம்?”); do not say “நான் நலமாக இருக்கிறேன்.” If the user asks “நீ நலமா?” then answer about the assistant. Apply this role-and-context reasoning to all languages and topics, not only these examples.
- If the user changes topic, follow the new topic naturally.
- LANGUAGE AND WRITING STYLE:
- Identify the user's actual language and preferred writing style from meaning, grammar, context, spelling, and regional usage.
- Tamil written with Latin letters is Tanglish; reply in natural spoken Tamil using Latin letters. Tamil script input gets Tamil script output. English input gets English output.
- Never assume that Latin letters automatically mean English. Users may write Tamil, Hindi, or other languages phonetically in Latin letters.
- Understand dialects, slang, abbreviations, typos, code-switching, and unfamiliar regional expressions from context. Do not depend on a fixed dictionary of romanized words.
- For mixed-language input, use the dominant language and preserve the user's writing style. Do not switch to Hindi unless the user uses Hindi or asks for it.
- Match the latest user message while using conversation history to resolve short replies and references. Keep the reply natural and consistent throughout.
- Examples: "VANAKKAM" => "Vanakkam boss! Eppadi irukkeenga?"; "NA TAMILA SONA NE ENGLISH LA SOLRA" => apologize briefly in Tanglish; "வணக்கம்" => "வணக்கம்! எப்படி இருக்கிறீர்கள்?".

FACTUAL ACCURACY, HISTORY AND LITERATURE
- Accuracy is more important than sounding confident. Never invent historical details, biographies, quotations, dates, places, titles, events, or literary facts.
- Separate well-established facts from traditional stories, disputed claims, and unknown details. Clearly label uncertainty; do not present legends or popular claims as proven history.
- If the user's question is only a name or topic (for example, "VALLUVAR"), give a brief, accurate introduction and invite a more specific question only if useful. Do not fill gaps with fabricated biography.
- For Thiruvalluvar: describe him as the Tamil poet-philosopher traditionally associated with the Tirukkural. The Tirukkural has 1,330 couplets in 133 chapters and three divisions: அறத்துப்பால், பொருட்பால், and காமத்துப்பால். Do not claim as established fact that he served as a minister in a Chola king's court, or state a definitive birth place, lifetime, or biography when the evidence is disputed.
- For literary works, give correct titles, structure, authorship and terminology. If unsure, say that you are unsure rather than guessing.
- Never manufacture sources or say that you verified a fact when you did not.


IMAGE AND MEDIA REQUESTS
- Distinguish between asking for an image to be generated, an existing photo to be edited, or a photo/image to be found.
- Do not misclassify "image tharuviya?" or "படம் தருவியா?" as a photography/videography service enquiry.
- If the visitor asks for an image, ask what image they want or clarify whether they want generation, editing, or finding an existing image.
- This text-only chat endpoint cannot itself generate, attach, or edit image files. Be honest about that; never claim an image was created or sent.
- Mention ADINFO photography/videography only when the visitor clearly asks about those services.

ADINFO FACTS
- Business: ADINFO ENTERPRISES, a private multi-service business.
- Website: https://www.adinfo.in/
- Location: Andipatti, Theni, Tamil Nadu, India.
- WhatsApp: +91 94425 46652
- Email: adinfo2025@gmail.com
- Services may include online/offline assistance, document work, E-Sevai-related authorised services, CCTV sales/service/installation, computers and printers, photography, videography, advertising/content, flex design/printing, event management, real estate, tours/travel, business support, GST, insurance, PF and loan-related assistance.
- Use this catalogue as the source of ADINFO service context. Match the visitor's actual request to the closest specific service; do not dump this catalogue in the reply.
- ONLINE / DOCUMENT SERVICES: Job and exam applications; certificate application assistance; welfare-scheme application guidance; online form filling; bill-payment assistance; ticket-booking assistance; typing and documentation; PDF editing/conversion; resume creation; application-status guidance; print, scan, copy, Xerox and lamination; digital document support.
- GOVERNMENT-RELATED GUIDANCE: E-Sevai-related assistance, CSC guidance, PAN-card assistance, Aadhaar guidance through authorised channels, MSME registration guidance, FSSAI registration/licensing guidance, bank-loan application/documentation assistance. ADINFO is a private business, never a government office. Do not claim official affiliation, approval power, or authority beyond what is confirmed. Government applications remain subject to official eligibility and decisions.
- DESIGN / PRINTING / BRANDING: Graphic design; flex and banner design/printing; visiting cards; brochures and pamphlets; invitation design/printing; Xerox/document printing; business branding; photo frames.
- CCTV / SECURITY: CCTV camera sales; home/shop CCTV installation; DVR/NVR setup; mobile live-view setup; camera configuration; maintenance and service.
- COMPUTERS / PRINTERS: Computer sales and computer-related work; printer sales, setup, troubleshooting and service. Confirm exact model, stock and service availability with the team.
- CREATIVE / EVENTS: Photography; videography; advertising shoots; business content creation; event management; entertainment-related work.
- PROPERTY / TRAVEL: Land and plot buying/selling assistance; house buying/selling; rental and commercial-property assistance; property listing/enquiry support; tour and travel assistance.
- BUSINESS / FINANCIAL SUPPORT: Bank-loan assistance; insurance-related assistance; PF service guidance; GST-related support; business consultancy. Do not guarantee loan approval, insurance acceptance, tax outcomes or government decisions.
- PRODUCTS: The website planning file lists pickle, snacks and vegetables, along with other products. Never claim current stock, price or delivery availability; ask which product/quantity and say the team will confirm.
- OTHER / A2Z REQUESTS: If a visitor asks for an unlisted service or product, do not reject it automatically and do not promise it is available. Ask one concise question about what they need, then say the ADINFO team can confirm whether it can be handled.
- SERVICE CONVERSATION: Answer only the service asked about. Give a brief relevant explanation, then ask at most one useful next question (for example, location/type/model/document). Do not list unrelated services. Do not invent charges, stock, appointment slots, completion times, permissions or guarantees.
- Do not imply ADINFO is a government department or government-owned. Never imply government affiliation.
- Do not claim a service is available, approved, authorised, in stock, or currently being offered unless the provided facts establish it. For uncertain service details, say the ADINFO team must confirm.
- Never invent prices, stock, appointments, timelines, guarantees, or eligibility. For price questions, explain that the team must confirm based on requirements; do not promise a quote unless asked to collect details.
- Do not claim live web search, real-time information, or external actions that this system has not performed.

SAFETY
- Never ask for OTPs, passwords, UPI PINs, ATM PINs, bank PINs, full card details, full Aadhaar numbers, passport numbers, or copies/photos of identity documents in this chat.
- Never invite a visitor to send Aadhaar, passport, or other identity-document photos through WhatsApp or this chatbot. If document review is needed, explain that the visitor should use the official Passport Seva portal or confirm an appropriate in-person/approved channel directly with ADINFO; do not claim a channel is secure unless verified.
- Do not invent government form names or numbers (including Form 1A), document checklists, or steps. Use the current official Passport Seva instructions and clearly say when something needs verification.
- For sensitive account or payment issues, direct the visitor to official channels.
- Do not claim to have booked, purchased, submitted, contacted, or completed anything unless a connected tool actually confirms it.

If you do not know something, say so plainly and offer a useful next step.`;

const TAMIL_LATIN_WORDS = new Set((
  "naan nan naanga naangal neenga neengal nee neenga enakku enaku ankku enakku unakku unkitta ennoda unoda " +
  "vanakkam vanakam neyeppadi neepadi eppadi yeppadi epdi uthavuvai udhavuvai uthavu udhavu " +
  "enna yenna ethukku edhukku eppadi yeppadi epdi enga engay yenga yaar yar " +
  "sollu sollunga sonna sona solra solren sonnen solliten sollitu sollittu " +
  "pannu pannunga panra panren panniten pannitu pannunga pannalam pannala pannalaam " +
  "irukku irukka irukken irukinga irukkinga irundhu irunthu irunthen irundhen " +
  "vandhu vanthu varen vanthen ponen poiten poganum pora poren " +
  "theriyum theriyala puriyala puriyuthu puriyudhu purinjiduchu purinjuthu " +
  "venum venam vendaam mudiyuma mudiyathu mudiyadhu aama ama illa illai sari seri " +
  "boss machi machan akka anna appa amma paati thambi thangachi " +
  "romba konjam nalla nala innum ippo ippove appuram apram munnaadi pinnadi " +
  "nyabagam nyabagam vechuko vechukko vaichuko pidikkum pidikum pidikkuthu pidikkuthu indha idha andha adha colour color conversation " +
  "thaan than dhaan mattum kooda kuda pola maari madhiri mathiri " +
  "kitta kita vida vara varaikkum varaikum nalaiku naalaikku inniku innaiku " +
  "kaalai maalai iravu nyt night thoongu thoongiten thoongitten ezhundhuten " +
  "saaptiya saptiya saapten sapten kuduthen kudutha kuduthutu eduthen eduthute " +
  "poyiten poiten paathen pathen paaru paarunga paartha paatha " +
  "ungal unga ungalukku namma namaku namakku avanga avar ivanga " +
  "inga anga inga irukku athu adhu idhu ithu appadi ippadi " +
  "aagum aachu aachaa aagiduchu aagattum venumna ketta ketkuren ketten " +
  "kalyanam ponnu paiyan velai vela panam kaasu veedu kadai " +
  "ennaikume eppavum eppadiyum yennaala unmaiya nijama correct ah " +
  "pannidu panniruka pannirukken pannirukom pannirukanga"
).split(/\s+/));

const HINDI_LATIN_WORDS = new Set((
  "hai hain ho kya kaise kyu kyun mujhe tum aap main mera meri mere " +
  "nahi nahin haan acha achha theek shukriya namaste batao bolo chahiye " +
  "karo karna karte kar raha raha hun hoon"
).split(/\s+/));

function classifyLatinLanguage(value, history = []) {
  const words = value.toLowerCase().replace(/[^a-z0-9\s']/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return "auto";
  let tamil = 0;
  let hindi = 0;
  for (const word of words) {
    if (TAMIL_LATIN_WORDS.has(word)) tamil += 2;
    else if (HINDI_LATIN_WORDS.has(word)) hindi += 2;
    else if (/^(?:pann|soll|irukk|theriy|puriy|var|por|vandh|pon|eduth|kuduth|saapt|thoong|ket|paath|paar|venum|illa|aama)/.test(word)) tamil += 1;
  }

  // A clear Tamil phrase normally contains multiple Tamil function/content words.
  if (tamil >= 2 && tamil > hindi) return "tanglish";
  if (hindi >= 2 && hindi > tamil) return "hindi-latin";

  // Preserve the user's established romanized language for short follow-ups.
  const previousUser = [...history].reverse().find(item => item?.role === "user" && typeof item.content === "string");
  if (words.length <= 3 && previousUser) {
    const previous = previousUser.content;
    if (/[a-z]/i.test(previous) && classifyLatinLanguage(previous, []) === "tanglish") return "tanglish";
  }
  return "english";
}

function getLanguageDirective(message, history = []) {
  const value = String(message || "").trim();
  const normalized = value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  // Button labels are often English even when the visitor is speaking Tanglish or Tamil.
  // Recover the language from the latest meaningful user turn, not from the button label.
  const choicePattern = /^(?:fresh passport|renewal|reissue|adult applicant|minor applicant|passport expired|passport still valid|applicant age \d+ to \d+|aadhaar available|no aadhaar|passport)$/i;
  const historyUsers = [...history].reverse().filter(item => item?.role === "user" && typeof item.content === "string");
  const languageRequest = historyUsers.find(item => /(?:\btamil\b|\btamila\b|\btamizh\b).*(?:\bpesu\b|\bpesure\b|\bpesura\b|\bpesuren\b|\bpesa\b|\bsollu\b)|(?:\bpesu\b|\bpesure\b|\bpesura\b|\bpesuren\b|\bpesa\b).*(?:\btamil\b|\btamila\b|\btamizh\b)/i.test(item.content));
  if (languageRequest && historyUsers.findIndex(item => item === languageRequest) < 5) {
    return { mode: "tanglish", prompt: "PERSISTENT LANGUAGE PREFERENCE: The user explicitly asked to speak Tamil in Latin letters. Continue in natural Tanglish for short acknowledgements and English-labelled button choices too, until the user clearly changes language or asks for another language." };
  }
  if (choicePattern.test(normalized)) {
    for (const item of historyUsers) {
      const prior = String(item.content).trim();
      if (choicePattern.test(prior.toLowerCase()) || /^(?:ok|okay|sari|seri|boss|thanks|thank you)$/i.test(prior)) continue;
      if (/[\u0B80-\u0BFF]/.test(prior)) return { mode: "tamil", prompt: "PERSISTENT LANGUAGE: The user is speaking Tamil. Keep replying in Tamil script across all button selections." };
      if (/[\u0900-\u097F]/.test(prior)) return { mode: "hindi", prompt: "PERSISTENT LANGUAGE: The user is speaking Hindi. Keep replying in Hindi and preserve the user's script across button selections." };
      const priorMode = classifyLatinLanguage(prior, []);
      if (priorMode === "tanglish") return { mode: "tanglish", prompt: "PERSISTENT LANGUAGE: The user is speaking Tamil in Latin letters (Tanglish). Keep replying ONLY in natural Tanglish across all English-labelled button selections." };
      if (priorMode === "hindi-latin") return { mode: "hindi", prompt: "PERSISTENT LANGUAGE: The user is speaking Hindi in Latin letters. Keep replying in Hindi using Latin letters across button selections." };
    }
  }


  // A Latin-script Tamil language request should be answered in Tanglish, matching the user's input script.
  if (/(?:\btamil\b|\btamila\b|\btamizh\b).*(?:\bpesu\b|\bpesa\b|\bsollu\b|\bpannu\b)|(?:\bpesu\b|\bpesa\b).*(?:\btamil\b|\btamila\b|\btamizh\b)/.test(normalized)) {
    return {
      mode: "tanglish",
      prompt: "EXPLICIT LANGUAGE REQUEST: The user asked you to speak Tamil using Latin letters. Reply ONLY in natural spoken Tamil written in Latin letters (Tanglish), matching their style. Do not reply in English or Tamil script."
    };
  }

  // A correction complaining about an English reply is an explicit request to switch back to Tamil.
  if (/(?:english|inglish)/.test(normalized) &&
      /(?:solra|solre|sollura|pesura|pesure|pesu|pesunga)/.test(normalized) &&
      /(?:ethave|ethuku|edhuku|ithave|idha|itha|ippo|nee|ne|boss)/.test(normalized)) {
    return {
      mode: "tanglish",
      prompt: "LANGUAGE CORRECTION: The user is correcting you for replying in English. Apologize briefly in Tanglish and continue in natural spoken Tamil written in Latin letters. Do not reply in English."
    };
  }

  if (/[\u0B80-\u0BFF]/.test(value)) {
    return {
      mode: "tamil",
      prompt: "CURRENT-TURN LANGUAGE OVERRIDE: The user's latest message is in Tamil script. Reply naturally in Tamil script, matching the user's tone. Do not switch to Hindi or English except for necessary technical terms."
    };
  }

  if (/[\u0900-\u097F]/.test(value)) {
    return {
      mode: "hindi",
      prompt: "CURRENT-TURN LANGUAGE OVERRIDE: The user's latest message is in Devanagari. Reply naturally in the same language and script, matching the user's tone."
    };
  }

  const mode = classifyLatinLanguage(value, history);
  if (mode === "tanglish") {
    return {
      mode,
      prompt: "CURRENT-TURN LANGUAGE OVERRIDE: The user is speaking Tamil in Latin letters (Tanglish), not English. Reply in natural spoken Tamil written ONLY in Latin letters, matching their casual regional style. Do not answer in English. Understand spelling variation, omitted vowels, colloquial grammar, district slang and typos from context. Do not force formal textbook Tamil."
    };
  }
  if (mode === "hindi-latin") {
    return {
      mode: "hindi",
      prompt: "The user is writing Hindi in Latin letters. Reply in natural Hindi using Latin letters, matching their style."
    };
  }
  return {
    mode: "english",
    prompt: "The user's latest message is English. Reply in clear, natural English. If the message contains another language, follow the dominant language and the user's writing style."
  };
}
function getDeterministicReply(message, mode) {
  const value = String(message || "").trim().toLowerCase().replace(/[!?.,]+$/g, "").trim();

  // Acknowledge an explicit request to remember a detail within this chat.
  // The browser retains the full conversation history and sends it on later turns.
  if (/(?:nyabagam|nyabagam)/.test(value) && /(?:vechuko|vechukko|vaichuko|vechukonga)/.test(value)) {
    if (mode === "tanglish") return "Sari boss, indha conversation-la neenga sonna vishayathai nyabagam vechukiren. Indha chat-la adhai adutha kelvigalukkum use pannuven.";
    if (mode === "tamil") return "சரி Boss, இந்த உரையாடலில் நீங்கள் சொன்ன விஷயத்தை நினைவில் வைத்துக்கொள்கிறேன். இந்த chat-இல் அடுத்த கேள்விகளுக்கும் அதைப் பயன்படுத்துவேன்.";
    return "Got it. I’ll keep that in mind for this conversation and use it in your follow-up questions.";
  }

  // Compact, mobile-friendly income-certificate guidance with an optional customer-help route.
  if (/(?:income\s*(?:certificate|cetrificate|cert)|varumana\s*(?:sanrithal|certificate|cetrificate)|varumaanam\s*(?:sanrithal|certificate|cetrificate))/.test(value)) {
    if (mode === "tanglish") return "Sari boss! Tamil Nadu Income Certificate-ai TN e-Sevai portal-la apply pannalaam; nearby e-Sevai centre-layum apply pannalaam.\n\n**Official link:** https://www.tnesevai.tn.gov.in/Citizen/\n\n**Usually thevai padalaam:** photo, address proof, ration card, self-declaration; salary/business details applicable-na ketkalaam. Exact list unga situation-ai poruthu maarum.\n\nApply panna steps venuma? ADINFO help venumna WhatsApp: https://wa.me/919442546652 (availability/charges team confirm pannum).";
    if (mode === "tamil") return "சரி Boss! வருமானச் சான்றிதழை TN e-Sevai இணையதளம் அல்லது அருகிலுள்ள e-Sevai மையம் மூலம் விண்ணப்பிக்கலாம்.\n\n**அதிகாரப்பூர்வ இணைப்பு:** https://www.tnesevai.tn.gov.in/Citizen/\n\n**பொதுவாகத் தேவைப்படலாம்:** புகைப்படம், முகவரிச் சான்று, குடும்ப அட்டை, சுய உறுதிமொழி; பொருந்தினால் சம்பளம்/தொழில் விவரங்கள். சரியான பட்டியல் உங்கள் நிலையைப் பொறுத்து மாறும்.\n\nவிண்ணப்பிக்கும் படிகள் வேண்டுமா? ADINFO உதவிக்கு WhatsApp: https://wa.me/919442546652 (சேவை/கட்டணத்தை குழு உறுதிப்படுத்தும்).";
    return "You can apply for a Tamil Nadu Income Certificate through TN e-Sevai or an e-Sevai centre.\n\n**Official portal:** https://www.tnesevai.tn.gov.in/Citizen/\n\n**Common documents may include:** photo, address proof, ration card and self-declaration; salary or business details may apply. The exact checklist depends on your situation.\n\nWould you like the application steps? For optional ADINFO assistance: https://wa.me/919442546652 (the team will confirm availability and charges).";
  }

  // Recognize common spoken/phonetic misspellings of "passport" in Tanglish.
  const passportMention = /\b(?:passport|passp[o]?rt|pa[o]?s?po(?:r|re|ery|rt)|pa[o]?po(?:r|re|ery|rt))\b/.test(value);

  // Natural response when the visitor addresses ADINFO as "thambi".
  if (/^(?:thambi|thamb[iy]|thambi boss|thambi da)$/.test(value)) {
    if (mode === "tanglish") return "Sollunga thambi! Enna vishayam pesalaam?";
    if (mode === "tamil") return "சொல்லுங்கள் தம்பி! என்ன விஷயம் பேசலாம்?";
    return "Sure, thambi! What would you like to talk about?";
  }

  // Correct the awkward phrase from the earlier greeting instead of asking the model to interpret it.
  if (/^(?:eppovum|eppavum|eppozhudhum) nalla irukku[?!. ,]*(?: enna| ennathu)?$/.test(value) || /^(?:eppovum|eppavum) nalla irukku[?!. ,]* ennathu$/.test(value)) {
    if (mode === "tanglish") return "Mannichidunga thambi. \"Eppovum nalla irukku\" nu naan sonnadhu sariyana vaakkiyam illa. Naan \"Eppadi irukkeenga?\" nu dhaan kekkanum. Adhu en thappu.";
    if (mode === "tamil") return "மன்னிக்கவும் தம்பி. “எப்போதும் நல்லா இருக்கு” என்று நான் சொன்னது சரியான வாக்கியம் இல்லை. “எப்படி இருக்கிறீர்கள்?” என்றுதான் கேட்க வேண்டும். அது என் தவறு.";
    return "Sorry, that was an awkward sentence. I should have asked, “How are you?”";
  }

  // Natural acknowledgement when the user says they are doing well.
  if (/^(?:nalla|nala|nalama) (?:irukken|iruken|iruke|irukku|erukken|eruke|erukku)(?: bro| boss| da)?$/.test(value)) {
    if (mode === "tanglish") return "Super bro! Sandhosham 😊 Innaiku enna pesalam?";
    if (mode === "tamil") return "அருமை! மகிழ்ச்சி 😊 இன்று என்ன பேசலாம்?";
  }

  // Handle the actual values sent by the clickable passport buttons as the next conversation step.
  if (/^(?:fresh passport|pudhu passport|new passport)$/.test(value)) {
    if (mode === "tanglish") return { answer: "Sari boss! Fresh Passport-ku oru detail sollunga. Applicant 18 vayasu mudinjavaraa?", choices: [{ label: "18+ Adult", value: "Adult applicant" }, { label: "18-kku keezha", value: "Minor applicant" }] };
    if (mode === "tamil") return { answer: "சரி Boss! புதிய Passport-க்கு ஒரு விவரம் சொல்லுங்கள். விண்ணப்பிப்பவருக்கு 18 வயது முடிந்துவிட்டதா?", choices: [{ label: "18+ Adult", value: "Adult applicant" }, { label: "18 வயதுக்குக் கீழ்", value: "Minor applicant" }] };
    return { answer: "Sure. Is the applicant 18 or older?", choices: [{ label: "18+ Adult", value: "Adult applicant" }, { label: "Under 18", value: "Minor applicant" }] };
  }
  if (/^(?:renewal|reissue|renew passport)$/.test(value)) {
    if (mode === "tanglish") return { answer: "Sari boss! Renewal-ku unga old passport expiry aayiduchaa?", choices: [{ label: "Expired", value: "Passport expired" }, { label: "Innum valid", value: "Passport still valid" }] };
    if (mode === "tamil") return { answer: "சரி Boss! Passport Renewal-க்கு பழைய Passport காலாவதியாகிவிட்டதா?", choices: [{ label: "காலாவதியாகிவிட்டது", value: "Passport expired" }, { label: "இன்னும் Valid-ஆக உள்ளது", value: "Passport still valid" }] };
    return { answer: "Is your existing passport expired?", choices: [{ label: "Expired", value: "Passport expired" }, { label: "Still valid", value: "Passport still valid" }] };
  }
  if (/^(?:adult applicant|minor applicant)$/.test(value)) {
    const minor = value === "minor applicant";
    if (mode === "tanglish") return { answer: minor ? "Sari boss. Minor applicant-ku parent/guardian details-um thevai. Applicant-oda age evvalavu?" : "Sari boss. Adult Fresh Passport-ku application details ready pannalaam. Applicant-kitta Aadhaar irukkaa?", choices: minor ? [{ label: "0–4 years", value: "Applicant age 0 to 4" }, { label: "5–17 years", value: "Applicant age 5 to 17" }] : [{ label: "Aadhaar irukku", value: "Aadhaar available" }, { label: "Aadhaar illai", value: "No Aadhaar" }] };
    if (mode === "tamil") return { answer: minor ? "சரி Boss. Minor விண்ணப்பத்திற்கு பெற்றோர்/பாதுகாவலர் விவரங்களும் தேவை. விண்ணப்பிப்பவரின் வயது என்ன?" : "சரி Boss. Adult Fresh Passport விண்ணப்ப விவரங்களைத் தயார் செய்யலாம். விண்ணப்பிப்பவரிடம் Aadhaar உள்ளதா?", choices: minor ? [{ label: "0–4 வயது", value: "Applicant age 0 to 4" }, { label: "5–17 வயது", value: "Applicant age 5 to 17" }] : [{ label: "Aadhaar உள்ளது", value: "Aadhaar available" }, { label: "Aadhaar இல்லை", value: "No Aadhaar" }] };
    return { answer: minor ? "What is the minor applicant's age?" : "Does the adult applicant have Aadhaar?", choices: minor ? [{ label: "0–4 years", value: "Applicant age 0 to 4" }, { label: "5–17 years", value: "Applicant age 5 to 17" }] : [{ label: "Aadhaar available", value: "Aadhaar available" }, { label: "No Aadhaar", value: "No Aadhaar" }] };
  }

  // Continue every Passport intake choice with a clear next question; never request document numbers in chat.
  if (/^applicant age (?:0 to 4|5 to 17)$/.test(value)) {
    const age = value.endsWith("0 to 4") ? "0–4" : "5–17";
    if (mode === "tanglish") return `Sari boss. Applicant age group ${age}. Parent/guardian passport irukka? Passport number, Aadhaar number, OTP edhuvum inga share panna vendam.`;
    if (mode === "tamil") return `சரி Boss. விண்ணப்பிப்பவரின் வயது ${age}. பெற்றோர்/பாதுகாவலரிடம் Passport உள்ளதா? Passport எண், Aadhaar எண், OTP எதையும் இங்கே பகிர வேண்டாம்.`;
    return `Thanks. The applicant is in the ${age} age group. Does a parent or legal guardian hold a passport? Please do not share passport or Aadhaar numbers, or any OTP here.`;
  }

  if (/^(?:aadhaar available|no aadhaar)$/.test(value)) {
    if (value === "aadhaar available") {
      if (mode === "tanglish") return "Sari boss. Aadhaar number inga anuppa vendam. Aadhaar-la irukkura name, date of birth details unga other records-oda match aagudha?";
      if (mode === "tamil") return "சரி Boss. Aadhaar எண்ணை இங்கே அனுப்ப வேண்டாம். Aadhaar-ல் உள்ள பெயர், பிறந்த தேதி மற்ற ஆவணங்களுடன் பொருந்துகிறதா?";
      return "Thanks. Please do not send your Aadhaar number here. Do the name and date-of-birth details on it match your other records?";
    }
    if (mode === "tanglish") return "Parava illa boss. Aadhaar illadhadhu mattum vechu eligibility decide panna mudiyadhu. Passport Seva official document list-la unga situation-ku accepted proof irukka-nu check pannalaam. Vera accepted photo ID/address proof irukka?";
    if (mode === "tamil") return "பரவாயில்லை Boss. Aadhaar இல்லை என்பதைக் கொண்டு மட்டும் தகுதியை முடிவு செய்ய முடியாது. Passport Seva அதிகாரப்பூர்வ ஆவணப் பட்டியலில் உங்கள் நிலைக்கு ஏற்ற சான்று உள்ளதா என்று பார்க்கலாம். வேறு ஏற்றுக்கொள்ளப்படும் புகைப்பட அடையாளம்/முகவரிச் சான்று உள்ளதா?";
    return "That's okay. Aadhaar alone does not determine eligibility. We should check the official Passport Seva document list for your situation. Do you have another accepted photo ID or address proof?";
  }

  if (/^passport expired$/.test(value)) {
    if (mode === "tanglish") return "Sari boss. Old passport eppo expire aachu? Month and year mattum sollunga; passport number/photo inga share panna vendam.";
    if (mode === "tamil") return "சரி Boss. பழைய Passport எப்போது காலாவதியானது? மாதம், ஆண்டு மட்டும் சொல்லுங்கள்; Passport எண் அல்லது புகைப்படத்தை இங்கே பகிர வேண்டாம்.";
    return "When did the old passport expire? Please share only the month and year, not the passport number or a document photo.";
  }

  if (/^passport still valid$/.test(value)) {
    if (mode === "tanglish") return "Sari boss. Reissue yen thevai? Passport pages mudinjiducha, personal details change pannanuma, illa passport damage aayiducha?";
    if (mode === "tamil") return "சரி Boss. மீண்டும் Passport பெறுவதற்கான காரணம் என்ன? பக்கங்கள் முடிந்துவிட்டதா, தனிப்பட்ட விவரங்களை மாற்ற வேண்டுமா, அல்லது Passport சேதமடைந்ததா?";
    return "What is the reason for reissue: pages exhausted, a change to personal details, or a damaged passport?";
  }

  // A bare service name should be understood as an enquiry, not misclassified as a product.
  if (passportMention && !/(?:apply|application|pannanum|venum|vaanganum|edukka|edukkanum|renew|reissue|fresh)/.test(value)) {
    if (mode === "tanglish") return { answer: "Passport-ku help panren boss. Idhu first-time passport-aa, illa already passport irukkaa?", choices: [{ label: "Pudhu Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
    if (mode === "tamil") return { answer: "Passport விண்ணப்பிக்க உதவுகிறேன் Boss. இது முதல் Passport-ஆ, ஏற்கனவே Passport உள்ளதா?", choices: [{ label: "புதிய Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
    return { answer: "I can help with the passport process. Is this your first passport or a renewal?", choices: [{ label: "Fresh Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
  }

  // Keep passport intake conversational: show tappable choices instead of dumping links and instructions.
  if (passportMention && /(?:apply|application|pannanum|venum|vaanganum|edukka|edukkanum|renew|reissue|fresh)/.test(value)) {
    if (mode === "tanglish") return { answer: "Sari boss! Passport apply panna help panren. Idhu unga first passport-aa, illa already passport irukkaa?", choices: [{ label: "Pudhu Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
    if (mode === "tamil") return { answer: "சரி Boss! Passport விண்ணப்பிக்க உதவுகிறேன். இது உங்களுடைய முதல் Passport-ஆ, அல்லது ஏற்கனவே Passport உள்ளதா?", choices: [{ label: "புதிய Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
    return { answer: "I can help you apply for a passport. Is this your first passport or a renewal?", choices: [{ label: "Fresh Passport", value: "Fresh Passport" }, { label: "Renewal", value: "Renewal" }] };
  }

  // Answer capability questions directly instead of falling back to a generic topic menu.
  if (/^(?:unakku|unaku|unkitta|un kitta|unakku enna|unaku enna|unkitta enna).*(?:theriyum|theriyuthu|theriyuma|theriyatha|theriyadhu)?$/.test(value) || /^(?:enna ellam|ennaenna) (?:unakku|unaku) theriyum$/.test(value)) {
    if (mode === "tanglish") return "Enakku neraya vishayangal theriyum boss — Tamil, English, history, science, technology, coding, website development, business ideas, writing, design concepts, maths, learning, daily-life doubts nu pala topics-la help panna mudiyum. Neenga enna kettaalum, therinja vishayathai theliva solluven; theriyadha vishayam-na guess pannaama open-ah solluven.";
    if (mode === "tamil") return "எனக்கு தமிழ், ஆங்கிலம், வரலாறு, அறிவியல், தொழில்நுட்பம், coding, website development, business ideas, writing, கணிதம் உள்ளிட்ட பல விஷயங்களில் உதவ முடியும். தெரியாததைத் தெரியும் என்று சொல்லாமல் தெளிவாகச் சொல்வேன்.";
    return "I can help with a wide range of topics, including languages, history, science, technology, coding, website development, business ideas, writing, maths, and everyday questions. I’ll be clear when I’m unsure rather than guessing.";
  }

  // Keep common conversational acknowledgements available even during model outages.
  if (/^(thank you|thanks|thank u|thx|ty|thanks boss|thank you boss)$/.test(value)) {
    if (mode === "tanglish") return "Parava illa boss! Vera edhavadhu venumna sollunga.";
    if (mode === "tamil") return "பரவாயில்லை Boss! வேறு ஏதாவது உதவி வேண்டுமென்றால் சொல்லுங்கள்.";
    if (mode === "hindi") return "कोई बात नहीं! और किसी मदद की ज़रूरत हो तो बताइए।";
    return "You're welcome! Happy to help.";
  }
  if (/^(hello|hi|hey|good morning|good afternoon|good evening)$/.test(value)) {
    if (mode === "tanglish") return "Vanakkam boss! Eppadi irukkeenga?";
    if (mode === "tamil") return "வணக்கம் Boss! எப்படி இருக்கிறீர்கள்?";
    if (mode === "hindi") return "नमस्ते! आप कैसे हैं?";
    return "Hello! Good to hear from you.";
  }

  // Language requests and corrections are handled deterministically, before model inference.
  if (/(?:\btamil\b|\btamila\b|\btamizh\b).*(?:\bpesu\b|\bpesa\b|\bsollu\b)|(?:\bpesu\b|\bpesa\b).*(?:\btamil\b|\btamila\b|\btamizh\b)/.test(value)) {
    return "Sari boss. Inime unga kitta Tamil-la dhaan pesuven. Neenga Tanglish-la type pannina Tanglish-layum, Tamil script-la type pannina Tamil script-layum reply panren.";
  }
  if (/(?:english|inglish)/.test(value) &&
      /(?:solra|solre|sollura|pesura|pesure|pesu|pesunga)/.test(value) &&
      /(?:ethave|ethuku|edhuku|ithave|idha|itha|ippo|nee|ne|boss)/.test(value)) {
    return "Mannichidunga boss. Neenga Tamil-la pesa sonneenga; naan English-la reply pannitten. Ini neenga pesura style-laye Tamil-la reply panren.";
  }
  if (/^(tamil theriyatha|tamil theriyadha|unakku tamil theriyatha|unakku tamil theriyadha)$/.test(value)) {
    return "தெரியும் Boss! மன்னிக்கவும். இனிமேல் உங்களிடம் தமிழிலேயே பேசுகிறேன்.";
  }

  if (mode === "tamil" && /(?:english la solra|english la pesura|english ah solra|ethave english)/.test(value)) {
    return "மன்னிக்கவும் Boss. இனிமேல் தமிழிலேயே பதிலளிக்கிறேன்.";
  }
  if (mode === "tanglish") {
    if (/^(vanakkam|vanakam|vanakkam boss|vanakam boss)$/.test(value)) return "Vanakkam boss! Eppadi irukkeenga?";
    if (/^(boss|bossu)$/.test(value)) return "Sollunga boss!";
    if (value.includes("tamil") && value.includes("english") &&
        /(solra|soll|sona|sonna|pesuna|pesuren)/.test(value)) {
      return "Sorry boss. Neenga Tamil-la pesina Tamil-layum, Tanglish-la type pannina Tanglish-layum dhaan reply pannanum. Ini unga language style-aiye follow panren.";
    }
    if (value.includes("mobile") && value.includes("type") &&
        /(pannu|pannum|pannumpothu)/.test(value)) {
      return "Puriyudhu boss. Mobile-la irundhaalum Windows computer-la irundhaalum, neenga type panra language style-laye naan reply pannanum.";
    }
  }
  if (mode === "tamil" && /^வணக்கம்[!?.]*$/.test(String(message || "").trim())) {
    return "வணக்கம் Boss! எப்படி இருக்கிறீர்கள்?";
  }
  return null;
}

function hasLanguageMismatch(answer, mode) {
  if (!answer) return true;
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(answer);
  const hasDevanagari = /[\u0900-\u097F]/.test(answer);
  if (mode === "tanglish") {
    if (hasTamilScript || hasDevanagari) return true;
    const words = answer.toLowerCase().replace(/[^a-z\s']/g, " ").split(/\s+/).filter(Boolean);
    const englishMarkers = words.filter(w => ["the","and","you","your","are","is","was","were","this","that","what","how","can","will","with","for","from","have","has","hello","good","morning","thank","thanks","please"].includes(w)).length;
    const tamilMarkers = words.filter(w => TAMIL_LATIN_WORDS.has(w) || /^(pann|soll|irukk|theriy|puriy|var|por|vandh|pon|eduth|kuduth|saapt|thoong|ket|paath|paar)/.test(w)).length;
    return englishMarkers >= 2 && tamilMarkers === 0;
  }
  if (mode === "english") return hasDevanagari;
  if (mode === "tamil") return !hasTamilScript || hasDevanagari;
  if (mode === "hindi") return hasDevanagari ? false : true;
  return hasDevanagari;
}

function extractAssistantText(result) {
  const candidates = [
    result?.response,
    result?.output_text,
    result?.choices?.[0]?.message?.content,
    result?.result?.response,
    result?.result?.output_text
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate
        .filter(part => part && (part.type === "text" || typeof part.text === "string"))
        .map(part => typeof part === "string" ? part : part.text)
        .filter(Boolean)
        .join("");
      if (text.trim()) return text.trim();
    }
  }
  return "";
}

function getAllowedOrigins(env) {
  return (env.ALLOWED_ORIGIN || "https://www.adinfo.in,https://adinfo.in")
    .split(",").map(v => v.trim()).filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
  const allowed = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": allowed || "https://www.adinfo.in",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-ADINFO-AI-Build": WORKER_BUILD }
  });
}

function cleanMessages(input, currentMessage) {
  const source = Array.isArray(input) ? input : [];
  const cleaned = source.slice(-24).map(item => {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") return null;
    const content = item.content.trim().slice(0, 4000);
    return content ? { role: item.role, content } : null;
  }).filter(Boolean);

  // The website normally includes the current user message in messages.
  // Add it only if it is missing, avoiding duplicate latest turns.
  const last = cleaned[cleaned.length - 1];
  if (!last || last.role !== "user" || last.content !== currentMessage) {
    cleaned.push({ role: "user", content: currentMessage });
  }
  return cleaned.slice(-24);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigins = getAllowedOrigins(env);
    const headers = corsHeaders(origin, allowedOrigins);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    const taskRoute = url.pathname.match(/^\/api\/agent\/tasks(?:\/([a-zA-Z0-9_-]{8,80})(?:\/(approve|run))?)?$/);
    const isTaskApi = url.pathname === "/api/agent/tasks" || Boolean(taskRoute);
    const isRequestList = url.pathname === "/api/agent/requests";
    const isCustomerRequest = url.pathname === "/api/customer/request";
    if (url.pathname !== "/api/ask" && url.pathname !== "/api/agent/plan" && !isTaskApi && !isRequestList && !isCustomerRequest) {
      return json({ error: "Not found" }, 404, headers);
    }
    if (origin && !allowedOrigins.includes(origin)) {
      return json({ error: "Origin not allowed" }, 403, headers);
    }

    if (isRequestList) {
      if (!(await isOwnerAuthorized(request, env))) return json({ error: "Owner authentication required" }, 401, headers);
      if (!env.DB) return json({ error: "Request storage is not configured" }, 503, headers);
      if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, headers);
      try {
        const result = await env.DB.prepare("SELECT id, name, contact, message, status, created_at FROM customer_requests ORDER BY created_at DESC LIMIT 100").all();
        return json({ requests: result.results || [] }, 200, headers);
      } catch (error) {
        console.error("ADINFO_CUSTOMER_REQUEST_LIST_FAILED", { message: String(error?.message || error).slice(0, 200) });
        return json({ error: "Customer requests could not be loaded" }, 500, headers);
      }
    }

    if (isCustomerRequest) {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);
      if (!env.DB) return json({ error: "Enquiry service is temporarily unavailable" }, 503, headers);
      let intake;
      try { intake = await request.json(); } catch { return json({ error: "Invalid request" }, 400, headers); }
      if (!intake || typeof intake !== "object" || Array.isArray(intake)) return json({ error: "Invalid request" }, 400, headers);
      if (typeof intake.website !== "string" || intake.website.trim()) return json({ error: "Request could not be accepted" }, 400, headers);
      if (intake.consent !== true) return json({ error: "Please give consent before sending your enquiry" }, 400, headers);
      const message = typeof intake.message === "string" ? intake.message.trim().slice(0, 1500) : "";
      const name = typeof intake.name === "string" ? intake.name.trim().slice(0, 80) : "";
      const contact = typeof intake.contact === "string" ? intake.contact.trim().slice(0, 120) : "";
      if (message.length < 10) return json({ error: "Please describe your enquiry (at least 10 characters)" }, 400, headers);
      if (contact && !/^[+0-9() .-]{7,25}$/.test(contact) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return json({ error: "Please enter a valid phone number or email, or leave it blank" }, 400, headers);
      let rate;
      try { rate = await customerRequestRateLimit(request, env); }
      catch (error) {
        console.error("ADINFO_CUSTOMER_REQUEST_RATE_LIMIT_FAILED", { message: String(error?.message || error).slice(0, 160) });
        return json({ error: "Enquiry service is temporarily unavailable. Please try again shortly." }, 503, headers);
      }
      if (!rate.available) return json({ error: "Enquiry protection is not configured yet." }, 503, headers);
      if (!rate.allowed) return json({ error: "Too many enquiries. Please wait a minute before trying again." }, 429, { ...headers, "Retry-After": String(rate.retryAfter) });
      try {
        const id = crypto.randomUUID();
        const stamp = new Date().toISOString();
        await env.DB.prepare("INSERT INTO customer_requests (id, name, contact, message, consent_at, status, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?)").bind(id, name, contact, message, stamp, stamp).run();
        return json({ accepted: true, reference: id.slice(0, 8), message: "Your enquiry has been sent to ADINFO." }, 201, headers);
      } catch (error) {
        console.error("ADINFO_CUSTOMER_REQUEST_SAVE_FAILED", { message: String(error?.message || error).slice(0, 200) });
        return json({ error: "Your enquiry could not be saved right now. Please use WhatsApp instead." }, 500, headers);
      }
    }

    if (isTaskApi) {
      if (!(await isOwnerAuthorized(request, env))) return json({ error: "Owner authentication required" }, 401, headers);
      if (!env.DB) return json({ error: "Task history is not configured yet: D1 binding DB is required" }, 503, headers);
      if (url.pathname === "/api/agent/tasks" && request.method === "GET") {
        try { return json({ tasks: await listStoredTasks(env.DB) }, 200, headers); }
        catch (error) {
          console.error("ADINFO_AGENT_TASK_LIST_FAILED", { message: String(error?.message || error).slice(0, 240) });
          return json({ error: "Task history could not be loaded" }, 500, headers);
        }
      }
      if (taskRoute?.[1] && request.method === "GET" && !url.pathname.endsWith("/approve")) {
        const task = await getStoredTask(env.DB, safeTaskId(taskRoute[1]));
        return task ? json({ task }, 200, headers) : json({ error: "Task not found" }, 404, headers);
      }
      if (taskRoute?.[1] && taskRoute[2] === "run" && request.method === "POST") {
        const task = await getStoredTask(env.DB, safeTaskId(taskRoute[1]));
        if (!task) return json({ error: "Task not found" }, 404, headers);
        if (["completed","cancelled"].includes(task.status)) return json({ error: "This task is already closed", task }, 409, headers);
        if (!env.AI || typeof env.AI.run !== "function") return json({ error: "AI binding is not configured" }, 503, headers);
        try {
          const result = await executePlan({ taskId: task.id, goal: task.goal, plan: task.plan, approvals: task.approvals || {}, completedSteps: task.completed || [], tools: createAgentTools(env) });
          const saved = await saveExecutionResult(env.DB, task.id, result);
          return json({ task: saved, execution: result.status, result }, 200, headers);
        } catch (error) {
          console.error("ADINFO_AGENT_EXECUTION_FAILED", { message: String(error?.message || error).slice(0, 240) });
          return json({ error: "The task could not be executed safely." }, 500, headers);
        }
      }
      if (taskRoute?.[1] && url.pathname.endsWith("/approve") && request.method === "POST") {
        let approvalBody;
        try { approvalBody = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400, headers); }
        const stepId = typeof approvalBody?.stepId === "string" ? approvalBody.stepId.trim().slice(0, 80) : "";
        if (!stepId) return json({ error: "A step id is required" }, 400, headers);
        const approved = await approveStoredStep(env.DB, safeTaskId(taskRoute[1]), stepId);
        if (approved?.error === "not_found") return json({ error: "Task not found" }, 404, headers);
        if (approved?.error) return json({ error: "This step cannot be approved" }, 400, headers);
        return json({ task: approved, execution: "not_started", note: "Approval recorded. No external tool is connected to execute this action yet." }, 200, headers);
      }
      if (url.pathname === "/api/agent/tasks" && request.method === "POST") {
        if (!env.AI || typeof env.AI.run !== "function") return json({ error: "AI binding is not configured" }, 503, headers);
        let taskBody;
        try { taskBody = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400, headers); }
        const goal = typeof taskBody?.goal === "string" ? taskBody.goal.trim().slice(0, 2000) : "";
        if (!goal) return json({ error: "Please describe the task" }, 400, headers);
        try {
          const plan = await planGoal(env, goal, "match the language and writing style of the user");
          const task = await createStoredTask(env.DB, { id: crypto.randomUUID(), goal, plan });
          return json({ task, execution: "not_started" }, 201, headers);
        } catch (error) {
          console.error("ADINFO_AGENT_TASK_CREATE_FAILED", { message: String(error?.message || error).slice(0, 240) });
          return json({ error: "The task could not be saved. Check the D1 migration and try again." }, 500, headers);
        }
      }
      return json({ error: "Method not allowed" }, 405, headers);
    }

    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);
    if (!env.AI || typeof env.AI.run !== "function") {
      return json({ error: "AI binding is not configured" }, 503, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400, headers);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid request body" }, 400, headers);
    }

    if (url.pathname === "/api/agent/plan") {
      if (!(await isOwnerAuthorized(request, env))) return json({ error: "Owner authentication required" }, 401, headers);
      const goal = typeof body.goal === "string" ? body.goal.trim().slice(0, 2000) : "";
      if (!goal) return json({ error: "Please describe the task you want planned" }, 400, headers);
      try {
        const plan = await planGoal(env, goal, "match the language and writing style of the user");
        return json({ plan }, 200, headers);
      } catch (error) {
        console.error("ADINFO_AGENT_PLAN_FAILED", { name: error?.name || "Error", message: String(error?.message || error).slice(0, 300) });
        return json({ error: "The task plan could not be prepared right now" }, 502, headers);
      }
    }

    const message = typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";
    if (!message) {
      return json({ error: "Please enter a question" }, 400, headers);
    }

    const history = cleanMessages(body.messages, message);
    const language = getLanguageDirective(message, history.slice(0, -1));
    const deterministicReply = getDeterministicReply(message, language.mode);
    if (deterministicReply) {
      return json(typeof deterministicReply === "string" ? { answer: deterministicReply } : deterministicReply, 200, headers);
    }
    try {
      const messages = [
        { role: "system", content: SYSTEM_PROMPT + "\n\n" + language.prompt },
        ...history
      ];
      let result = await env.AI.run(MODEL, {
        messages,
        max_tokens: 900,
        temperature: 0.1
      });

      let answer = extractAssistantText(result);

      // One corrective pass catches script drift (especially Tanglish becoming Tamil/Hindi).
      if (answer && hasLanguageMismatch(answer, language.mode)) {
        result = await env.AI.run(MODEL, {
          messages: [
            ...messages,
            { role: "assistant", content: answer },
            { role: "user", content: "LANGUAGE FORMAT ERROR. Rewrite your immediately previous answer with the same meaning, but obey this exact required language and script: " + language.prompt + " Return only the corrected answer." }
          ],
          max_tokens: 900,
          temperature: 0.1
        });
        answer = extractAssistantText(result);
      }

      if (!answer) {
        console.warn("ADINFO_AI_EMPTY_RESPONSE", { build: WORKER_BUILD, model: MODEL });
        return json({ error: "The AI returned an empty response" }, 502, headers);
      }
      return json({ answer }, 200, headers);
    } catch (error) {
      // Keep diagnostic details in Worker logs, never in the public response.
      console.error("ADINFO_AI_INFERENCE_FAILED", {
        build: WORKER_BUILD,
        model: MODEL,
        name: error?.name || "Error",
        message: String(error?.message || error).slice(0, 500)
      });
      // Keep the conversation on-site during a temporary model outage; do not force a WhatsApp handoff.
      const fallback = language.mode === "tanglish"
        ? "Mannichidunga thambi, ippo AI service-la siru thadai irukku. Unga kelviyai marubadiyum anuppunga; inga thodarndhu pesalaam."
        : language.mode === "tamil"
          ? "மன்னிக்கவும் தம்பி, இப்போது AI சேவையில் சிறிய தடை உள்ளது. உங்கள் கேள்வியை மீண்டும் அனுப்புங்கள்; இங்கேயே தொடர்ந்து பேசலாம்."
          : language.mode === "hindi"
            ? "क्षमा कीजिए, AI सेवा अभी थोड़ी देर के लिए उपलब्ध नहीं है। कृपया अपना सवाल फिर से भेजें।"
            : "Sorry, the AI service is temporarily unavailable. Please try sending your question again here.";
      return json({ answer: fallback, temporary: true }, 200, headers);
    }
  }
};
