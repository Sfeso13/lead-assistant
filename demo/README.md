# Interactive demo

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

## GitHub Pages

The repository root contains an `index.html` that redirects to this folder. To publish the demo:

1. Open **Settings → Pages** on GitHub.
2. Set the source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Visit `https://<username>.github.io/<repo>/`.

The demo is fully static, so no build step is required.
