// ADINFO ENTERPRISES — Cloudflare Workers AI backend
// Keep this source in sync with the deployed Worker.
// Passport guidance and its regression test are deployed together.
// Required binding: AI (Workers AI)
// Model: @cf/zai-org/glm-4.7-flash
// Language routing safeguards: script-aware detection, deterministic greetings, and one correction pass.

const MODEL = "@cf/zai-org/glm-4.7-flash";
const WORKER_BUILD = "adinfo-ai-passport-guidance-2026-12-29";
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
- Do not imply ADINFO is a government department or government-owned. Never imply government affiliation.
- Do not claim a service is available, approved, authorised, in stock, or currently being offered unless the provided facts establish it. For uncertain service details, say the ADINFO team must confirm.
- Never invent prices, stock, appointments, timelines, guarantees, or eligibility. For price questions, explain that the team must confirm based on requirements; do not promise a quote unless asked to collect details.
- Do not claim live web search, real-time information, or external actions that this system has not performed.

SAFETY
- Never ask for OTPs, passwords, UPI PINs, ATM PINs, bank PINs, full card details, or full Aadhaar numbers.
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

  // Handle common Tamil Nadu income-certificate requests without depending on model availability.
  if (/(?:income\s*(?:certificate|cetrificate|cert)|varumana\s*(?:sanrithal|certificate|cetrificate)|varumaanam\s*(?:sanrithal|certificate|cetrificate))/.test(value)) {
    if (mode === "tanglish") return "Sari boss. Tamil Nadu-la Income Certificate (Varumana Sanrithal) TN e-Sevai moolama apply pannalaam; e-Sevai centre-layum apply pannalaam. Official portal: https://www.tnesevai.tn.gov.in/Citizen/. Usually thevai padakoodiya documents: applicant photo, address proof, family/smart ration card, self-declaration, latest salary certificate (salary vaanguravanga), PAN card; business irundhaal TIN/trade details, nilam/veedu ownership details-um ketkalaam. Ellaa documents-um ellarukkum porundhaadhu; application-ku thevaiyana list-ai portal/centre-la confirm pannunga. Neenga online-la apply panna steps venuma, illa documents list mattum venuma?";
    if (mode === "tamil") return "சரி Boss. தமிழ்நாட்டில் வருமானச் சான்றிதழை (Income Certificate) TN e-Sevai இணையதளம் மூலமாகவோ அருகிலுள்ள e-Sevai மையம் மூலமாகவோ விண்ணப்பிக்கலாம். அதிகாரப்பூர்வ தளம்: https://www.tnesevai.tn.gov.in/Citizen/. பொதுவாக விண்ணப்பதாரர் புகைப்படம், முகவரிச் சான்று, குடும்ப அட்டை, சுய உறுதிமொழி, சம்பளம் பெறுபவர்களுக்கு சமீபத்திய சம்பளச் சான்று, PAN அட்டை போன்றவை தேவைப்படலாம். தொழில் செய்பவர்களுக்கு TIN/தொழில் விவரம், நிலம் மற்றும் வீட்டு உரிமை விவரங்களும் கேட்கப்படலாம். எல்லா ஆவணங்களும் அனைவருக்கும் பொருந்தாது; விண்ணப்பிக்கும் முன் அதிகாரப்பூர்வ பட்டியலைச் சரிபார்க்கவும். ஆன்லைனில் விண்ணப்பிக்கும் படிகளைச் சொல்லட்டுமா, அல்லது தேவையான ஆவணங்களை மட்டும் பார்க்க வேண்டுமா?";
    return "You can apply for a Tamil Nadu Income Certificate through the official TN e-Sevai portal or at an e-Sevai centre: https://www.tnesevai.tn.gov.in/Citizen/. Commonly requested documents may include an applicant photo, address proof, family/smart ration card, self-declaration, latest salary certificate (if applicable), and PAN card. Business and property details may also be requested where relevant. The exact checklist depends on the applicant, so confirm it on the official portal or at the centre. Would you like the online application steps or just the document checklist?";
  }

  // Give reliable Indian passport guidance and an optional ADINFO contact route.
  if (/\bpassport\b/.test(value) && /(?:apply|application|pannanum|venum|vaanganum|edukka|edukkanum|renew|reissue|fresh)/.test(value)) {
    if (mode === "tanglish") return "Sari boss. India-la fresh passport apply panna official Passport Seva portal: https://www.passportindia.gov.in/psp/Apply. Mudhal-la register/login pannunga; 'Apply for Fresh Passport/Re-issue' select panni form fill & submit pannunga. Adhukku piragu fee pay panni PSK/POPSK appointment book pannunga. Appointment-naal original documents-oda neengale poganum; anga photo/biometrics eduppanga. Police verification application details-ai poruthu nadakkum.\n\nCommon documents: DOB proof, current address proof, identity proof; exact list unga age, application type, special circumstances poruthu maarum. Aadhaar mattum podhum-nu assume pannaadheenga. Official document guidance: https://www.passportindia.gov.in/psp/GettingStarted. Theni district Madurai Regional Passport Office jurisdiction-la varudhu.\n\nForm fill panna / appointment guidance-ku ADINFO team help venumna WhatsApp pannunga: https://wa.me/919442546652. Service availability & charges-ai team-kitta confirm pannunga. OTP/password yaarukkum share pannaadheenga. Idhu first-time passport-aa, illa renewal/reissue-aa?";
    if (mode === "tamil") return "சரி Boss. இந்தியாவில் புதிய Passport விண்ணப்பிக்க அதிகாரப்பூர்வ Passport Seva தளம்: https://www.passportindia.gov.in/psp/Apply. முதலில் பதிவு செய்து Login செய்யவும். 'Apply for Fresh Passport/Re-issue' என்பதைத் தேர்வு செய்து விண்ணப்பத்தை நிரப்பி சமர்ப்பிக்கவும். பின்னர் கட்டணம் செலுத்தி PSK/POPSK சந்திப்பு நேரத்தை முன்பதிவு செய்யவும். குறிப்பிட்ட நாளில் அசல் ஆவணங்களுடன் விண்ணப்பதாரர் நேரில் செல்ல வேண்டும்; அங்கு புகைப்படம் மற்றும் பயோமெட்ரிக் விவரங்கள் பெறப்படும். காவல் சரிபார்ப்பு விண்ணப்ப விவரங்களைப் பொறுத்து நடைபெறும்.\n\nபொதுவாக பிறந்த தேதி, தற்போதைய முகவரி மற்றும் அடையாளச் சான்றுகள் தேவைப்படும். வயது மற்றும் விண்ணப்ப வகையைப் பொறுத்து ஆவணப் பட்டியல் மாறும்; Aadhaar மட்டும் போதும் என்று கருத வேண்டாம். அதிகாரப்பூர்வ ஆவண வழிகாட்டி: https://www.passportindia.gov.in/psp/GettingStarted. தேனி மாவட்டம் மதுரை Regional Passport Office வரம்பில் வருகிறது.\n\nபடிவம் நிரப்புதல் அல்லது appointment வழிகாட்டுதலுக்கு ADINFO குழுவின் உதவி வேண்டுமெனில் WhatsApp செய்யலாம்: https://wa.me/919442546652. சேவை கிடைப்பது மற்றும் கட்டணத்தை குழுவிடம் உறுதிப்படுத்திக் கொள்ளுங்கள். OTP/கடவுச்சொல்லை யாரிடமும் பகிர வேண்டாம். இது முதல் Passport விண்ணப்பமா, அல்லது புதுப்பித்தல்/மறுவெளியீடா?";
    return "To apply for a fresh Indian passport, use the official Passport Seva portal: https://www.passportindia.gov.in/psp/Apply. Register or log in, choose 'Apply for Fresh Passport/Re-issue', complete and submit the form, pay the applicable fee, and book a PSK/POPSK appointment. The applicant must attend in person with original documents for photo and biometrics. Police verification depends on the application.\n\nCommon proof categories include date of birth, present address, and identity; the exact checklist depends on age and application type. Do not assume Aadhaar alone is sufficient. Check the official document guidance: https://www.passportindia.gov.in/psp/GettingStarted. Theni district falls under the Regional Passport Office, Madurai.\n\nFor help with form filling or appointment guidance, contact ADINFO on WhatsApp: https://wa.me/919442546652. Confirm service availability and charges with the team first. Never share OTPs or passwords. Is this a first passport, or a renewal/re-issue?";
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
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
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
    const language = getLanguageDirective(message, history.slice(0, -1));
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
      return json({ error: "AI service is temporarily unavailable" }, 502, headers);
    }
  }
};
