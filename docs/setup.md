# Setup runbook

This runbook takes the repository from a clean checkout to a working WhatsApp conversation. It assumes a local machine or a small VM with Docker.

The prototype uses Google Sheets as its lead store. That keeps setup short and makes the data visible while you test. A production deployment should replace it with Postgres — see [`security.md`](security.md).

---

## Fast path

```bash
make
```

`make` runs the full production-like path end to end:

```bash
npm run setup
npm run configure
npm run import:workflows
npm run evolution:setup
npm run verify
```

The equivalent granular targets are `make setup`, `make configure`, `make import-workflows`, `make evolution-setup`, and `make verify`.

If you previously started the stack with the placeholder passwords, run the reset once:

```bash
npm run reset   # destructive: deletes local n8n/Evolution/Postgres volumes
```

Then finish the browser/human steps:

1. Create the n8n owner account.
2. Add Google Sheets, Gmail, Gemini, and Header Auth credentials.
3. Attach those credentials to the imported nodes.
4. Scan the Evolution QR code from `.local/evolution-qr.png` or `http://localhost:8080/manager`.
5. Send a test WhatsApp message.

The workflows are imported and published by `make`; the notifier ID is filled into `.env` automatically.

### What the scripts do

| Command | What it does |
| --- | --- |
| `npm run setup` | Creates `.env` with generated secrets, starts Docker, prints next steps |
| `npm run configure` | Writes import-ready workflows to `workflows/local/` from `.env` |
| `npm run import:workflows` | Imports and publishes the configured workflows, sets the notifier ID |
| `npm run evolution:setup` | Creates the Evolution instance, sets the webhook, writes `.local/evolution-qr.png` |
| `npm run verify` | Validates exports, checks `.env` is untracked, checks Docker config |

Make wrappers: `make setup`, `make configure`, `make import-workflows`, `make evolution-setup`, `make verify`, and `make` for the whole sequence.

`workflows/local/` and `.local/` are ignored by Git. The public exports in `workflows/` are never modified.

## No-Google local demo

If you only want to see the n8n conversation logic, skip the Google and WhatsApp setup:

```bash
# add GEMINI_API_KEY to .env
make demo
# open http://localhost:3001
```

Or use the granular commands:

```bash
npm run demo:setup
npm run demo:live
```

This starts only Postgres and n8n, imports `workflows/demo-local-chat.json`, and serves a local chat UI. Lead state is stored in n8n static workflow data. No Google Cloud project, OAuth, Google Sheet, Gmail, Evolution API, or WhatsApp is required.

The demo reads `GEMINI_API_KEY` and `GEMINI_MODEL` from `.env`. It is separate from the production-like workflow described below.

### What remains manual

These require a browser or a human:

- Google OAuth consent for Sheets and Gmail
- creating the Google Sheet with `leads` and `properties` tabs
- creating the Google Cloud OAuth client and granting consent
- choosing a Gemini model your key can access
- creating the n8n owner account
- attaching credentials to nodes
- scanning the WhatsApp QR code

---

## Prerequisites

- Docker Engine 24+ and Docker Compose v2
- A test Google account with access to Google Sheets and Gmail
- A fresh Google AI Studio / Gemini API key
- A test WhatsApp number that can be linked to Evolution API
- Node.js 18+ (for the setup scripts)

Do not use the agency’s production WhatsApp number or real lead sheet for this test.

---

## 1. Environment

The fast path creates `.env` for you:

```bash
npm run setup
```

It generates:

- `N8N_ENCRYPTION_KEY`
- Postgres passwords
- `EVOLUTION_API_KEY`

It also prompts for:

- Google Sheet ID (optional)
- agent email (optional)
- Evolution instance name
- internal Evolution API URL
- n8n webhook URL

### Manual alternative

```bash
cp .env.example .env
```

Generate values:

```bash
openssl rand -hex 32   # N8N_ENCRYPTION_KEY
openssl rand -hex 24   # database passwords / Evolution API key
```

Put them in `.env`.

Keep `N8N_SECURE_COOKIE=false` for local HTTP. If you put n8n behind HTTPS, update `N8N_PROTOCOL` and `WEBHOOK_URL`, then set the cookie flag accordingly.

> `N8N_ENCRYPTION_KEY` must stay stable. If you lose it, n8n cannot decrypt stored credentials.

---

## 2. Start the stack

```bash
docker compose up -d
docker compose ps
```

Wait for Postgres health checks to pass. If n8n restarts:

```bash
docker compose logs -f n8n
```

Open n8n:

```text
http://localhost:5678
```

Create the owner account. n8n’s built-in user management replaces the old basic-auth setup.

Evolution API is available at:

```text
http://localhost:8080
```

Its API key is the `EVOLUTION_API_KEY` value from `.env`.

---

## 3. Create the Google Sheet

