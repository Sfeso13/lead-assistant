# Workflow exports

These are n8n workflow exports sanitized for sharing:

- credentials are removed
- personal emails, sheet IDs, instance names, and API keys are replaced with placeholders
- test/dead nodes were removed
- node names were made readable (the graph and logic are preserved)

| File | Purpose | Nodes |
| --- | --- | --- |
| [`lead-qualification-assistant.json`](lead-qualification-assistant.json) | WhatsApp webhook → extract → match → reply → persist → handoff | 26 |
| [`agent-handoff-notification.json`](agent-handoff-notification.json) | Qualified lead event → agent-facing notification | 3 |
| [`demo-local-chat.json`](demo-local-chat.json) | Local chat demo: webhook → Gemini → static state → chat response | 12 |

## Import order

If you use the automation, run `npm run import:workflows` instead. It imports
both workflows, fills `NOTIFIER_WORKFLOW_ID`, and publishes them.

Manual order:

1. Import `agent-handoff-notification.json`.
2. Connect the Gemini credential and save.
3. Copy the workflow ID from the URL.
4. Import `lead-qualification-assistant.json`.
5. Replace the placeholders listed below, or run `npm run configure` to generate local copies.
6. Connect Google Sheets, Gmail, Gemini, and Header Auth credentials.
7. Activate both workflows.

## Placeholders

| Placeholder | Where | Replace with |
| --- | --- | --- |
| `YOUR_GOOGLE_SHEET_ID` | `Get Lead`, `Get Listings`, `Save Lead` | Spreadsheet ID |
| `YOUR_NOTIFIER_WORKFLOW_ID` | `Notify Agent` | Notification workflow ID |
| `YOUR_AGENT_EMAIL` | `Send Agent Email` | Agent inbox |
| `YOUR_EVOLUTION_API_URL` | `Show Typing`, `Send WhatsApp Reply` | Evolution API URL reachable from n8n |
| `YOUR_EVOLUTION_INSTANCE` | `Show Typing`, `Send WhatsApp Reply` | Evolution instance name |
| `YOUR_GEMINI_MODEL` | All Gemini model nodes | Gemini model available to your key |

The Evolution API key is **not** a placeholder in the workflow. Both HTTP Request nodes use a **Header Auth** credential named `apikey`. Create it in n8n and attach it to those nodes.

The exact setup steps are in [`../docs/setup.md`](../docs/setup.md).

## Demo workflow

`demo-local-chat.json` is separate from the WhatsApp workflow. It needs no
Google or Evolution credentials: the Gemini key is read from `GEMINI_API_KEY`
in `.env`, and lead state is stored in n8n static workflow data.

```bash
npm run demo:setup
npm run demo:live
```

See [`../demo/README.md`](../demo/README.md).

## Validate

```bash
node scripts/validate-workflows.mjs
```

The same check runs in GitHub Actions on every push and pull request.
