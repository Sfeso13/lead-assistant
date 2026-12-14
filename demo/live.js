const els = {
  chat: document.querySelector("#chat"),
  typing: document.querySelector("#typing"),
  quickReplies: document.querySelector("#quick-replies"),
  composer: document.querySelector("#composer"),
  message: document.querySelector("#message"),
  send: document.querySelector("#send"),
  reset: document.querySelector("#reset"),
  stageBadge: document.querySelector("#stage-badge"),
  scoreLabel: document.querySelector("#score-label"),
  scoreFill: document.querySelector("#score-fill"),
  scoreNote: document.querySelector("#score-note"),
  fieldIntent: document.querySelector("#field-intent"),
  fieldType: document.querySelector("#field-type"),
  fieldLocation: document.querySelector("#field-location"),
  fieldBudget: document.querySelector("#field-budget"),
  fieldStage: document.querySelector("#field-stage"),
  fieldNext: document.querySelector("#field-next"),
  matchCount: document.querySelector("#match-count"),
  matchesList: document.querySelector("#matches-list"),
  handoffCard: document.querySelector("#handoff-card"),
  handoffPreview: document.querySelector("#handoff-preview"),
  pipeline: [...document.querySelectorAll(".pipeline li")],
};

const userId =
  sessionStorage.getItem("lead-assistant-live-user") ||
  (crypto.randomUUID ? crypto.randomUUID() : `demo-${Date.now()}`);
sessionStorage.setItem("lead-assistant-live-user", userId);

let state = blankState();
let busy = false;
let lastMatchKey = "";

function blankState() {
  return {
    collected_info: {},
    stage: "new",
    lead_score: "cold",
    matched_properties: [],
    matching: false,
    notify: false,
    handoff: null,
  };
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function scrollChat() {
  requestAnimationFrame(() => {
    els.chat.scrollTop = els.chat.scrollHeight;
  });
}

function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = `message-row ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("span");
    avatar.className = "message-avatar";
    avatar.textContent = "L";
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

function addSystemMessage(text) {
  const node = document.createElement("div");
  node.className = "system-message";
  node.textContent = text;
  els.chat.appendChild(node);
  scrollChat();
}

function formatPrice(property) {
  const amount = Number(property.price).toLocaleString("en-US");
  return `${amount} MAD${property.listing_type === "rent" ? "/mo" : ""}`;
}

function addPropertyMessage(intro, properties) {
  if (!properties.length) return;

  const row = document.createElement("div");
  row.className = "message-row assistant";

  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.textContent = "L";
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
    thumb.style.background = property.gradient || "linear-gradient(145deg, #7b8f7a, #344a3f)";
    thumb.textContent = property.emoji || "🏠";
    card.appendChild(thumb);

    const info = document.createElement("div");
    info.className = "property-info";

    const title = document.createElement("h4");
    title.className = "property-title";
    title.textContent = property.title || "Property";
    info.appendChild(title);

    const meta = document.createElement("p");
    meta.className = "property-meta";
    meta.textContent = `${property.location || ""} · ${property.bedrooms || "—"} bed${
      property.bedrooms === 1 ? "" : "s"
    } · ${property.area || "—"} m²`;
    info.appendChild(meta);

    const price = document.createElement("div");
    price.className = "property-price";
    price.textContent = formatPrice(property);
    if (Number(property.score) >= 10) {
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
  scrollChat();
}

function showTyping(visible) {
  els.typing.classList.toggle("hidden", !visible);
  els.typing.setAttribute("aria-hidden", String(!visible));
}

function setBusy(value) {
  busy = value;
  els.message.disabled = value;
  els.send.disabled = value;
  els.reset.disabled = value;
  for (const chip of els.quickReplies.querySelectorAll("button")) {
    chip.disabled = value;
  }
  if (!value) els.message.focus();
}

function budgetLabel(collected) {
  if (!collected.budget) return null;
  return `${Number(collected.budget).toLocaleString("en-US")} MAD${
    collected.intent === "rent" ? "/mo" : ""
  }`;
}

function displayStage() {
  if (state.notify) return "handoff";
  return state.stage || "new";
}

function nextAction(collected) {
  if (state.notify) return "Agent handoff";
  if (!collected.intent) return "Ask intent";
  if (!collected.location) return "Ask location";
  if (!collected.property_type) return "Ask property type";
  if (!collected.budget) return "Ask budget";
  if (state.matching) return "Offer a visit";
  return "Offer alternatives";
}

function renderPanel() {
  const collected = state.collected_info || {};
  const stage = displayStage();
  const stageLabel = stage.charAt(0).toUpperCase() + stage.slice(1);

  els.stageBadge.textContent = stageLabel;
  els.stageBadge.className = `stage-badge stage-${stage}`;

  const order = ["new", "qualifying", "qualified", "handoff"];
  const current = order.indexOf(stage);
  els.pipeline.forEach((item, index) => {
    item.classList.toggle("active", index === current);
    item.classList.toggle("done", index < current);
  });

  const score = state.lead_score || "cold";
  els.scoreLabel.textContent = score.charAt(0).toUpperCase() + score.slice(1);
  els.scoreFill.style.width = score === "hot" ? "92%" : score === "warm" ? "58%" : "22%";
  els.scoreNote.textContent =
    score === "hot"
      ? "Clear intent and enough context to act"
      : score === "warm"
        ? "Some preferences captured"
        : "Waiting for intent";

  const setField = (element, value) => {
    element.textContent = value || "—";
    element.classList.toggle("empty", !value);
  };

  setField(
    els.fieldIntent,
    collected.intent === "buy" ? "Buy" : collected.intent === "rent" ? "Rent" : null
  );
  setField(
    els.fieldType,
    collected.property_type
      ? collected.property_type.charAt(0).toUpperCase() + collected.property_type.slice(1)
      : null
  );
  setField(els.fieldLocation, collected.location);
  setField(els.fieldBudget, budgetLabel(collected));
  setField(els.fieldStage, stageLabel);
  setField(els.fieldNext, nextAction(collected));

  const matches = state.matched_properties || [];
  els.matchCount.textContent = String(matches.length);
  els.matchesList.replaceChildren();

  if (matches.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "The n8n workflow will return matches as the lead qualifies.";
    els.matchesList.appendChild(empty);
  } else {
    for (const property of matches.slice(0, 4)) {
      const card = document.createElement("div");
      card.className = "match-card";

      const thumb = document.createElement("div");
      thumb.className = "match-thumb";
      thumb.style.background = property.gradient || "linear-gradient(145deg, #7b8f7a, #344a3f)";
      thumb.textContent = property.emoji || "🏠";
      card.appendChild(thumb);

      const copy = document.createElement("div");
      copy.className = "match-copy";

      const title = document.createElement("p");
      title.className = "match-title";
      title.textContent = property.title || "Property";
      copy.appendChild(title);

      const meta = document.createElement("p");
      meta.className = "match-meta";
      meta.textContent = `${property.location || ""} · ${property.bedrooms || "—"} bed · ${
        property.area || "—"
      } m²`;
      copy.appendChild(meta);

      card.appendChild(copy);

      const price = document.createElement("span");
      price.className = "match-price";
      price.textContent = formatPrice(property);
      card.appendChild(price);

      els.matchesList.appendChild(card);
    }
  }

  const showHandoff = Boolean(state.notify && state.handoff);
  els.handoffCard.classList.toggle("hidden", !showHandoff);
  if (showHandoff) {
    els.handoffPreview.textContent = state.handoff.preview || "";
  }
}

function renderQuickReplies() {
  const collected = state.collected_info || {};
  const replies = [];

  if (state.notify) {
    replies.push("Start over");
  } else if (!collected.intent) {
    replies.push("I'm looking to rent", "I want to buy");
  } else if (!collected.location) {
    replies.push("Casablanca", "Rabat", "Marrakech");
  } else if (!collected.property_type) {
    replies.push("Apartment", "Villa", "Studio", "Office");
  } else if (!collected.budget) {
    replies.push(
      collected.intent === "buy" ? "1.5M MAD" : "8,000 MAD/month",
      collected.intent === "buy" ? "2.5M MAD" : "12,000 MAD/month"
    );
  } else if (state.matching) {
    replies.push("Yes, book a visit", "Show other options");
  } else {
    replies.push("What's the process?", "Talk to an agent");
  }

  els.quickReplies.replaceChildren();
  for (const label of replies) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = label;
    chip.disabled = busy;
    chip.addEventListener("click", () => {
      if (label === "Start over") {
        void resetDemo();
        return;
      }
      void sendMessage(label);
    });
    els.quickReplies.appendChild(chip);
  }
}

async function api(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed with HTTP ${response.status}`);
  }

  return data;
}

