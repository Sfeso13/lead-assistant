# Atlas Lead AI

**An AI first-contact agent for Moroccan real estate — built with n8n, WhatsApp, and Gemini.**

Atlas answers new WhatsApp leads, qualifies them one question at a time, recommends relevant listings, and hands the conversation to a human agent with a complete summary.

<p>
  <img alt="n8n" src="https://img.shields.io/badge/n8n-workflow-EA4B71?logo=n8n&logoColor=white">
  <img alt="WhatsApp" src="https://img.shields.io/badge/WhatsApp-Evolution%20API-25D366?logo=whatsapp&logoColor=white">
  <img alt="Gemini" src="https://img.shields.io/badge/Gemini-structured%20extraction-4285F4?logo=google&logoColor=white">
  <img alt="Google Sheets" src="https://img.shields.io/badge/Google%20Sheets-lead%20store-34A853?logo=googlesheets&logoColor=white">
  <img alt="Status" src="https://img.shields.io/badge/status-working%20prototype-f59e0b">
</p>

> **[Portfolio case study](CASE_STUDY.md).** This repository documents a working prototype, the workflow exports, the architecture, and the decisions behind it. It is intentionally honest about what is production-ready and what is not.

---

## The problem

A busy local agency receives the same WhatsApp questions every day:

- “Is this apartment still available?”
- “What is the price?”
- “Do you have something similar in my budget?”
- “Can I visit this weekend?”

Most conversations follow the same pattern, but an agent still has to reply, work out what the lead wants, collect requirements, find listings, and route the conversation to the right person. Response times suffer, notes are inconsistent, and agents spend their time on leads who may never qualify.

The goal was **not** to replace agents. It was to make sure agents only enter the conversation when there is a qualified lead and enough context to act.

## The solution

Atlas treats the first conversation as a small, observable pipeline rather than a single “do everything” chatbot:

1. **Receive** a WhatsApp message through Evolution API.
2. **Load** the lead’s conversation state and history.
3. **Extract** structured information with a narrowly scoped LLM call.
4. **Match** listings with deterministic, explainable scoring.
5. **Compose** a natural reply that asks one useful question at a time.
6. **Persist** the updated lead state.
7. **Hand off** to an agent when the lead is qualified — with a summary, not just a ping.

The language model never browses the database, mutates records, or decides which tools to call. It receives only the context needed for one job.

---

## Interactive demo

The demo is a self-contained simulation of the conversation and the lead-state panel. It needs no API keys and sends no WhatsApp messages.

![Atlas Lead AI interactive demo](assets/demo-preview.png)

```bash
python3 -m http.server 3000 -d demo
# open http://localhost:3000
```

Or open [`demo/index.html`](demo/index.html) directly in a browser.

The demo mirrors the real workflow's behaviour:

- one question at a time
- intent, location, property type, budget, and bedroom extraction
- budget-aware listing matches
- a live lead score and stage
- a realistic agent handoff summary

### Live local workflow demo

There is also a version that runs the **actual n8n workflow** behind the same chat UI. It needs only a Gemini API key — no Google Cloud project, OAuth, Google Sheet, Gmail, Evolution API, or WhatsApp.

```bash
npm run demo:setup   # starts postgres + n8n, imports the demo workflow
npm run demo:live    # open http://localhost:3001
```

Add your key to `.env` first:

```dotenv
GEMINI_API_KEY=...
GEMINI_MODEL=models/gemini-2.5-flash
```

The live workflow:

- uses the same extraction and reply prompts as the WhatsApp workflow
- stores conversations in n8n static workflow data
- returns matched listings and a handoff summary to the chat UI
- supports a reset button
- does not touch Google, WhatsApp, or Gmail

See [`demo/README.md`](demo/README.md) for details.

---

## Architecture

```mermaid
flowchart LR
    A[WhatsApp lead] --> B[Evolution API]
    B --> C[n8n Webhook]
    C --> D[Load conversation state]
    D --> E[Structured extraction<br/>Gemini + JSON contract]
    E --> F{Enough data?}
    F -- yes --> G[Property matching<br/>deterministic scoring]
    F -- no --> H[Reply composer<br/>one missing question]
    G --> H
    H --> I[WhatsApp reply]
    D --> J[Persist lead<br/>Google Sheets]
    J --> K{Qualified?}
    K -- yes --> L[Notification sub-workflow<br/>Gemini summary]
    L --> M[Agent email]
```

