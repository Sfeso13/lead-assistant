# Architecture

This document describes the implementation behind the two n8n workflows in [`../workflows`](../workflows): the runtime topology, node graph, data contracts, scoring rules, and failure modes.

---

## Runtime topology

```mermaid
flowchart LR
    subgraph Internet
        W[WhatsApp user]
    end

    subgraph Docker network
        E[Evolution API<br/>WhatsApp gateway]
        N[n8n]
        R[(Redis)]
        P[(Postgres<br/>Evolution)]
    end

    subgraph External services
        G[Google Gemini API]
        S[Google Sheets]
        M[Gmail]
    end

    W <--> E
    E -->|webhook| N
    N -->|sendText / sendPresence| E
    N -->|chat completion| G
    N -->|read / appendOrUpdate| S
    N -->|send email| M
    E <--> R
    E <--> P
```

The prototype uses Google Sheets as the lead store. The Docker Compose stack includes Postgres and Redis for Evolution API; a production n8n deployment would move lead state into Postgres as well.

---

## Main workflow graph

The workflow export is the source of truth. This diagram is a readable view of the same graph.

```mermaid
flowchart TD
    A[WhatsApp Webhook] --> B[Extract Sender]
    B --> C[Get Lead]
    C --> D[Build Conversation State]
    D --> E[Show Typing]
    D --> F[Extract Lead Data]
    F --> G[Parse Extraction]
    G --> H[Merge Lead State]
    H --> I{Has Intent & Budget?}

    I -- yes --> J[Get Listings]
    J --> K[Score & Rank Listings]
    K --> L[Prepare Reply Context]
    I -- no --> M[No-Match Context]
    M --> L

    L --> N[Compose Reply]
    N --> O[Format Reply]
    O --> P[Send WhatsApp Reply]
    P --> Q[Acknowledge Webhook]

    N --> R[Prepare Persistence]
    R --> S[Save Lead]
    R --> T{Qualified?}
    T -- yes --> U[Build Notification Payload]
    U --> V[Notify Agent]
    V --> W[Format Notification Email]
    W --> X[Send Agent Email]
    T -- no --> Y[Stop]

    F -. Gemini model .-> F
    N -. Gemini model .-> N
```

### Node responsibilities

| Node | Type | Responsibility |
| --- | --- | --- |
| `WhatsApp Webhook` | Webhook | Accepts Evolution API message events at `/webhook/whatsapp` |
| `Extract Sender` | Code | Pulls `remoteJid` from the payload; ignores outbound, group, and status messages |
| `Get Lead` | Google Sheets | Finds the lead row by `user_id`; outputs an empty item for new leads |
| `Build Conversation State` | Code | Defaults missing state, extracts text/caption, appends the user message |
| `Show Typing` | HTTP Request | Sends a `composing` presence to Evolution API |
| `Extract Lead Data` | AI Agent | Strict JSON extraction from the latest message + history |
| `Parse Extraction` | Code | Parses the model output and fails on invalid JSON |
| `Merge Lead State` | Code | Merges extraction into the existing state and computes `notify` |
| `Has Intent & Budget?` | If | Decides whether to load listings |
| `Get Listings` | Google Sheets | Reads the `properties` tab |
| `Score & Rank Listings` | Code | Deterministic filtering and weighted ranking |
| `No-Match Context` | Code | Supplies an empty match list to the composer |
| `Prepare Reply Context` | Code | Normalizes the context object |
| `Compose Reply` | AI Agent | Writes the user-facing reply |
| `Format Reply` | Code | Wraps the model output as `{ reply }` |
| `Send WhatsApp Reply` | HTTP Request | Sends the message through Evolution API |
| `Acknowledge Webhook` | Respond to Webhook | Returns a successful response to Evolution API |
| `Prepare Persistence` | Code | Appends the assistant reply and prepares the sheet row |
| `Save Lead` | Google Sheets | Upserts the lead row by `user_id` |
| `Qualified?` | If | Fires the handoff only when `notify` is true |
| `Build Notification Payload` | Code | Creates the structured handoff event |
| `Notify Agent` | Execute Workflow | Calls the notification sub-workflow |
| `Format Notification Email` | Code | Converts the generated notification to HTML |
| `Send Agent Email` | Gmail | Sends the notification to the assigned agent |

The two Evolution HTTP nodes use an n8n **Header Auth** credential named `apikey`. The API key is never stored in the workflow JSON or passed through a prompt.

