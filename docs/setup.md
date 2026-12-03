# Setup runbook

This runbook takes the repository from a clean checkout to a working WhatsApp conversation. It assumes a local machine or a small VM with Docker.

The prototype uses Google Sheets as its lead store. That keeps setup short and makes the data visible while you test. A production deployment should replace it with Postgres — see [`security.md`](security.md).

---

## Prerequisites

- Docker Engine 24+ and Docker Compose v2
- A Google account with access to Google Sheets and Gmail
- A Google AI Studio / Gemini API key
- A WhatsApp number that can be linked to Evolution API
- `curl` and `openssl` (or equivalents)

---

## 1. Configure the environment

```bash
cp .env.example .env
```

Generate values:

```bash
# n8n credential encryption key
openssl rand -hex 32

# Evolution API key
openssl rand -hex 24
```

Put them in `.env`:

```dotenv
N8N_ENCRYPTION_KEY=<32-byte-hex>
POSTGRES_PASSWORD=<random>
EVOLUTION_DB_PASSWORD=<random>
EVOLUTION_API_KEY=<random>
```

Keep `N8N_SECURE_COOKIE=false` for local HTTP. If you put n8n behind HTTPS, set it to `true` and update `N8N_PROTOCOL` / `WEBHOOK_URL`.

> `N8N_ENCRYPTION_KEY` must stay stable. If you lose it, n8n cannot decrypt stored credentials.

---

## 2. Start the stack

```bash
docker compose up -d
docker compose ps
```

Wait for Postgres health checks to pass. If n8n restarts, check:

```bash
docker compose logs -f n8n
```

Open n8n:

```text
http://localhost:5678
```

Create the owner account. n8n's built-in user management replaces the old basic-auth setup.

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

You will paste `<SHEET_ID>` into three nodes in the main workflow.

The column contract is documented in [`../data/README.md`](../data/README.md).

---

## 4. Configure n8n credentials

In n8n, go to **Credentials → New** and create:

| Credential | Used by | Notes |
| --- | --- | --- |
| **Google Sheets OAuth2 API** | `Get Lead`, `Get Listings`, `Save Lead` | Authorize the Google account that owns the sheet |
| **Gmail OAuth2** | `Send Agent Email` | Authorize the sending account |
| **Google Gemini(PaLM) API** | All three Gemini model nodes | Paste the API key |

The OAuth callback URL is shown in the n8n credential dialog. For a local instance it is usually:

```text
http://localhost:5678/rest/oauth2-credential/callback
```

Add it to the Google Cloud OAuth client if you created one manually.

---

## 5. Import the workflows

Import the notification workflow **first**, because the main workflow references it.

1. Open [`../workflows/agent-handoff-notification.json`](../workflows/agent-handoff-notification.json).
2. In n8n: **Workflows → Import from file**.
3. Open the workflow and connect the Gemini credential to `Gemini — Notification`.
4. Save it. Copy the workflow ID from the URL:

   ```text
   http://localhost:5678/workflow/<NOTIFIER_WORKFLOW_ID>
   ```

Then import the main workflow:

1. Open [`../workflows/lead-qualification-assistant.json`](../workflows/lead-qualification-assistant.json).
2. Import it into n8n.
3. Open each node below and replace the placeholders:

| Node | Placeholder | Replace with |
| --- | --- | --- |
| `Get Lead` | `YOUR_GOOGLE_SHEET_ID` | Your sheet ID |
| `Get Listings` | `YOUR_GOOGLE_SHEET_ID` | Your sheet ID |
| `Save Lead` | `YOUR_GOOGLE_SHEET_ID` | Your sheet ID |
| `Notify Agent` | `YOUR_NOTIFIER_WORKFLOW_ID` | The notification workflow ID |
| `Send Agent Email` | `YOUR_AGENT_EMAIL` | The agent's email address |
| `Send WhatsApp Reply` | `YOUR_EVOLUTION_API_KEY` | `EVOLUTION_API_KEY` |
| `Send WhatsApp Reply` | `YOUR_INSTANCE` | Your Evolution instance name |
| `Show Typing` | `YOUR_EVOLUTION_API_KEY` | `EVOLUTION_API_KEY` |
| `Show Typing` | `YOUR_INSTANCE` | Your Evolution instance name |

