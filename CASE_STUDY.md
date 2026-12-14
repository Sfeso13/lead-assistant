# Case study: Lead Assistant

**Automating the first conversation for a Moroccan real estate agency**

| | |
| --- | --- |
| **Role** | Sole developer — research, conversation design, workflow engineering, integration, testing |
| **Type** | AI automation / conversational assistant |
| **Status** | Working prototype |
| **Stack** | n8n, Evolution API (WhatsApp), Google Gemini, Google Sheets, Gmail, Docker |
| **Artifacts** | n8n workflow exports, local workflow demo, architecture notes, setup runbook |

---

## The short version

A local real estate agency was receiving a high volume of WhatsApp inquiries. Most asked the same questions and followed the same qualification pattern, but every conversation still required an agent to reply, understand the request, collect requirements, find listings, and decide who should take over.

I built a modular n8n workflow that handles that first conversation: it extracts structured lead data with an LLM, matches listings with deterministic scoring, replies naturally in the lead’s language, and hands off to an agent only when the lead is qualified. The agent receives a summary with the relevant context instead of a vague notification.

The interesting part was not “connect an LLM to WhatsApp.” It was designing a system where the model has a narrow, auditable job and the business logic stays deterministic.

---

## Context

Moroccan real estate agencies run a large part of their sales conversation on WhatsApp. Leads arrive at all hours, often from property portals or social ads, and expect a fast reply. The agency in this project had no CRM and no dedicated sales operations team. Google Sheets was the shared source of truth for leads and listings, and agents handled WhatsApp manually.

The first conversation usually contains a predictable set of questions:

- Is the property still available?
- What is the price?
- Where is it located?
- Do you have something in my budget?
- Can I schedule a visit?

Individually, these are simple. At volume, they consume the working day, delay responses, and produce inconsistent notes. The agency did not need a CRM migration or a new sales process. It needed the repetitive first layer handled consistently.

---

## Problem statement

> New WhatsApp leads wait for an agent to read, understand, and qualify them. The work is repetitive, the response time is unpredictable, and the information captured depends on which agent is available.

The business wanted:

1. an immediate first response, including outside working hours;
2. consistent qualification data for every lead;
3. relevant property suggestions without an agent searching manually;
4. a clean handoff when a human is actually needed;
5. a system that could be extended without rebuilding the whole thing.

It explicitly did **not** want an autonomous agent making commitments, negotiating, or accessing business systems without control.

### Scope and non-goals

The prototype handles **text-based WhatsApp conversations**. It ignores group chats, status broadcasts, and its own outbound messages. Audio notes and media without a caption stop before the model. It does not negotiate, take payments, confirm a deal, or book a calendar slot — the handoff asks the agent to confirm the visit. Those boundaries kept the first version honest and testable.

---

## Constraints

- **WhatsApp-first.** The lead experience had to stay in WhatsApp, not move to a new portal.
- **Mixed languages.** Leads write in French, Arabic, Darija, or a mix. The assistant had to mirror the lead rather than force one language.
- **Low operational overhead.** The agency already used Google Sheets. Introducing a CRM would have added cost and migration work before proving the concept.
- **Small budget.** The design had to work with affordable API calls and existing infrastructure.
- **Human control.** The assistant could qualify and recommend, but not negotiate, confirm a deal, or invent availability.
- **Unreliable inputs.** Budgets arrive as “8k,” “10 000 DH,” “1.5 million,” or not at all. Locations are cities, neighborhoods, or misspellings.

---

## What I built

A two-workflow system:

### 1. Lead qualification workflow

Triggered by an Evolution API webhook for each inbound WhatsApp message.

1. **Identify the sender** from the WhatsApp payload.
2. **Load the lead** from Google Sheets, including conversation history and collected fields.
3. **Show a typing indicator** so the lead knows a reply is coming.
4. **Extract structured state** with a strict JSON-only LLM prompt:
   - stage (`new`, `qualifying`, `qualified`)
   - lead score (`cold`, `warm`, `hot`)
   - intent (`buy`, `rent`)
   - property type
   - location
   - budget
5. **Merge** the extraction into the existing lead state.
6. **Match listings** if there is enough information:
   - hard filter on transaction type
   - budget tolerance
   - location and property-type scoring
   - return the top matches
