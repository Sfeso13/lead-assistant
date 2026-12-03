/* Atlas Lead AI — interactive demo
 * A dependency-free mirror of the n8n conversation loop.
 * The real system uses Evolution API + n8n + Gemini + Google Sheets.
 */

const PROPERTIES = [
  {
    id: "p1",
    listingType: "rent",
    type: "apartment",
    location: "Casablanca — Maarif",
    city: "Casablanca",
    price: 7500,
    bedrooms: 2,
    area: 78,
    title: "Sunny 2-bedroom in Maarif",
    description: "Bright apartment near shops and transport.",
    emoji: "🏙️",
    gradient: "linear-gradient(145deg, #7b8f7a, #344a3f)",
  },
  {
    id: "p2",
    listingType: "rent",
    type: "apartment",
    location: "Casablanca — Gauthier",
    city: "Casablanca",
    price: 9500,
    bedrooms: 2,
    area: 85,
    title: "Modern 2-bedroom in Gauthier",
    description: "Renovated apartment in a central neighborhood.",
    emoji: "🌿",
    gradient: "linear-gradient(145deg, #a68d72, #554437)",
  },
  {
    id: "p3",
    listingType: "rent",
    type: "studio",
    location: "Casablanca — Marina",
    city: "Casablanca",
    price: 5500,
    bedrooms: 1,
    area: 45,
    title: "Studio with marina views",
    description: "Compact studio, ideal for a single professional.",
    emoji: "⛵",
    gradient: "linear-gradient(145deg, #6f93a6, #2c4958)",
  },
  {
    id: "p4",
    listingType: "rent",
    type: "apartment",
    location: "Rabat — Agdal",
    city: "Rabat",
    price: 8000,
    bedrooms: 2,
    area: 80,
    title: "Quiet 2-bedroom in Agdal",
    description: "Family-friendly building close to schools.",
    emoji: "🏡",
    gradient: "linear-gradient(145deg, #8f9d78, #3d4d32)",
  },
  {
    id: "p5",
    listingType: "rent",
    type: "apartment",
    location: "Tangier — Malabata",
    city: "Tangier",
    price: 6500,
    bedrooms: 2,
    area: 70,
    title: "Sea-breeze apartment in Malabata",
    description: "Two bedrooms, walking distance to the corniche.",
    emoji: "🌊",
    gradient: "linear-gradient(145deg, #6f9ba3, #284b50)",
  },
  {
    id: "p6",
    listingType: "rent",
    type: "villa",
    location: "Marrakech — Palmeraie",
    city: "Marrakech",
    price: 18000,
    bedrooms: 4,
    area: 320,
    title: "Villa with private garden",
    description: "Four bedrooms, pool, and a large garden.",
    emoji: "🌴",
    gradient: "linear-gradient(145deg, #b38a5d, #5f4228)",
  },
  {
    id: "p7",
    listingType: "rent",
    type: "villa",
    location: "Casablanca — Californie",
    city: "Casablanca",
    price: 22000,
    bedrooms: 5,
    area: 400,
    title: "Family villa in Californie",
    description: "Spacious villa with a terrace and garage.",
    emoji: "🏛️",
    gradient: "linear-gradient(145deg, #9a877c, #4b3d38)",
  },
  {
    id: "p8",
    listingType: "rent",
    type: "office",
    location: "Casablanca — Casa Finance City",
    city: "Casablanca",
    price: 15000,
    bedrooms: 0,
    area: 120,
    title: "Office in Casa Finance City",
    description: "Open-plan office in a business district.",
    emoji: "💼",
    gradient: "linear-gradient(145deg, #7d879c, #333a4a)",
  },
  {
    id: "p9",
    listingType: "buy",
    type: "apartment",
    location: "Casablanca — Anfa",
    city: "Casablanca",
    price: 1450000,
    bedrooms: 2,
    area: 90,
    title: "2-bedroom near Anfa",
    description: "Well-maintained apartment in a sought-after area.",
    emoji: "🌇",
    gradient: "linear-gradient(145deg, #b68668, #5c3928)",
  },
  {
    id: "p10",
    listingType: "buy",
    type: "apartment",
    location: "Casablanca — Maarif",
    city: "Casablanca",
    price: 1850000,
    bedrooms: 3,
    area: 110,
    title: "3-bedroom in Maarif",
    description: "Large apartment with a balcony and parking.",
    emoji: "🏢",
    gradient: "linear-gradient(145deg, #8c7f93, #3f3548)",
  },
  {
    id: "p11",
    listingType: "buy",
    type: "apartment",
    location: "Rabat — Hay Riad",
    city: "Rabat",
    price: 1650000,
    bedrooms: 3,
    area: 105,
    title: "3-bedroom in Hay Riad",
    description: "Modern building in a quiet residential area.",
    emoji: "🌳",
    gradient: "linear-gradient(145deg, #82957c, #384534)",
  },
  {
    id: "p12",
    listingType: "buy",
    type: "studio",
    location: "Casablanca — Gauthier",
    city: "Casablanca",
    price: 850000,
    bedrooms: 1,
    area: 42,
    title: "Studio in Gauthier",
    description: "Good rental potential in the city center.",
    emoji: "🔑",
    gradient: "linear-gradient(145deg, #a18a6b, #4f3d29)",
  },
  {
    id: "p13",
    listingType: "buy",
    type: "villa",
    location: "Marrakech — Amelkis",
    city: "Marrakech",
    price: 4200000,
    bedrooms: 4,
    area: 450,
    title: "Golf-side villa in Amelkis",
    description: "Four bedrooms, pool, and mature gardens.",
    emoji: "⛳",
    gradient: "linear-gradient(145deg, #7d9a78, #354a31)",
  },
  {
    id: "p14",
    listingType: "buy",
    type: "office",
    location: "Casablanca — Sidi Maarouf",
    city: "Casablanca",
    price: 2200000,
    bedrooms: 0,
    area: 140,
    title: "Office space in Sidi Maarouf",
    description: "Ready-to-use office near the business parks.",
    emoji: "🖥️",
    gradient: "linear-gradient(145deg, #75839a, #2d3747)",
  },
];