The main workflow is split into two responsibilities:

| Workflow | Responsibility |
| --- | --- |
| [`lead-qualification-assistant.json`](workflows/lead-qualification-assistant.json) | Receive messages, extract state, match listings, reply, persist, trigger handoff |
| [`agent-handoff-notification.json`](workflows/agent-handoff-notification.json) | Turn a qualified lead event into a concise notification for the agent |

A deeper technical walkthrough is in [`docs/architecture.md`](docs/architecture.md).

---

## What the assistant handles

| Capability | Behaviour |
| --- | --- |
| **Lead qualification** | Collects buying/renting intent, property type, location, budget, and bedrooms |
| **Intent extraction** | Converts free text into a strict JSON state instead of relying on the reply prompt to remember everything |
| **Property recommendation** | Filters by transaction type, location, type, and budget, then ranks with a weighted score |
| **FAQ handling** | Answers common questions about process, visits, and availability without an agent |
| **Conversation memory** | Stores history and collected fields per WhatsApp user |
| **Human handoff** | Detects the qualified transition and sends the agent a structured summary |
| **WhatsApp UX** | Mirrors the lead’s language, sends a typing indicator, and asks one question at a time |

### Not in scope (yet)

- Audio transcription and media-only messages
- Group chats and status broadcasts (explicitly ignored)
- Negotiation, payments, or binding commitments
- Calendar booking (the handoff asks the agent to confirm the visit)
- CRM sync and multi-agent routing

These are deliberate prototype boundaries, not hidden claims.

---

## The design decisions that matter

### 1. Separate extraction from conversation

Two LLM calls with different jobs:

- **Extractor:** a strict JSON-only prompt. It does not talk to the lead.
- **Composer:** a conversational prompt that sees the extracted state and only the matched listings.

This makes the system easier to test, reduces prompt bloat, and keeps the conversational model from inventing structured data.

### 2. Zero-trust AI

The model cannot query arbitrary data or trigger arbitrary actions. n8n fetches the lead and listings; the model only receives the specific context for its current task. Property filtering is deterministic code, so recommendations are explainable.

### 3. One question at a time

A lead should never receive a wall of questions. The composer asks for the single most important missing field, which keeps the conversation human and increases completion.

### 4. Handoff is a product surface

The handoff is not just “new lead!” in a chat. The notification workflow receives a structured event and produces a short summary with the lead’s intent, budget, location, property type, and score. The agent can enter the conversation already informed.

### 5. Modular workflows over one mega-agent

Each responsibility is isolated. A new capability — scheduling, mortgage pre-qualification, a CRM sync — can be added as its own workflow without rewriting the core conversation loop.

---

## Repository map

```text
.
├── CASE_STUDY.md                  # Long-form portfolio case study
├── assets/demo-preview.png        # Demo screenshot used in this README
├── demo/                          # Static demo + live n8n chat UI
├── docs/
│   ├── architecture.md            # Data contracts, sequence diagrams, scoring
│   ├── security.md                # Trust boundaries and production hardening
│   └── setup.md                   # End-to-end setup runbook
├── workflows/
│   ├── lead-qualification-assistant.json
│   ├── agent-handoff-notification.json
│   └── demo-local-chat.json       # Real n8n workflow for the local demo
├── data/
│   ├── leads.sample.csv           # Google Sheets "leads" tab schema
│   └── properties.sample.csv      # Google Sheets "properties" tab schema
├── scripts/
│   ├── setup.mjs                  # .env + Docker + next-step checklist
│   ├── configure-workflows.mjs    # Write workflows/local/ from .env
│   ├── evolution-setup.mjs        # Instance, webhook, and QR
│   ├── demo-setup.mjs             # n8n + Gemini-only demo setup
│   ├── demo-server.mjs            # Local live-chat proxy
│   ├── verify.mjs                 # Local safety checks
│   ├── validate-workflows.mjs     # CI check: valid JSON, no secrets, sane graph
│   └── lib/env.mjs
├── .env.example
├── docker-compose.yaml
├── Makefile
└── README.md
```