---

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant U as Lead (WhatsApp)
    participant E as Evolution API
    participant N as n8n
    participant S as Google Sheets
    participant G as Gemini
    participant A as Agent (email)

    U->>E: "Salam, appartement à louer à Casablanca"
    E->>N: POST /webhook/whatsapp
    N->>S: Get lead by user_id
    S-->>N: History + collected fields
    N->>E: sendPresence(composing)
    N->>G: Extract JSON state
    G-->>N: intent=rent, location=Casablanca, ...
    N->>N: Merge state + decide if enough data
    alt Intent + budget present
        N->>S: Read properties
        S-->>N: Listings
        N->>N: Filter + score + rank
    end
    N->>G: Compose reply with matched listings
    G-->>N: Natural-language reply
    N->>E: sendText(reply)
    N->>S: Upsert lead state + history
    alt Stage became qualified
        N->>A: Handoff summary email
    end
    N-->>E: 200 OK
```

---

## Data contracts

### 1. Extraction output

The extractor prompt is constrained to this shape and nothing else:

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

Rules encoded in the prompt:

- `new`: first interaction or missing key information.
- `qualifying`: the lead is giving preferences.
- `qualified`: the lead is ready to visit, book, or clearly wants an available property.
- `cold`: vague, no budget or intent.
- `warm`: some preferences given.
- `hot`: clear intent + budget + location or readiness to proceed.
- Budget shorthand is normalized (`30k` → `30000`, `1.5m` → `1500000`).
- Missing values are `null`; the model must not guess.

The parser rejects invalid JSON rather than silently continuing. A production version would validate against a JSON schema and retry with a repair prompt.

### 2. Lead record (`leads` tab)

| Column | Example | Notes |
| --- | --- | --- |
| `user_id` | `212600000000` | WhatsApp number without suffix; matching key |
| `history` | `[{"role":"user","content":"..."}]` | Serialized conversation history |
| `stage` | `qualifying` | `new`, `qualifying`, `qualified` |
| `lead_score` | `warm` | `cold`, `warm`, `hot` |
| `last_message` | `Salam...` | Latest inbound message |
| `intent` | `rent` | `buy` or `rent` |
| `property_type` | `apartment` | Normalized type |
| `location` | `Casablanca` | City or neighborhood |
| `budget` | `8000` | Number in MAD |
| `updated_at` | ISO timestamp | Last write |

The matching key is `user_id`; the `Save Lead` node uses `appendOrUpdate`.

### 3. Property record (`properties` tab)

| Column | Example | Notes |
| --- | --- | --- |
| `listing_type` | `rent` | Must match lead intent |
| `type` | `apartment` | `apartment`, `studio`, `villa`, `office` |
| `location` | `Casablanca — Maarif` | Free text; case-insensitive matching |
| `price` | `7500` | Monthly rent or sale price in MAD |
| `bedrooms` | `2` | Optional preference |
| `area` | `78` | Square meters |
| `title` | `Sunny 2-bed in Maarif` | Shown to the lead |
| `description` | `...` | Short listing copy |

### 4. Handoff event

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

The notification workflow turns this into a short agent-facing summary. The email step is deliberately separate so the same event can later feed Slack, a CRM, or a dashboard without changing the qualification workflow.

---

## Lead state machine

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Qualifying: first preferences captured
    Qualifying --> Qualifying: more fields / FAQ
    Qualifying --> Qualified: enough data + readiness
    Qualified --> Qualified: follow-up
    Qualified --> [*]: agent takes over
```

`notify` is computed as:

```js
notify =
  previousStage !== currentStage &&
  currentStage === 'qualified';
```

This is a transition trigger, not a “stage equals qualified” check. It prevents the agent from being emailed on every subsequent message.

---

## Listing score

The scoring function in `Score & Rank Listings`:

```js
const MIN_THRESHOLD = 5;

function scoreProperty(property, lead) {
  let score = 0;

  // Transaction type is a hard requirement.
  if (
    lead.intent &&
    property.listing_type?.toLowerCase() === lead.intent.toLowerCase()
  ) {
    score += 3;
  } else {
    return 0;
  }

  // Budget: under budget is ideal; up to 20% over is acceptable.
  if (lead.budget) {
    const price = Number(property.price);
    const budget = Number(lead.budget);

    if (price <= budget) score += 4;
    else if (price <= budget * 1.2) score += 2;
    else return 0;
  }

  // Location is weighted, then preferred explicitly in the shortlist step.
  if (lead.location) {
    if (property.location?.toLowerCase().includes(lead.location.toLowerCase())) {
      score += 3;
    } else {
      score -= 3;
    }
  }

  // Type is important but not absolute.
  if (lead.property_type) {
    if (property.type?.toLowerCase() === lead.property_type.toLowerCase()) {
      score += 2;
    } else {
      score -= 2;
    }
  }

  return score;
}
```

