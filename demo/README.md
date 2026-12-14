# Interactive demos

There are two versions:

1. **Static demo** — no setup, no credentials, pure browser simulation.
2. **Live n8n demo** — runs the actual n8n demo workflow with local chat.

---

# Static demo

A dependency-free simulation of the conversation loop and the lead-state panel.

```bash
python3 -m http.server 3000 -d demo
# http://localhost:3000
```

You can also open `index.html` directly in a browser.

For a filled-in static preview (useful for screenshots), add `?preview=1`:

```text
http://localhost:3000/?preview=1
```

## What it shows

- **One question at a time.** The assistant collects intent, location, property type, budget, and bedrooms without dumping a form on the lead.
- **Structured state.** The right-hand panel mirrors the fields the n8n workflow writes to Google Sheets.
- **Deterministic matching.** Listings are scored by transaction type, budget, location, and property type. The requested city is preferred when a scored match exists there.
- **Stage transitions.** `New → Qualifying → Qualified → Handoff`.
- **A real handoff surface.** When the lead asks for a visit, the demo generates the notification summary an agent would receive.

## What it is not

This is a static simulation, not a live WhatsApp client. It does not call n8n, Gemini, Google Sheets, or Evolution API. The real flow is documented in [`../docs/architecture.md`](../docs/architecture.md) and exported in [`../workflows`](../workflows).

The demo intentionally uses a small, fictional listing set so it works offline and on GitHub Pages.

## Controls

- **Auto demo** runs a complete rental conversation, including the handoff.
- **Reset** starts over.
- Suggested reply chips change with the conversation state.
- Free-text input also works; try `Salam`, `What's the process?`, `I want to buy`, or `1.5M MAD`.

---

# Live n8n workflow demo

This version sends messages through a real n8n workflow and renders the returned
state, matches, and handoff summary.

## Requirements

- Docker
- A Gemini API key

No Google Cloud project, OAuth, Google Sheet, Gmail, Evolution API, or WhatsApp
is required.

## Setup

Add the key to `.env`:

```dotenv
GEMINI_API_KEY=your-key
GEMINI_MODEL=models/gemini-2.5-flash
```

Then run:

```bash
npm run demo:setup
npm run demo:live
```

`demo:setup` starts only Postgres and n8n, imports
`workflows/demo-local-chat.json`, and publishes it. It does not start Evolution.

Open:

```text
http://localhost:3001
```

## How it works

- `scripts/demo-server.mjs` serves the chat UI and proxies `/api/chat` to
  `http://localhost:5678/webhook/demo-chat`.
- `workflows/demo-local-chat.json` uses the same extraction/composer prompts as
  the production workflow.
- Lead state is stored in n8n workflow static data.
- The Gemini key is read from `GEMINI_API_KEY` through `$env` in the HTTP nodes.
- The handoff is returned to the UI instead of sending an email.

## Reset

The Reset button posts to `/api/reset`, which asks the workflow to clear the
current browser session's lead state.

## Notes

This demo uses `$env` for the Gemini key, which is convenient for local use but
not the production credential pattern. The WhatsApp workflow uses the encrypted
n8n Gemini credential.

## GitHub Pages

The repository root contains an `index.html` that redirects to this folder. To publish the demo:

1. Open **Settings → Pages** on GitHub.
2. Set the source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Visit `https://<username>.github.io/<repo>/`.

The demo is fully static, so no build step is required.