1. Create a blank Google Sheet.
2. Rename the first tab to `leads`, then import [`../data/leads.sample.csv`](../data/leads.sample.csv).
3. Add a second tab named `properties`, then import [`../data/properties.sample.csv`](../data/properties.sample.csv).
4. Copy the sheet ID from the URL:

   ```text
   https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit
   ```

Put it in `.env`:

```dotenv
GOOGLE_SHEET_ID=<SHEET_ID>
AGENT_EMAIL=your-test-inbox@example.com
GEMINI_MODEL=models/gemini-2.5-flash
```

`GEMINI_MODEL` must be a model your Gemini API key can access. If the default is unavailable, choose another model and rerun `npm run configure`.

The column contract is documented in [`../data/README.md`](../data/README.md).

---

## 4. Configure n8n credentials

In n8n, go to **Credentials → New** and create:

| Credential | Used by | Notes |
| --- | --- | --- |
| **Google Sheets OAuth2 API** | `Get Lead`, `Get Listings`, `Save Lead` | Authorize the account that owns the sheet |
| **Gmail OAuth2** | `Send Agent Email` | Authorize the sending account |
| **Google Gemini(PaLM) API** | All three Gemini model nodes | Paste the API key |
| **Header Auth** | `Show Typing`, `Send WhatsApp Reply` | Name: `apikey`; Value: `EVOLUTION_API_KEY` |

The Evolution API key is no longer inline in the workflow. The two HTTP Request nodes use the Header Auth credential, so the key never enters the workflow JSON.

The OAuth callback URL is shown in the n8n credential dialog. For a local instance it is usually:

```text
http://localhost:5678/rest/oauth2-credential/callback
```

Add it to the Google Cloud OAuth client if you created one manually.

---

## 5. Configure and import the workflows

Run:

```bash
npm run configure
```

This writes import-ready copies to `workflows/local/`.

### Import the notifier first

1. In n8n: **Workflows → Import from file**
2. Import `workflows/local/agent-handoff-notification.json`
3. Open it and connect the Gemini credential to `Gemini — Notification`
4. Save it
5. Copy the workflow ID from the URL:

   ```text
   http://localhost:5678/workflow/<NOTIFIER_WORKFLOW_ID>
   ```

6. Add it to `.env`:

   ```dotenv
   NOTIFIER_WORKFLOW_ID=<NOTIFIER_WORKFLOW_ID>
   ```

7. Run `npm run configure` again so the main workflow references it.

### Import the main workflow

1. Import `workflows/local/lead-qualification-assistant.json`
2. Connect credentials:
   - `Get Lead`, `Get Listings`, `Save Lead` → Google Sheets
   - `Send Agent Email` → Gmail
   - `Gemini — Extraction`, `Gemini — Reply` → Gemini
   - `Show Typing`, `Send WhatsApp Reply` → Header Auth
3. Check the Gemini model in each Gemini node. `npm run configure` writes `GEMINI_MODEL` from `.env`. If your key does not have access to it, change the value in `.env`, rerun `npm run configure`, and re-import the workflow.
4. Save both workflows.

### Manual placeholder reference

If you import the public exports instead of `workflows/local/`, replace:

| Node | Placeholder | Replace with |
| --- | --- | --- |
| `Get Lead` | `YOUR_GOOGLE_SHEET_ID` | your sheet ID |
| `Get Listings` | `YOUR_GOOGLE_SHEET_ID` | your sheet ID |
| `Save Lead` | `YOUR_GOOGLE_SHEET_ID` | your sheet ID |
| `Notify Agent` | `YOUR_NOTIFIER_WORKFLOW_ID` | notifier workflow ID |
| `Send Agent Email` | `YOUR_AGENT_EMAIL` | test inbox |
| `Show Typing` | `YOUR_EVOLUTION_API_URL` | `http://evolution_api:8080` |
| `Send WhatsApp Reply` | `YOUR_EVOLUTION_API_URL` | `http://evolution_api:8080` |
| `Show Typing` | `YOUR_EVOLUTION_INSTANCE` | instance name |
| `Send WhatsApp Reply` | `YOUR_EVOLUTION_INSTANCE` | instance name |
| All Gemini nodes | `YOUR_GEMINI_MODEL` | `GEMINI_MODEL` from `.env` |

Then attach the Header Auth credential to both Evolution HTTP nodes.

---

## 6. Connect WhatsApp with Evolution API

### Fast path

```bash
npm run evolution:setup
```

This creates or reuses the instance, sets the webhook, and writes the QR code to:

```text
.local/evolution-qr.png
```

Open the image and scan it with WhatsApp → **Linked devices**.

Check the state:

```bash
curl http://localhost:8080/instance/connectionState/$EVOLUTION_INSTANCE \
  -H "apikey: $EVOLUTION_API_KEY"
```

### Manual alternative

Load the env vars:

```bash
set -a
source .env
set +a
```

Create the instance:

```bash
curl -X POST http://localhost:8080/instance/create \
  -H "apikey: $EVOLUTION_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "instanceName": "'"$EVOLUTION_INSTANCE"'",
    "qrcode": true,
    "integration": "WHATSAPP-BAILEYS"
  }'
```

Request the QR code:

```bash
curl http://localhost:8080/instance/connect/$EVOLUTION_INSTANCE \
  -H "apikey: $EVOLUTION_API_KEY"
```

Point the webhook at n8n:

```bash
curl -X POST http://localhost:8080/webhook/set/$EVOLUTION_INSTANCE \
  -H "apikey: $EVOLUTION_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "webhook": {
      "enabled": true,
      "url": "'"$N8N_WEBHOOK_URL"'",
      "byEvents": false,
      "base64": false,
      "events": ["MESSAGES_UPSERT"]
    }
  }'
```

The webhook URL must be reachable **from inside the Evolution container**. In this Compose stack, use:

```text
http://n8n:5678/webhook/whatsapp
```

Do not use `localhost:5678` here.

If you run n8n outside Docker, use a public tunnel (ngrok, Cloudflare Tunnel, etc.) and put that URL in `N8N_WEBHOOK_URL`.

---

## 7. Test it

Activate both workflows in n8n, then send a message from another WhatsApp number to the linked test number:

```text
Salam, je cherche un appartement à louer à Casablanca
```

Continue with:

```text
8000 MAD
2 chambres
Oui, je veux visiter
```

Watch executions:

```text
http://localhost:5678/executions
```

You can also post a synthetic Evolution payload:

```bash
curl -X POST http://localhost:5678/webhook/whatsapp \
  -H 'Content-Type: application/json' \
  -d '{
    "event": "messages.upsert",
    "instance": "'"$EVOLUTION_INSTANCE"'",
    "data": {
      "key": { "remoteJid": "2126XXXXXXXXX@s.whatsapp.net" },
      "message": { "conversation": "Salam, je cherche un appartement à louer à Casablanca" }
    }
  }'
```

Use a real number you control for `remoteJid` if you want Evolution to deliver the reply.

### Success checklist

- [ ] n8n execution completes without a red node
- [ ] a row appears in the `leads` sheet
- [ ] `intent`, `location`, `budget`, and `stage` are populated
- [ ] the reply arrives on WhatsApp
- [ ] matched properties are sensible
- [ ] the handoff email arrives only on the qualified transition
- [ ] a second qualified message does not send a duplicate email

---

## 8. Verify the local setup

```bash
npm run verify
```

This checks:

- public workflow JSON is valid and contains no secrets
- `.env` is not tracked by Git
- `workflows/local/` is ignored
- required `.env` values are present
- Docker Compose can resolve the stack

It does not connect to Google, WhatsApp, or n8n.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| n8n restarts on boot | Postgres not healthy / wrong password | `docker compose logs postgres`; check `.env` |
| Postgres auth fails after changing `.env` | The data volume was initialized with the old password | Restore the old password or run `npm run reset` (deletes local data) |
| n8n reports mismatching encryption keys | The n8n volume has a config from the old `.env` | Run `npm run reset` once, then restart |
| Webhook returns 404 | Workflow is inactive, or path is wrong | Activate the workflow; path must be `whatsapp` |
| Google Sheets node says unauthorized | OAuth not connected or wrong account | Reconnect the credential |
| `Get Lead` returns nothing for a new number | Expected; the node is set to always output data | The state code defaults to a new lead |
| No WhatsApp reply | Evolution API auth / instance name / network | Check `docker compose logs evolution_api` and the send node |
| Evolution 401 | API key mismatch | Use `EVOLUTION_API_KEY` in the Header Auth credential |
| Gemini error | Invalid key or model unavailable | Test the credential; choose an available model |
| Missing Header Auth credential | The imported HTTP node has no credential attached | Attach the `apikey` Header Auth credential |
| Duplicate handoff emails | Retried execution | Add idempotency before production; see `security.md` |
| Evolution instance disconnects | WhatsApp session expired | Re-scan the QR code |
| Evolution stays in `connecting` with no QR | Baileys/WhatsApp connection issue, rate limit, or blocked session | Open `http://localhost:8080/manager`, delete and recreate the instance, or retry `npm run evolution:setup -- --no-create` |
| `npm run configure` says a placeholder remains | Notifier ID is missing | Import the notifier first, set `NOTIFIER_WORKFLOW_ID`, rerun |

---

## Local-only notes

- The Compose file publishes n8n on `5678` and Evolution on `8080`. Do not expose these ports publicly without TLS and authentication.
- The Google Sheets and Gmail OAuth flows require browser access. For a remote VM, use an SSH tunnel or a temporary public URL.
- `N8N_SECURE_COOKIE=false` is only appropriate for local HTTP.
- The sample data is fictional. Do not put real customer conversations in a public repository.
- `.env`, `workflows/local/`, and `.local/` are ignored. Never commit them.

For the production checklist, read [`security.md`](security.md).