4. Connect credentials:
   - `Get Lead`, `Get Listings`, `Save Lead` → Google Sheets OAuth2
   - `Send Agent Email` → Gmail OAuth2
   - `Gemini — Extraction`, `Gemini — Reply` → Gemini credential
5. Save both workflows.

The exported workflows are inactive by default. Activate them after the Evolution instance is connected.

---

## 6. Connect WhatsApp with Evolution API

Load the environment variables into your shell first (or replace the variables manually):

```bash
set -a
source .env
set +a
```

Create an instance. `EVOLUTION_API_KEY` is the key from `.env`.

> If your database password contains URL-reserved characters (`@`, `:`, `/`, `?`), URL-encode it in `DATABASE_CONNECTION_URI`, or use a URL-safe password.

```bash
curl -X POST http://localhost:8080/instance/create \
  -H "apikey: $EVOLUTION_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "instanceName": "my-instance",
    "qrcode": true,
    "integration": "WHATSAPP-BAILEYS"
  }'
```

Request the QR code:

```bash
curl http://localhost:8080/instance/connect/my-instance \
  -H "apikey: $EVOLUTION_API_KEY"
```

Scan it with WhatsApp → **Linked devices**. Check the connection:

```bash
curl http://localhost:8080/instance/connectionState/my-instance \
  -H "apikey: $EVOLUTION_API_KEY"
```

### Point the webhook at n8n

The webhook URL must be reachable **from inside the Evolution container**. In this Compose stack, use the service name:

```text
http://n8n:5678/webhook/whatsapp
```

Configure it:

```bash
curl -X POST http://localhost:8080/webhook/set/my-instance \
  -H "apikey: $EVOLUTION_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "webhook": {
      "enabled": true,
      "url": "http://n8n:5678/webhook/whatsapp",
      "byEvents": false,
      "base64": false,
      "events": ["MESSAGES_UPSERT"]
    }
  }'
```

If you run n8n outside Docker, use a public tunnel (ngrok, Cloudflare Tunnel, etc.) and put that URL here instead.

---

## 7. Test it

Activate the main workflow in n8n first. Then send a message from another WhatsApp number to the linked number.

You can also post a synthetic Evolution payload directly:

```bash
curl -X POST http://localhost:5678/webhook/whatsapp \
  -H 'Content-Type: application/json' \
  -d '{
    "event": "messages.upsert",
    "instance": "my-instance",
    "data": {
      "key": { "remoteJid": "212600000000@s.whatsapp.net" },
      "message": { "conversation": "Salam, je cherche un appartement à louer à Casablanca" }
    }
  }'
```

The reply is sent through Evolution API to the number in `remoteJid`, so use a real number you control when testing the full round trip.

Watch executions in n8n:

```text
http://localhost:5678/executions
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| n8n restarts on boot | Postgres not healthy / wrong password | `docker compose logs postgres`; check `.env` |
| Webhook returns 404 | Workflow is inactive, or the path is wrong | Activate the workflow; path must be `whatsapp` |
| Google Sheets node says unauthorized | OAuth not connected or wrong account | Reconnect the credential |
| `Get Lead` returns nothing for a new number | Expected; the node is set to always output data | The state code defaults to a new lead |
| No WhatsApp reply | Evolution API auth / instance name / network | Check `docker compose logs evolution_api` and the `Send WhatsApp Reply` execution |
| Gemini error | Invalid key or model unavailable | Test the credential; swap the model in the Gemini node |
| Duplicate handoff emails | Retried execution | Add idempotency before production; see `security.md` |
| Evolution instance disconnects | WhatsApp session expired | Re-scan the QR code |

---

## Local-only notes

- The Compose file publishes n8n on `5678` and Evolution on `8080`. Do not expose these ports publicly without TLS and authentication.
- The Google Sheets and Gmail OAuth flows require browser access. For a remote VM, use an SSH tunnel or a temporary public URL.
- `N8N_SECURE_COOKIE=false` is only appropriate for local HTTP.
- The sample data is fictional. Do not put real customer conversations in a public repository.

For the production checklist, read [`security.md`](security.md).