The workflow keeps listings with `score >= 5`, sorts descending, and then applies a shortlist preference:

```js
// Prefer the requested city when at least one scored listing exists there.
const located = user.location
  ? sorted.filter((p) => p.location?.toLowerCase().includes(user.location.toLowerCase()))
  : [];
const locationPool = located.length > 0 ? located : sorted;

// Within that pool, prefer the requested property type when possible.
const typed = user.property_type
  ? locationPool.filter((p) => p.type?.toLowerCase() === user.property_type.toLowerCase())
  : [];
const pool = typed.length > 0 ? typed : locationPool;

const top = pool.slice(0, 5);
```

This keeps the score as the ranking signal while preventing an obviously wrong-city listing from displacing a good local match. If the requested city has no scored listings, the workflow falls back to the broader set rather than returning nothing.

The model is not allowed to add listings that are not in that set.

### Why not let the LLM rank?

Because ranking is a business rule, not a language task. A deterministic score is easier to explain to an agent (“this is 3% over budget and in the right area”), easier to test, and cannot hallucinate a listing. The LLM is used for language, not for data selection.

---

## Handoff notification workflow

```mermaid
flowchart LR
    A[Notification Trigger] --> B[Write Agent Notification]
    B --> C[Notification text]
    C --> D[Format Notification Email]
    D --> E[Send Agent Email]
```

The notification prompt:

- keeps the message under six lines;
- includes location, budget, and property type when available;
- uses a priority marker (`🔥`, `⚡`, `💤`);
- does not invent missing fields;
- focuses on why the agent should care.

The sub-workflow makes the handoff channel replaceable. Today it is Gmail; tomorrow it can be Slack, a CRM task, or a webhook without touching the main conversation loop.

---

## Failure modes and current handling

| Failure | Current behaviour | Production improvement |
| --- | --- | --- |
| Extraction returns invalid JSON | `Parse Extraction` throws | JSON schema validation + repair retry + fallback extraction |
| Lead row does not exist | `Get Lead` outputs an empty item; state defaults | Keep, but move to transactional DB insert |
| Duplicate WhatsApp delivery | No deduplication | Store `message.id` and enforce idempotency |
| Concurrent messages from one lead | Possible lost update in Sheets | Row locks / queue per conversation |
| Listing sheet unavailable | Workflow error | Retry with backoff + stale cache |
| Evolution API down | Send fails | Queue + retry + dead-letter |
| Model returns an invented property | Composer prompt forbids it; matches are bounded | Add output check against the allowed listing IDs |
| Agent notification sent twice | Stage-transition check reduces risk | Persist event ID + dedupe key |
| Prompt injection by lead | Model has no tools or data access | Add input filters and treat all lead text as untrusted |
| Audio/video message with no caption | The branch stops when no text is extracted | Acknowledge separately, or add transcription |
| Bot replies to its own messages | `Extract Sender` drops `fromMe` events | Keep and monitor for webhook loops |

---

## Testing and validation

The repository includes a dependency-free validator used by CI:

```bash
node scripts/validate-workflows.mjs
```

It checks that:

- every workflow file is valid JSON;
- required top-level fields exist;
- every connection points to a real node;
- no obvious secrets, emails, sheet IDs, or credential blocks remain;
- placeholder values are present where the setup guide expects them.

The next layer would be transcript-based regression tests: feed anonymized conversations through the extraction contract and assert the resulting state, then snapshot the composer’s constraints (one question, no invented listings).

---

## Extension points

The current graph is intentionally small. Natural extensions:

- **Scheduling workflow:** after a visit request, offer slots and create a calendar event.
- **FAQ workflow:** route known questions to a curated answer set instead of the composer.
- **CRM sync:** create a contact/deal on handoff.
- **Analytics:** emit events for stage transitions, match counts, and handoff reasons.
- **Human takeover:** a dashboard flag that pauses the assistant for a conversation.
- **Mortgage pre-qualification:** a separate sub-workflow with its own data contract.

Each of these can be added without changing the core extraction → match → reply loop.