const LOCATIONS = [
  { label: "Casablanca", aliases: ["casablanca", "casa", "الدار البيضاء", "dar el beida"] },
  { label: "Rabat", aliases: ["rabat", "الرباط"] },
  { label: "Marrakech", aliases: ["marrakech", "marrakesh", "مراكش"] },
  { label: "Tangier", aliases: ["tangier", "tanger", "طنجة"] },
  { label: "Agadir", aliases: ["agadir", "أكادير"] },
  { label: "Fes", aliases: ["fes", "fès", "fez", "فاس"] },
];

const TYPES = [
  { label: "apartment", aliases: ["apartment", "appartement", "appart", "flat", "شقة"] },
  { label: "studio", aliases: ["studio", "ستوديو"] },
  { label: "villa", aliases: ["villa", "riad", "فيلا"] },
  { label: "office", aliases: ["office", "bureau", "commercial", "مكتب"] },
];

const QUESTION = {
  intent: "Are you looking to buy or rent?",
  location: "Which city or neighborhood are you considering?",
  type: "What kind of property are you looking for — an apartment, villa, studio, or office?",
  budgetRent: "What monthly budget are you comfortable with?",
  budgetBuy: "What budget do you have in mind for the purchase?",
  bedrooms: "How many bedrooms would you like?",
};

const els = {
  chat: document.querySelector("#chat"),
  typing: document.querySelector("#typing"),
  quickReplies: document.querySelector("#quick-replies"),
  composer: document.querySelector("#composer"),
  message: document.querySelector("#message"),
  send: document.querySelector("#send"),
  autoplay: document.querySelector("#autoplay"),
  reset: document.querySelector("#reset"),
  stageBadge: document.querySelector("#stage-badge"),
  scoreLabel: document.querySelector("#score-label"),
  scoreFill: document.querySelector("#score-fill"),
  scoreNote: document.querySelector("#score-note"),
  fieldIntent: document.querySelector("#field-intent"),
  fieldType: document.querySelector("#field-type"),
  fieldLocation: document.querySelector("#field-location"),
  fieldBudget: document.querySelector("#field-budget"),
  fieldBedrooms: document.querySelector("#field-bedrooms"),
  fieldNext: document.querySelector("#field-next"),
  matchCount: document.querySelector("#match-count"),
  matchesList: document.querySelector("#matches-list"),
  handoffCard: document.querySelector("#handoff-card"),
  handoffPreview: document.querySelector("#handoff-preview"),
  pipeline: [...document.querySelectorAll(".pipeline li")],
};

let state = blankState();
let runId = 0;
let autoRunning = false;