async function sendMessage(text) {
  const trimmed = text.trim();
  if (!trimmed || busy) return;

  addMessage("user", trimmed);
  els.message.value = "";
  setBusy(true);
  renderQuickReplies();
  showTyping(true);

  try {
    const data = await api("/api/chat", { user_id: userId, message: trimmed });
    showTyping(false);
    addMessage("assistant", data.reply || "No reply from the workflow.");

    state = {
      collected_info: data.collected_info || {},
      stage: data.stage || "new",
      lead_score: data.lead_score || "cold",
      matched_properties: data.matched_properties || [],
      matching: Boolean(data.matching),
      notify: Boolean(data.notify),
      handoff: data.handoff || null,
    };

    const matchKey = state.matched_properties.map((property) => property.id).join(",");
    if (state.matched_properties.length > 0 && matchKey !== lastMatchKey) {
      addPropertyMessage(
        "Here are the closest matches from the workflow:",
        state.matched_properties.slice(0, 3)
      );
      lastMatchKey = matchKey;
    }

    if (state.notify) {
      addSystemMessage("Handoff summary prepared by the n8n workflow.");
    }

    renderPanel();
    renderQuickReplies();
  } catch (error) {
    showTyping(false);
    addSystemMessage(`Workflow error: ${error.message}`);
    addMessage(
      "assistant",
      "I couldn't reach the local workflow. Make sure `npm run demo:setup` has been run and n8n is healthy."
    );
  } finally {
    showTyping(false);
    setBusy(false);
    renderPanel();
    renderQuickReplies();
  }
}

async function resetDemo() {
  if (busy) return;
  setBusy(true);

  try {
    await api("/api/reset", { user_id: userId, action: "reset" });
  } catch {
    // The local state should still reset even if n8n is temporarily unavailable.
  }

  state = blankState();
  lastMatchKey = "";
  els.chat.replaceChildren();
  addMessage(
    "assistant",
    "Salam 👋 I'm Lead Assistant, the agency's first-contact assistant. Are you looking to buy or rent?"
  );
  renderPanel();
  setBusy(false);
  renderQuickReplies();
}

els.composer.addEventListener("submit", (event) => {
  event.preventDefault();
  void sendMessage(els.message.value);
});

els.reset.addEventListener("click", () => {
  void resetDemo();
});

addMessage(
  "assistant",
  "Salam 👋 I'm Lead Assistant, the agency's first-contact assistant. Are you looking to buy or rent?"
);
renderPanel();
renderQuickReplies();