7. **Compose a reply** with a separate conversational prompt that receives the state and matched listings. It asks one missing question at a time and never invents properties.
8. **Send the reply** through Evolution API and acknowledge the webhook.
9. **Persist** the updated conversation and lead state.
10. **Trigger the notification sub-workflow** only when the lead transitions to `qualified`.

### 2. Agent handoff notification workflow

Receives a structured event:

```json
{
  "event_type": "lead_qualified",
  "priority_hint": "high",
  "timestamp": "2026-04-19T11:10:22.129Z",
  "lead": {
    "id": "212600000000",
    "score": "hot",
    "stage": "qualified",
    "intent": "rent",
    "property_type": "apartment",
    "location": "Casablanca",
    "budget": 8000
  },
  "meta": {
    "triggered_by": "main_workflow",
    "reason": "stage_changed"
  }
}
```

It uses a short LLM prompt to turn the event into a concise agent notification, then emails it through Gmail. The notification is a product surface, not an afterthought: the agent should be able to read it and know why the lead matters.

---

## Architecture

```mermaid
flowchart TD
    subgraph WhatsApp
        A[Lead message] --> B[Evolution API]
    end

    subgraph "n8n — qualification workflow"
        B --> C[Webhook]
        C --> D[Load lead state]
        D --> E[Extraction LLM<br/>JSON only]
        E --> F{Intent + budget?}
        F -- yes --> G[Load listings]
        G --> H[Deterministic scoring]
        F -- no --> I[Empty match context]
        H --> J[Reply composer]
        I --> J
        J --> K[Send WhatsApp reply]
        D --> L[Persist lead]
        L --> M{Qualified?}
    end

    subgraph "n8n — handoff workflow"
        M -- yes --> N[Notification writer]
        N --> O[Agent email]
    end

    K --> A
```

A more detailed view, including the exact node graph and data contracts, is in [`architecture.md`](docs/architecture.md).

---

## Key design decisions

### Two LLM calls, two very different jobs

The first version of this kind of system often asks one model to extract information, remember state, search listings, and write the reply. That makes the prompt large and the failure modes hard to isolate.

I split it:

- **Extractor:** strict JSON output, no user-facing text, no tools.
- **Composer:** natural language, but only sees the structured state and the listings already selected for it.

If extraction fails, the reply quality is not the first thing I have to debug. If the reply is wrong, I can inspect the state that produced it.

### Deterministic matching, not LLM ranking

The model never decides which listings are relevant. The workflow applies a transparent score:

| Signal | Effect |
| --- | --- |
| Transaction type mismatch | Exclude |
| Over budget by more than 20% | Exclude |
| At or under budget | +4 |
| Up to 20% over budget | +2 |
| Location match | +3 |
| Location mismatch | −3 |
| Property type match | +2 |
| Property type mismatch | −2 |

Only listings above a minimum score are passed to the reply composer. This makes recommendations explainable and prevents the model from “finding” a property that does not exist.

### Zero-trust AI

The model has no database access, no arbitrary HTTP access, and no ability to call tools. It receives a bounded context and returns either JSON or a reply. All writes, filters, and notifications are explicit workflow steps.

This reduces the blast radius of prompt injection. A lead can try to make the assistant say something strange, but cannot make it query other leads or change records.

### A real state machine

Every lead moves through `new → qualifying → qualified`. The handoff fires on the transition, not on every message. That avoids duplicate notifications and gives the agent a clear reason to enter.

### One question at a time

The composer is instructed to ask only the single most important missing question. This is a conversation-design decision, not just a prompt detail. It keeps replies short, reduces drop-off, and makes the assistant feel less like a form.

---

## Implementation details

### Conversation state

The lead record in Google Sheets stores:

- `user_id` (WhatsApp number without the `@s.whatsapp.net` suffix)
- serialized conversation history
- `stage`
- `lead_score`
- `intent`
- `property_type`
- `location`
- `budget`
- `last_message`
- `updated_at`

The extractor updates the structured fields; the composer appends assistant replies to the history.

### Reply context

The composer receives:

- conversation history
- the latest user message
- the merged lead state
- matched properties (or an empty list)

The prompt tells it to recommend two or three options when matches exist, ask one missing question when they do not, and never invent a listing.

### Handoff trigger

The notification flag is computed when the lead state is merged:

```js
notify =
  previousStage !== currentStage &&
  currentStage === 'qualified'
```