function blankState() {
  return {
    intent: null,
    type: null,
    location: null,
    budget: null,
    bedrooms: null,
    stage: "new",
    score: "cold",
    matches: [],
    handoff: false,
    awaiting: null,
    recommended: false,
    busy: false,
    history: [],
  };
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'")
    .trim();
}

function numberFrom(raw) {
  let value = raw.replace(/\s/g, "");

  if (value.includes(",") && value.includes(".")) {
    // "1,500.50" -> 1500.50
    value = value.replace(/,/g, "");
  } else if (value.includes(",")) {
    const parts = value.split(",");
    if (parts.length > 2 || parts[parts.length - 1].length === 3) {
      // "8,000" or "1,500,000" -> thousands separators
      value = parts.join("");
    } else {
      // "1,5" -> decimal comma
      value = parts.join(".");
    }
  }

  return Number.parseFloat(value);
}

function parseBudget(text) {
  const t = normalize(text);
  let match = t.match(/(\d+(?:[.,]\d+)?)\s*(k|m|million|millions)\b/);
  if (match) {
    const value = numberFrom(match[1]);
    if (Number.isNaN(value)) return null;
    if (match[2] === "k") return Math.round(value * 1000);
    return Math.round(value * 1000000);
  }

  match = t.match(/(\d[\d\s.,]*)\s*(mad|dh|dhs|dirham|dirhams)\b/);
  if (match) {
    const value = numberFrom(match[1]);
    return Number.isNaN(value) ? null : Math.round(value);
  }

  match = t.match(/(?:budget|max|maximum|around|environ|vers|up to)\s*(?:de|:)?\s*(\d[\d\s.,]*)/);
  if (match) {
    const value = numberFrom(match[1]);
    return Number.isNaN(value) ? null : Math.round(value);
  }

  if (/\b(loyer|monthly|per month)\b/.test(t)) {
    match = t.match(/(\d[\d\s.,]*)/);
    if (match) {
      const value = numberFrom(match[1]);
      return Number.isNaN(value) ? null : Math.round(value);
    }
  }

  return null;
}

function parseBedrooms(text) {
  const t = normalize(text);
  const match = t.match(/(\d+)[\s-]*(bedrooms?|beds?|chambres?|br|pieces?|pieces?|pièces?)/);
  return match ? Number(match[1]) : null;
}

