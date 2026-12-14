# Live local workflow demo

This demo runs the actual n8n workflow behind a local chat UI. It needs only a
Gemini API key — no Google Cloud project, OAuth, Google Sheet, Gmail, Evolution
API, or WhatsApp.

## Requirements

- Docker
- A Gemini API key

## Setup

Add the key to `.env`:

```dotenv
GEMINI_API_KEY=your-key
GEMINI_MODEL=models/gemini-2.5-flash
```

Then run:

```bash
make demo
```

Or use the granular commands:

```bash
npm run demo:setup
npm run demo:live
```

Open:

```text
http://localhost:3001
```

`demo:setup` starts only Postgres and n8n, imports
`workflows/demo-local-chat.json`, and publishes it. It does not start Evolution.

If you change the demo workflow later:

```bash
npm run demo:setup -- --force
```

## How it works

- `scripts/demo-server.mjs` serves the chat UI and proxies `/api/chat` to
  `http://localhost:5678/webhook/demo-chat`.
- `workflows/demo-local-chat.json` uses the same extraction and composer prompts
  as the production workflow.
- Lead state is stored in n8n workflow static data.
- The Gemini key is read from `GEMINI_API_KEY` through `$env` in the HTTP nodes.
- The handoff is returned to the UI instead of sending an email.

## Controls

- Suggested replies change with the conversation state.
- Free-text input works: try `Salam`, `What's the process?`, `I want to buy`, or
  `1.5M MAD`.
- **Reset** clears the current browser session's workflow state.

## Notes

This demo uses `$env` for the Gemini key, which is convenient for local use but
not the production credential pattern. The WhatsApp workflow uses the encrypted
n8n Gemini credential.

The public workflow exports live in [`../workflows`](../workflows). The full
WhatsApp setup is documented in [`../docs/setup.md`](../docs/setup.md).