---

## Quickstart

### Fast path

```bash
npm run setup
# edit .env: add GOOGLE_SHEET_ID and AGENT_EMAIL
npm run configure
npm run evolution:setup
npm run verify
```

`npm run setup` generates `.env` with fresh secrets and starts the Docker stack. `npm run configure` writes import-ready workflow copies to `workflows/local/` — the public exports in `workflows/` stay placeholder-only.

If you already started the stack with the old placeholder passwords, run `npm run reset` once before retrying. It deletes the local Docker volumes (n8n, Evolution, Postgres) so they can initialize with the new secrets.

Then finish the two browser steps:

1. In n8n (`http://localhost:5678`):
   - create the owner account
   - add Google Sheets, Gmail, Gemini, and Header Auth credentials
   - import `workflows/local/agent-handoff-notification.json`
   - copy its workflow ID into `NOTIFIER_WORKFLOW_ID`, rerun `npm run configure`
   - import `workflows/local/lead-qualification-assistant.json`
2. In Evolution (`http://localhost:8080/manager`):
   - scan the QR code with a test WhatsApp number.

The equivalent `make` targets are `make setup`, `make configure`, `make evolution-setup`, and `make verify`.

The full manual runbook is in [`docs/setup.md`](docs/setup.md).

### Test the webhook

After activating the workflows:

```bash
curl -X POST http://localhost:5678/webhook/whatsapp \
  -H 'Content-Type: application/json' \
  -d '{
    "event": "messages.upsert",
    "data": {
      "key": { "remoteJid": "212600000000@s.whatsapp.net" },
      "message": { "conversation": "Salam, je cherche un appartement à Casablanca" }
    }
  }'
```

Use a real test number for `remoteJid` if you want Evolution to deliver the reply.

---

## Data contract

The extractor is required to return only this shape:

```json
{
  "stage": "new | qualifying | qualified",
  "lead_score": "cold | warm | hot",
  "intent": "buy | rent | null",
  "property_type": "apartment | studio | villa | office | null",
  "location": "string | null",
  "budget": "number | null"
}
```

The full schema, including how it is merged into the lead record, is documented in [`docs/architecture.md`](docs/architecture.md).

---

## Results and lessons

This was a prototype, so the useful results are technical rather than invented business metrics:

- Every text-based inbound message gets an immediate, consistent first response.
- Lead data is stored as structured state instead of an agent’s free-text notes.
- Property recommendations are deterministic and explainable.
- The qualified transition produces a usable agent summary automatically.
- The workflow is modular enough to extend without redesigning the core loop.

The biggest lesson: **reliability came from workflow design, not from a bigger prompt.** Splitting extraction, matching, composition, and handoff into separate responsibilities made the system easier to debug and much harder to derail.

What I would measure in a real pilot:

- time to first response
- qualification completion rate
- percentage of conversations handed off with complete data
- agent time saved per qualified lead
- handoff-to-visit conversion rate

More detail, including tradeoffs and what I would change for production, is in [`CASE_STUDY.md`](CASE_STUDY.md).

---

## Production hardening

The prototype is deliberately small. Before using it with real leads:

- replace Google Sheets with Postgres + Redis for state and idempotency
- verify WhatsApp webhook signatures and add replay protection
- add retries, dead-letter handling, and duplicate-message suppression
- move secrets to a secret manager and rotate all credentials
- add PII retention, consent, and deletion policies
- add transcript-based regression tests and model-output validation
- add observability for latency, extraction failures, and handoff quality

See [`docs/security.md`](docs/security.md) for the threat model.

---

## Stack

**Automation:** n8n · **Messaging:** Evolution API (WhatsApp) · **LLM:** Google Gemini via LangChain nodes · **State:** Google Sheets · **Notifications:** Gmail · **Runtime:** Docker Compose

---

## About

Built as a sole-developer prototype to explore a practical question: *how much of the first real-estate conversation can be handled reliably before a human needs to step in?*

If you are reviewing this as a case study, start with [`CASE_STUDY.md`](CASE_STUDY.md).