function extract(text) {
  const t = normalize(text);

  if (/\b(rent|renting|rental|louer|loue|location|a louer|إيجار|للكراء)\b/.test(t)) {
    state.intent = "rent";
  } else if (/\b(buy|buying|purchase|acheter|achat|achete|شراء|للبيع)\b/.test(t)) {
    state.intent = "buy";
  }

  for (const type of TYPES) {
    if (type.aliases.some((alias) => t.includes(alias))) {
      state.type = type.label;
      break;
    }
  }

  for (const location of LOCATIONS) {
    if (location.aliases.some((alias) => t.includes(alias))) {
      state.location = location.label;
      break;
    }
  }

  const budget = parseBudget(text);
  if (budget !== null && budget > 0) state.budget = budget;

  const bedrooms = parseBedrooms(text);
  if (bedrooms !== null) state.bedrooms = bedrooms;

  // Short answers to the current question.
  if (state.awaiting === "budget" && budget === null) {
    const standalone = t.match(/^(\d[\d\s.,]*)$/);
    if (standalone) {
      const value = numberFrom(standalone[1]);
      if (!Number.isNaN(value)) state.budget = Math.round(value);
    }
  }

  if (state.awaiting === "bedrooms" && bedrooms === null) {
    const standalone = t.match(/^(\d+)$/);
    if (standalone) state.bedrooms = Number(standalone[1]);
    else if (/\b(any|no preference|doesn't matter|does not matter|peu importe)\b/.test(t)) {
      state.bedrooms = "any";
    }
  }

  if (state.awaiting === "intent" && /\b(rent|louer|location)\b/.test(t)) state.intent = "rent";
  if (state.awaiting === "intent" && /\b(buy|acheter|achat)\b/.test(t)) state.intent = "buy";
}

function hasIntent() {
  return state.intent === "buy" || state.intent === "rent";
}

function missingField() {
  if (!hasIntent()) return "intent";
  if (!state.location) return "location";
  if (!state.type) return "type";
  if (!state.budget) return "budget";
  if (state.bedrooms === null) return "bedrooms";
  return null;
}

function questionFor(field) {
  if (field === "budget") {
    return state.intent === "buy" ? QUESTION.budgetBuy : QUESTION.budgetRent;
  }
  return QUESTION[field];
}

function scoreLead() {
  if (state.handoff) return "hot";
  const fields = [hasIntent(), state.location, state.type, state.budget].filter(Boolean).length;
  if (fields >= 4 || (fields >= 3 && state.bedrooms)) return "hot";
  if (fields >= 2) return "warm";
  return "cold";
}

function scoreLabel(score) {
  return score.charAt(0).toUpperCase() + score.slice(1);
}

function updateStage() {
  if (state.handoff) {
    state.stage = "handoff";
  } else if (hasIntent() && state.location && state.type && state.budget) {
    state.stage = "qualified";
  } else if (hasIntent() || state.location || state.type || state.budget || state.bedrooms) {
    state.stage = "qualifying";
  } else {
    state.stage = "new";
  }
  state.score = scoreLead();
}

function scoreProperty(property) {
  let score = 0;

  if (state.intent && property.listingType !== state.intent) return 0;
  if (state.intent) score += 3;

  if (state.budget) {
    if (property.price <= state.budget) score += 4;
    else if (property.price <= state.budget * 1.2) score += 2;
    else return 0;
  }

  if (state.location) {
    if (property.location.toLowerCase().includes(state.location.toLowerCase())) score += 3;
    else score -= 3;
  }

  if (state.type) {
    if (property.type === state.type) score += 2;
    else score -= 2;
  }

  if (typeof state.bedrooms === "number" && property.bedrooms === state.bedrooms) score += 1;

  return score;
}

function findMatches() {
  const scored = PROPERTIES.map((property) => ({ ...property, score: scoreProperty(property) }))
    .filter((property) => property.score >= 5)
    .sort((a, b) => b.score - a.score);

  // Prefer the requested city when any scored listing is available there.
  // If not, fall back to the broader set so the lead still gets options.
  const located = state.location
    ? scored.filter((property) =>
        property.location.toLowerCase().includes(state.location.toLowerCase())
      )
    : [];
  const locationPool = located.length > 0 ? located : scored;

  // Within that pool, prefer the requested property type when possible.
  const typed = state.type
    ? locationPool.filter((property) => property.type === state.type)
    : [];
  return (typed.length > 0 ? typed : locationPool).slice(0, 4);
}

function formatPrice(property) {
  const amount = property.price.toLocaleString("en-US");
  return property.listingType === "rent" ? `${amount} MAD/mo` : `${amount} MAD`;
}

function formatBudget() {
  if (!state.budget) return null;
  return state.intent === "rent"
    ? `${state.budget.toLocaleString("en-US")} MAD/mo`
    : `${state.budget.toLocaleString("en-US")} MAD`;
}

function addMessage(role, text) {
  if (role === "assistant") {
    state.history.push({ role: "assistant", content: text });
  } else if (role === "user") {
    state.history.push({ role: "user", content: text });
  }

  const row = document.createElement("div");
  row.className = `message-row ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.textContent = "A";
    row.appendChild(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const body = document.createElement("p");
  body.className = "bubble-text";
  body.textContent = text;
  bubble.appendChild(body);

  const time = document.createElement("span");
  time.className = "message-time";
  time.textContent = nowTime();
  bubble.appendChild(time);

  row.appendChild(bubble);
  els.chat.appendChild(row);
  scrollChat();
}

function addPropertyMessage(intro, properties) {
  const row = document.createElement("div");
  row.className = "message-row assistant";

  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.textContent = "A";
  row.appendChild(avatar);

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const body = document.createElement("p");
  body.className = "bubble-text";
  body.textContent = intro;
  bubble.appendChild(body);

  const stack = document.createElement("div");
  stack.className = "property-stack";

  for (const property of properties) {
    const card = document.createElement("article");
    card.className = "property-card";

    const thumb = document.createElement("div");
    thumb.className = "property-thumb";
    thumb.style.background = property.gradient;
    thumb.textContent = property.emoji;
    card.appendChild(thumb);

    const info = document.createElement("div");
    info.className = "property-info";

    const title = document.createElement("h4");
    title.className = "property-title";
    title.textContent = property.title;
    info.appendChild(title);

    const meta = document.createElement("p");
    meta.className = "property-meta";
    meta.textContent = `${property.location} · ${property.bedrooms || "—"} bed${
      property.bedrooms === 1 ? "" : "s"
    } · ${property.area} m²`;
    info.appendChild(meta);

    const price = document.createElement("div");
    price.className = "property-price";
    price.textContent = formatPrice(property);
    if (property.score >= 10) {
      const tag = document.createElement("span");
      tag.className = "property-tag";
      tag.textContent = "Best fit";
      price.appendChild(tag);
    }
    info.appendChild(price);

    card.appendChild(info);
    stack.appendChild(card);
  }

  bubble.appendChild(stack);

  const time = document.createElement("span");
  time.className = "message-time";
  time.textContent = nowTime();
  bubble.appendChild(time);

  row.appendChild(bubble);
  els.chat.appendChild(row);

  state.history.push({
    role: "assistant",
    content: `${intro}\n${properties
      .map((property) => `- ${property.title} (${formatPrice(property)})`)
      .join("\n")}`,
  });

  scrollChat();
}

function addSystemMessage(text) {
  const node = document.createElement("div");
  node.className = "system-message";
  node.textContent = text;
  els.chat.appendChild(node);
  scrollChat();
}

function scrollChat() {
  requestAnimationFrame(() => {
    els.chat.scrollTop = els.chat.scrollHeight;
  });
}

function showTyping(visible) {
  els.typing.classList.toggle("hidden", !visible);
  els.typing.setAttribute("aria-hidden", String(!visible));
}

async function botReply(text, delay = 700, run = runId) {
  if (run !== runId) return;
  showTyping(true);
  await sleep(delay);
  if (run !== runId) {
    showTyping(false);
    return;
  }
  showTyping(false);
  addMessage("assistant", text);
}

function setBusy(busy) {
  state.busy = busy;
  els.message.disabled = busy || state.handoff;
  els.send.disabled = busy || state.handoff;
  els.autoplay.disabled = busy || autoRunning;
  for (const chip of els.quickReplies.querySelectorAll("button")) {
    chip.disabled = busy;
  }
  if (!busy && !state.handoff) els.message.focus();
}

function renderPanel() {
  updateStage();

  const stageText = state.stage === "handoff" ? "Handoff" : scoreLabel(state.stage);
  els.stageBadge.textContent = stageText;
  els.stageBadge.className = `stage-badge stage-${state.stage}`;

  const order = ["new", "qualifying", "qualified", "handoff"];
  const current = order.indexOf(state.stage);
  els.pipeline.forEach((item, index) => {
    item.classList.toggle("active", index === current);
    item.classList.toggle("done", index < current);
  });

  els.scoreLabel.textContent = scoreLabel(state.score);
  const fill = state.score === "hot" ? 92 : state.score === "warm" ? 58 : 22;
  els.scoreFill.style.width = `${fill}%`;
  els.scoreNote.textContent =
    state.score === "hot"
      ? "Clear intent and enough context to act"
      : state.score === "warm"
        ? "Some preferences captured"
        : "Waiting for intent";

  const setField = (element, value) => {
    element.textContent = value ?? "—";
    element.classList.toggle("empty", !value);
  };

  setField(els.fieldIntent, state.intent ? `${state.intent === "buy" ? "Buy" : "Rent"}` : null);
  setField(els.fieldType, state.type ? state.type.charAt(0).toUpperCase() + state.type.slice(1) : null);
  setField(els.fieldLocation, state.location);
  setField(els.fieldBudget, formatBudget());
  setField(
    els.fieldBedrooms,
    state.bedrooms === "any" ? "Any" : state.bedrooms !== null ? String(state.bedrooms) : null
  );

  const missing = missingField();
  const next = state.handoff
    ? "Agent follow-up"
    : missing
      ? `Ask ${missing === "budget" ? "budget" : missing}`
      : state.matches.length
        ? "Offer a visit"
        : "Offer alternatives";
  setField(els.fieldNext, next);

  els.matchCount.textContent = String(state.matches.length);
  els.matchesList.replaceChildren();

  if (state.matches.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No matches yet. Add intent, location, type, and budget.";
    els.matchesList.appendChild(empty);
  } else {
    for (const property of state.matches.slice(0, 4)) {
      const card = document.createElement("div");
      card.className = "match-card";

      const thumb = document.createElement("div");
      thumb.className = "match-thumb";
      thumb.style.background = property.gradient;
      thumb.textContent = property.emoji;
      card.appendChild(thumb);

      const copy = document.createElement("div");
      copy.className = "match-copy";

      const title = document.createElement("p");
      title.className = "match-title";
      title.textContent = property.title;
      copy.appendChild(title);

      const meta = document.createElement("p");
      meta.className = "match-meta";
      meta.textContent = `${property.location} · ${property.bedrooms || "—"} bed · ${property.area} m²`;
      copy.appendChild(meta);

      card.appendChild(copy);

      const price = document.createElement("span");
      price.className = "match-price";
      price.textContent = formatPrice(property);
      card.appendChild(price);

      els.matchesList.appendChild(card);
    }
  }

  els.handoffCard.classList.toggle("hidden", !state.handoff);
  if (state.handoff) {
    els.handoffPreview.textContent = buildHandoffPreview();
  }
}

function buildHandoffPreview() {
  const lines = [
    "🔥 New qualified lead",
    "",
    `Intent: ${state.intent === "buy" ? "Buy" : "Rent"} · ${state.type ?? "property"}`,
    `Location: ${state.location ?? "—"}`,
    `Budget: ${formatBudget() ?? "—"}`,
    `Bedrooms: ${state.bedrooms === "any" ? "Any" : (state.bedrooms ?? "—")}`,
    `Score: ${scoreLabel(state.score)}`,
    `Matches shared: ${state.matches.length}`,
    "",
    "Suggested action: confirm visit availability and introduce yourself.",
  ];
  return lines.join("\n");
}

function renderQuickReplies() {
  const replies = [];

  if (state.handoff) {
    replies.push("Start a new conversation");
  } else if (state.awaiting === "visit") {
    replies.push("Yes, book a visit", "Show other options");
  } else if (state.awaiting === "broaden") {
    replies.push("Show me other options", "Connect me with an agent");
  } else {
    const missing = missingField();
    if (missing === "intent") replies.push("I'm looking to rent", "I want to buy");
    else if (missing === "location") replies.push("Casablanca", "Rabat", "Marrakech");
    else if (missing === "type") replies.push("Apartment", "Villa", "Studio", "Office");
    else if (missing === "budget") {
      if (state.intent === "buy") replies.push("1.5M MAD", "2.5M MAD");
      else replies.push("8,000 MAD/month", "12,000 MAD/month");
    } else if (missing === "bedrooms") replies.push("1 bedroom", "2 bedrooms", "3 bedrooms", "Any");
    else replies.push("What's the process?", "Talk to an agent");
  }

  els.quickReplies.replaceChildren();
  for (const label of replies) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = label;
    chip.disabled = state.busy;
    chip.addEventListener("click", () => {
      if (label === "Start a new conversation") {
        resetDemo();
        return;
      }
      if (label === "Connect me with an agent" || label === "Talk to an agent") {
        void handoff();
        return;
      }
      void sendUserMessage(label);
    });
    els.quickReplies.appendChild(chip);
  }
}

function isAffirmative(text) {
  return /\b(yes|yeah|yep|sure|ok|okay|please|oui|d'accord|daccord|bien sur|absolument|i'd like|i would like|interested|book|schedule|نعم|أيوه)\b/.test(
    normalize(text)
  );
}

function isNegative(text) {
  return /\b(no|not now|maybe later|non|pas maintenant|لا)\b/.test(normalize(text));
}

function isGreeting(text) {
  return /\b(hello|hi|hey|salam|salut|bonjour|bonsoir|مرحبا|السلام|hola)\b/.test(normalize(text));
}

function faqAnswer(text) {
  const t = normalize(text);

  if (/\b(process|procedure|how does|how do|etapes|etapes|deroulement)\b/.test(t)) {
    return "The process is simple: we narrow down the options, arrange visits for the ones you like, and connect you with the agent who handles the listing. No commitment until you are ready.";
  }
  if (/\b(fee|fees|commission|frais|honoraires)\b/.test(t)) {
    return "Agency fees depend on the transaction and the property. The agent will confirm the exact amount in writing before anything is signed.";
  }
  if (/\b(document|documents|dossier|paperwork)\b/.test(t)) {
    return "For a rental, you usually need an ID, proof of income, and a deposit. For a purchase, the notary guides you through the documents. I can have the agent send you a checklist.";
  }
  if (/\b(visit|visite|viewing|see the property)\b/.test(t)) {
    return "Visits are usually arranged within 24–48 hours, depending on the property and the owner's availability. If you share your preferred slots, I'll pass them to the agent.";
  }
  if (/\b(available|availability|disponible)\b/.test(t)) {
    return "I can confirm the listings I show you here. The agent confirms the final availability before a visit, since listings can move quickly.";
  }
  return null;
}

async function handoff(run = runId) {
  if (state.handoff) return;

  state.busy = true;
  state.handoff = true;
  state.awaiting = null;
  if (!state.matches.length && hasIntent() && state.location && state.type && state.budget) {
    state.matches = findMatches();
  }
  updateStage();
  renderPanel();
  renderQuickReplies();

  await botReply(
    "Perfect — I've prepared a summary for the agent who handles these listings. They'll contact you shortly to confirm the visit and answer anything else. You won't need to repeat your details.",
    750,
    run
  );

  if (run !== runId) return;

  addSystemMessage("Handoff event → notification workflow → agent email");
  state.busy = false;
  setBusy(false);
  renderPanel();
  renderQuickReplies();
}

async function respond(text, run = runId) {
  if (run !== runId) return;

  const before = { ...state };
  extract(text);
  updateStage();

  // A qualified lead can ask for a visit or an agent at any time.
  if (state.awaiting === "visit") {
    if (isAffirmative(text)) {
      await handoff(run);
      return;
    }
    if (isNegative(text)) {
      state.awaiting = "broaden";
      await botReply(
        "No problem. I can broaden the search or connect you with an agent — which would you prefer?",
        650,
        run
      );
      renderQuickReplies();
      renderPanel();
      return;
    }
  }

  if (state.awaiting === "broaden") {
    if (isAffirmative(text) || /agent|human|call|contact/.test(normalize(text))) {
      await handoff(run);
      return;
    }
    state.awaiting = null;
    state.recommended = false;
  }

  if (isGreeting(text) && !hasIntent()) {
    await botReply(
      "Salam 👋 I'm Atlas, the first-contact assistant for the agency. Are you looking to buy or rent?",
      550,
      run
    );
    state.awaiting = "intent";
    renderPanel();
    renderQuickReplies();
    return;
  }

  const faq = faqAnswer(text);
  if (faq) {
    await botReply(faq, 700, run);
    const missing = missingField();
    if (missing) {
      await botReply(questionFor(missing), 500, run);
      state.awaiting = missing;
    } else if (!state.matches.length) {
      state.matches = findMatches();
      await botReply("Would you like to see the closest matches?", 500, run);
      state.awaiting = "visit";
    }
    renderPanel();
    renderQuickReplies();
    return;
  }

  const missing = missingField();

  if (missing) {
    state.awaiting = missing;
    updateStage();
    renderPanel();
    renderQuickReplies();

    const changed =
      before.intent !== state.intent ||
      before.location !== state.location ||
      before.type !== state.type ||
      before.budget !== state.budget ||
      before.bedrooms !== state.bedrooms;

    const acknowledgement = changed
      ? pickAcknowledgement()
      : "I didn't catch that — no problem, let's keep it simple.";

    await botReply(`${acknowledgement} ${questionFor(missing)}`, 650, run);
    return;
  }

  // All required fields are present.
  state.matches = findMatches();
  updateStage();
  renderPanel();

  if (state.matches.length > 0) {
    if (state.recommended) {
      await botReply(
        "I've refreshed the shortlist based on what you told me. Would you like to visit one of these, or should I ask an agent to jump in?",
        650,
        run
      );
    } else {
      await botReply(
        `I found ${state.matches.length} ${
          state.matches.length === 1 ? "listing" : "listings"
        } close to your criteria. Here are the closest matches:`,
        700,
        run
      );
      if (run !== runId) return;
      addPropertyMessage("A few options worth a closer look:", state.matches.slice(0, 3));
      await botReply(
        "Would you like to visit one of these, or should I pass your details to the agent who handles them?",
        600,
        run
      );
    }
    state.recommended = true;
    state.awaiting = "visit";
    state.stage = "qualified";
    state.score = "hot";
  } else {
    await botReply(
      "I don't have an exact match for that combination right now. I can broaden the search, or I can pass your criteria to an agent who may have off-market options.",
      700,
      run
    );
    state.awaiting = "visit";
    state.stage = "qualified";
    state.score = "warm";
  }

  renderPanel();
  renderQuickReplies();
}

function pickAcknowledgement() {
  const options = ["Got it.", "Perfect.", "Noted.", "Thanks, that helps."];
  return options[Math.floor(Math.random() * options.length)];
}

async function sendUserMessage(text) {
  if (state.busy || state.handoff) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  const run = runId;
  addMessage("user", trimmed);
  els.message.value = "";
  setBusy(true);
  renderQuickReplies();

  await respond(trimmed, run);

  if (run !== runId) return;
  setBusy(false);
  renderPanel();
  renderQuickReplies();
}

async function resetDemo() {
  runId += 1;
  autoRunning = false;
  state = blankState();
  els.chat.replaceChildren();
  els.quickReplies.replaceChildren();
  showTyping(false);
  els.autoplay.disabled = false;
  els.autoplay.innerHTML = '<span class="button-icon" aria-hidden="true">▶</span> Auto demo';
  renderPanel();
  await greet();
}

async function greet() {
  const run = runId;
  showTyping(true);
  await sleep(500);
  if (run !== runId) return;
  showTyping(false);
  addMessage(
    "assistant",
    "Salam 👋 I'm Atlas, the agency's first-contact assistant. I can help you find a property and pass you to a human agent when you're ready. Are you looking to buy or rent?"
  );
  state.awaiting = "intent";
  updateStage();
  renderPanel();
  setBusy(false);
  renderQuickReplies();
  els.chat.scrollTop = els.chat.scrollHeight;
}

async function runAutoDemo() {
  if (autoRunning) return;
  autoRunning = true;
  await resetDemo();
  const run = runId;
  els.autoplay.disabled = true;
  els.autoplay.innerHTML = '<span class="button-icon" aria-hidden="true">■</span> Running';

  const script = [
    "Salam! I'm looking for an apartment to rent in Casablanca.",
    "My budget is around 8,000 MAD per month.",
    "2 bedrooms would be perfect.",
    "Yes, I'd like to visit the Maarif one.",
  ];

  for (const message of script) {
    if (run !== runId) break;
    await sleep(1100);
    if (run !== runId) break;
    // Reset the greeting's awaiting state so the engine uses the message content.
    await sendUserMessage(message);
  }

  if (run === runId) {
    autoRunning = false;
    els.autoplay.disabled = false;
    els.autoplay.innerHTML = '<span class="button-icon" aria-hidden="true">▶</span> Auto demo';
  }
}

els.composer.addEventListener("submit", (event) => {
  event.preventDefault();
  void sendUserMessage(els.message.value);
});

els.autoplay.addEventListener("click", () => {
  if (autoRunning) {
    runId += 1;
    autoRunning = false;
    els.autoplay.disabled = false;
    els.autoplay.innerHTML = '<span class="button-icon" aria-hidden="true">▶</span> Auto demo';
    setBusy(false);
    renderQuickReplies();
    return;
  }
  void runAutoDemo();
});

els.reset.addEventListener("click", () => {
  void resetDemo();
});

function loadPreview() {
  runId += 1;
  state = blankState();
  els.chat.replaceChildren();

  addMessage(
    "assistant",
    "Salam 👋 I'm Atlas, the agency's first-contact assistant. Are you looking to buy or rent?"
  );
  addMessage(
    "user",
    "Rent, please. A 2-bedroom apartment in Casablanca, budget around 8,000 MAD per month."
  );

  state.intent = "rent";
  state.type = "apartment";
  state.location = "Casablanca";
  state.budget = 8000;
  state.bedrooms = 2;
  state.matches = findMatches();
  state.recommended = true;
  state.awaiting = "visit";
  state.stage = "qualified";
  state.score = "hot";

  addMessage("assistant", "I found 2 listings close to your criteria. Here are the closest matches:");
  addPropertyMessage("A few options worth a closer look:", state.matches.slice(0, 2));

  updateStage();
  renderPanel();
  setBusy(false);
  renderQuickReplies();
  requestAnimationFrame(() => {
    els.chat.scrollTop = els.chat.scrollHeight;
  });
}

const previewMode = new URLSearchParams(window.location.search).get("preview") === "1";
if (previewMode) document.documentElement.classList.add("preview-mode");

renderPanel();
renderQuickReplies();
if (previewMode) {
  loadPreview();
} else {
  void greet();
}