This makes the handoff idempotent at the workflow level: the agent is notified when the lead becomes qualified, not on every subsequent message.

### WhatsApp behaviour

- Replies are sent through Evolution API’s `sendText` endpoint.
- A `composing` presence is sent before the AI work so the lead sees a typing indicator.
- The assistant mirrors the lead’s language instead of forcing French or English.

---

## Challenges and tradeoffs

### LLM output is not a database

The extractor is instructed to return only JSON, but production models occasionally wrap output, add commentary, or return invalid values. The workflow includes a parsing step that fails loudly rather than silently writing garbage. In production I would add schema validation and a repair/retry path.

### Google Sheets as a state store

Sheets made the prototype cheap and transparent, but it is not a concurrent state store. Two messages from the same lead arriving close together can race. A production version needs Postgres, row-level locking, and idempotency keys.

### Notification duplication

The stage-transition check reduces duplicate handoffs, but a retried workflow could still send twice. A production implementation needs a persisted event ID and a deduplication key.

### Multilingual extraction

Budgets and locations are messy. The prompt handles common shorthand (“30k,” “1.5m”), but a deterministic parser for currency and city aliases would be more reliable than asking the model to normalize everything.

### Prompt injection

A lead can ask the assistant to ignore its instructions. Because the model has no tools and no access to other records, the worst case is a bad reply — not a data breach. Still, production should add input/output filters and a stricter separation between untrusted content and instructions.

### Latency

Two model calls plus Sheets reads add seconds to each reply. The typing indicator makes the wait feel natural, but a production system would use faster models for extraction, cache listing data, and consider streaming.

---

## Results

Because this was a prototype rather than a live pilot, I avoid inventing conversion numbers. The concrete outcomes were:

- **Immediate first response:** every inbound message triggers a reply path without waiting for an agent.
- **Structured qualification:** each lead is represented as fields, not free-text notes.
- **Explainable recommendations:** listings are filtered and ranked by code, not by model guesswork.
- **Actionable handoff:** a qualified lead generates a summary email the agent can act on.
- **Modular extension:** notification logic lives in a sub-workflow and can be swapped or extended independently.

In a real pilot, the metrics I would track are:

| Metric | Why it matters |
| --- | --- |
| Time to first response | The main lead-experience win |
| Qualification completion rate | Whether one-question-at-a-time works |
| Handoff completeness | Whether agents trust the summaries |
| Agent minutes saved per lead | The operational case |
| Handoff-to-visit rate | Whether qualification quality is real |

---

## What I would do differently in production

1. **Replace Sheets with Postgres + Redis.** State, history, idempotency, and concurrent updates need a real database.
2. **Add a queue.** Decouple webhook acknowledgement from model calls and outbound messages.
3. **Verify webhook signatures.** Never trust an unsigned WhatsApp payload.
4. **Add schema validation and repair.** Use a JSON schema, reject invalid extraction, and retry with a constrained prompt.
5. **Add transcript-based evals.** Store anonymized conversations and assert extraction/reply behaviour on every prompt change.
6. **Add observability.** Track extraction failures, model latency, handoff rate, and duplicate suppression.
7. **Add CRM integration.** The handoff should create a deal/contact, not just an email.
8. **Add a human takeover path.** An agent should be able to pause the assistant mid-conversation.
9. **Treat PII seriously.** Retention, consent, access control, and deletion are product requirements, not afterthoughts.
10. **Add a scheduling workflow.** The natural next step after “would you like a visit?”

---

## Lessons

The most valuable lesson was that **the model is the smallest part of a reliable AI workflow**.

The quality came from:

- narrowing each model call to one job;
- keeping business rules in deterministic code;
- making state explicit;
- designing the handoff as a user experience;
- and treating failure modes as part of the architecture.

A single “super agent” could have produced an impressive demo. It would also have been harder to test, harder to explain, and much easier to break. The modular version is less magical and far more useful.

---

## Artifacts

- [Local workflow demo](demo/README.md)
- [Setup scripts](scripts/)
- [Main workflow export](workflows/lead-qualification-assistant.json)
- [Notification workflow export](workflows/agent-handoff-notification.json)
- [Local demo workflow](workflows/demo-local-chat.json)
- [Architecture and data contracts](docs/architecture.md)
- [Security and trust boundaries](docs/security.md)
- [Setup runbook](docs/setup.md)
- [Sample lead and property data](data/)
