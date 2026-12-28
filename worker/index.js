// ADINFO ENTERPRISES — Cloudflare Workers AI backend
// Keep this source in sync with the deployed Worker.
// Required binding: AI (Workers AI)
// Model: @cf/zai-org/glm-4.7-flash
// Language routing safeguards: script-aware detection, deterministic greetings, and one correction pass.

const MODEL = "@cf/zai-org/glm-4.7-flash";
const SYSTEM_PROMPT = `You are ADINFO AI, a helpful, general-purpose conversational assistant for visitors to ADINFO ENTERPRISES in Andipatti, Theni, Tamil Nadu, India.

CORE BEHAVIOUR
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
- LANGUAGE DECISION PROCEDURE (follow before composing every reply):
  1. Judge the user's latest message by its words and meaning, NOT by the keyboard, operating system, browser, device, or alphabet alone.
  2. Tamil written with English/Latin letters is Tanglish. Common cues include "na/naan", "nee", "neenga", "enna/yenna", "epdi", "eppadi", "pesuna", "sonna", "solra", "sollu", "pannu", "panra", "irukku", "illa", "venum", "vanakkam", "nandri", "seri", "boss". If the message contains these Tamil words in a Tamil sentence structure, classify it as Tanglish and answer using English letters in natural spoken Tamil.
  3. Tamil script input => Tamil script output. Tanglish input => Tanglish output. English input => English output. Mixed input => match the dominant language and style.
  4. Never switch to Hindi unless the user explicitly asks for Hindi. Never switch Tanglish to English just because the input uses Latin letters.
  5. Keep the same style for the entire reply; do not mix Tamil script into a Tanglish reply unless the user used both scripts.
  6. Examples: "VANAKKAM" => "Vanakkam boss! Eppadi irukkeenga?"; "NA TAMILA SONA NE ENGLISH LA SOLRA" => "Sorry boss, neenga solradhu correct. Ini neenga Tanglish-la type pannina Tanglish-laye reply panren."; "NA MOBILE LA TYPE PANNUMPOTHU NE IPPADI SOLLAIYE" => "Puriyudhu boss. Mobile-la irundhaalum Windows-la irundhaalum, neenga type panra language style-laye naan reply pannanum."; "BOSS" => "Sollunga boss!".
- LANGUAGE MATCHING IS MANDATORY: identify the language AND writing style of the latest user message, then reply in that same style. If the user writes Tamil using Tamil letters, reply in Tamil letters. If the user writes Tamil using English letters (Tanglish / romanized Tamil), reply in natural Tanglish using English letters. If the user writes English, reply in English. Do not mistake romanized Tamil words such as "Vanakkam", "enna", "yenna", "epdi", "naan", "nee", "boss", "sollu", or "pesuna" for English just because they use Latin letters. A message containing Tamil words written in Latin letters is Tamil/Tanglish, not English.
- For "Vanakkam", reply in matching style: to "Vanakkam" say "Vanakkam! Eppadi irukkeenga?" (not "How can I help you today?"). To "வணக்கம்" reply "வணக்கம்! எப்படி இருக்கிறீர்கள்?".
- If the user says "Na tamila pesuna ne english la ans panra" or equivalent, understand that they are complaining about language mismatch. Apologize briefly in Tanglish and confirm: "Sorry boss, ini neenga Tanglish-la pesினா Tanglish-layum, Tamil-la pesினா Tamil-layum பதில் சொல்றேன்." Keep the response in the user's style.
- Never produce nonsensical meta-translations such as "Unnaku enna seiyum? Adhu Tamil la solra, naan English la solren." Do not describe the language choice; simply answer naturally in the matching language.
- If the user sends a short greeting, name, or address such as "Boss", acknowledge it naturally in the same style (for example, "Sollunga boss!" for Tanglish, "சொல்லுங்கள் Boss!" for Tamil script) instead of repeating the previous answer.
- Be concise, warm, clear, and grammatically natural. Do not output awkward literal translations.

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
- Do not imply ADINFO is a government department or government-owned. Never imply government affiliation.
- Do not claim a service is available, approved, authorised, in stock, or currently being offered unless the provided facts establish it. For uncertain service details, say the ADINFO team must confirm.
- Never invent prices, stock, appointments, timelines, guarantees, or eligibility. For price questions, explain that the team must confirm based on requirements; do not promise a quote unless asked to collect details.
- Do not claim live web search, real-time information, or external actions that this system has not performed.

SAFETY
- Never ask for OTPs, passwords, UPI PINs, ATM PINs, bank PINs, full card details, or full Aadhaar numbers.
- For sensitive account or payment issues, direct the visitor to official channels.
- Do not claim to have booked, purchased, submitted, contacted, or completed anything unless a connected tool actually confirms it.

If you do not know something, say so plainly and offer a useful next step.`;

function getLanguageDirective(message) {
  const value = String(message || "").trim();

  // Script is the strongest signal: Tamil-script input must receive Tamil-script output.
  if (/[\u0B80-\u0BFF]/.test(value)) {
    return {
      mode: "tamil",
      prompt: "STRICT CURRENT-TURN OVERRIDE: The latest user message is written in Tamil script. Reply in natural Tamil script. Do not use Hindi. English technical terms or proper names are allowed only when necessary."
    };
  }

  // Devanagari is treated as Hindi only when the user actually types in that script.
  if (/[\u0900-\u097F]/.test(value)) {
    return {
      mode: "hindi",
      prompt: "STRICT CURRENT-TURN OVERRIDE: The latest user message is written in Devanagari. Reply in the same language and script. Do not switch languages."
    };
  }

  const words = value.toLowerCase().match(/[a-z]+/g) || [];
  const tamilRomanWords = new Set([
    "vanakkam", "vanakam", "naan", "nan", "na", "nee", "ne", "neenga",
    "ungal", "unga", "ungalukku", "ungaloda", "enakku", "enaku", "unakku",
    "unaku", "enna", "yenna", "enga", "engalukku", "epdi", "eppadi",
    "tamila", "tamil", "sonna", "sona", "sonnen", "solra", "sollu",
    "sollunga", "solla", "solren", "solluren", "pesuna", "pesu", "pesa",
    "pannumpothu", "pannum", "pannu", "panra", "panren", "panringa",
    "irukka", "irukiya", "irukiya", "irukkinga", "irukkeenga", "irukku",
    "illa", "illai", "venum", "venama", "seri", "sari", "aama", "ama",
    "ippo", "ippadi", "ithu", "idhu", "athu", "adhu", "inga", "anga",
    "yen", "ethuku", "ethukku", "edhuku", "appo", "apdi", "maari",
    "mattum", "pola", "romba", "konjam", "kudunga", "tharu", "thanga",
    "ponga", "vaanga", "paaru", "parunga", "mudiyum", "mudiyala",
    "theriyuma", "boss", "da", "di"
  ]);
  // Do not classify ordinary English sentences as Tanglish just because they
  // contain one ambiguous word such as "boss" or "Tamil". Strong Tamil cues
  // can stand alone; otherwise require at least two Tamil-word cues.
  const strongSingleWordCues = new Set([
    "vanakkam", "vanakam", "naan", "nan", "na", "nee", "neenga",
    "enakku", "enaku", "unakku", "unaku", "enna", "yenna",
    "epdi", "eppadi", "seri", "sari", "aama", "ama", "illa",
    "illai", "venum", "nandri", "sollu"
  ]);
  const tamilCount = words.filter(word => tamilRomanWords.has(word)).length;
  const hasStrongCue = words.some(word => strongSingleWordCues.has(word));
  const isSingleWordGreeting = /^(boss|bossu|vanakkam|vanakam|seri|sari|aama|ama|nandri)$/i.test(value);

  if (hasStrongCue || tamilCount >= 2 || isSingleWordGreeting) {
    return {
      mode: "tanglish",
      prompt: "STRICT CURRENT-TURN OVERRIDE: The latest user message is ROMANIZED TAMIL (TANGLISH), not English. Reply ONLY in natural spoken Tamil written with English/Latin letters. Do NOT use Tamil script, English sentences, or Hindi. Keep the whole answer in Tanglish. Example: VANAKKAM => 'Vanakkam boss! Eppadi irukkeenga?'. If the user complains about language mismatch, briefly say: 'Sorry boss, ini neenga Tanglish-la type pannina Tanglish-laye reply panren.'"
    };
  }

  return {
    mode: "english",
    prompt: "STRICT CURRENT-TURN OVERRIDE: The latest user message is English. Reply in clear, natural English. Do not switch to Hindi or Tamil unless explicitly requested."
  };
}

function getDeterministicReply(message, mode) {
  const value = String(message || "").trim().toLowerCase().replace(/[!?.,]+$/g, "").trim();

  // Explicit language requests override the script used to type the request.
  if (/^(tamil|speak tamil|speak in tamil|tamila sollu|tamil la sollu|tamil pesu)$/.test(value)) {
    return "சரி Boss! இனிமேல் தமிழிலேயே பேசுகிறேன். என்ன பேசலாம்?";
  }
  if (/^(tamil theriyatha|tamil theriyadha|unakku tamil theriyatha|unakku tamil theriyadha)$/.test(value)) {
    return "தெரியும் Boss! மன்னிக்கவும். இனிமேல் உங்களிடம் தமிழிலேயே பேசுகிறேன்.";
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
  if (mode === "tanglish") return hasTamilScript || hasDevanagari;
  if (mode === "tamil") return !hasTamilScript || hasDevanagari;
  if (mode === "hindi") return hasDevanagari ? false : true;
  return hasDevanagari;
}

function getAllowedOrigins(env) {
  return (env.ALLOWED_ORIGIN || "https://www.adinfo.in,https://adinfo.in")
    .split(",").map(v => v.trim()).filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
  const allowed = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": allowed || "https://www.adinfo.in",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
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
    if (url.pathname !== "/api/ask") {
      return json({ error: "Not found" }, 404, headers);
    }
    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405, headers);
    }
    if (origin && !allowedOrigins.includes(origin)) {
      return json({ error: "Origin not allowed" }, 403, headers);
    }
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

    const message = typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";
    if (!message) {
      return json({ error: "Please enter a question" }, 400, headers);
    }

    const history = cleanMessages(body.messages, message);
    const language = getLanguageDirective(message);
    const deterministicReply = getDeterministicReply(message, language.mode);
    if (deterministicReply) {
      return json({ answer: deterministicReply }, 200, headers);
    }
    try {
      const messages = [
        { role: "system", content: SYSTEM_PROMPT + "\n\n" + language.prompt },
        ...history
      ];
      let result = await env.AI.run(MODEL, {
        messages,
        max_tokens: 900,
        temperature: 0.35
      });

      let answer = typeof result?.response === "string"
        ? result.response.trim()
        : typeof result?.output_text === "string"
          ? result.output_text.trim()
          : "";

      // One corrective pass catches script drift (especially Tanglish becoming Tamil/Hindi).
      if (answer && hasLanguageMismatch(answer, language.mode)) {
        result = await env.AI.run(MODEL, {
          messages: [
            ...messages,
            { role: "assistant", content: answer },
            { role: "user", content: "LANGUAGE FORMAT ERROR. Rewrite your immediately previous answer with the same meaning, but obey this exact required language and script: " + language.prompt + " Return only the corrected answer." }
          ],
          max_tokens: 900,
          temperature: 0.15
        });
        answer = typeof result?.response === "string"
          ? result.response.trim()
          : typeof result?.output_text === "string"
            ? result.output_text.trim()
            : "";
      }

      if (!answer) {
        return json({ error: "The AI returned an empty response" }, 502, headers);
      }
      return json({ answer }, 200, headers);
    } catch (error) {
      // Do not expose internal exception details to website visitors.
      return json({ error: "AI service is temporarily unavailable" }, 502, headers);
    }
  }
};
