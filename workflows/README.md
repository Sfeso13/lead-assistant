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

## Import order

1. Import `agent-handoff-notification.json`.
2. Connect the Gemini credential and save.
3. Copy the workflow ID from the URL.
4. Import `lead-qualification-assistant.json`.
5. Replace the placeholders listed below.
6. Connect Google Sheets, Gmail, and Gemini credentials.
7. Activate both workflows.

## Placeholders

| Placeholder | Where | Replace with |
| --- | --- | --- |
| `YOUR_GOOGLE_SHEET_ID` | `Get Lead`, `Get Listings`, `Save Lead` | Spreadsheet ID |
| `YOUR_NOTIFIER_WORKFLOW_ID` | `Notify Agent` | Notification workflow ID |
| `YOUR_AGENT_EMAIL` | `Send Agent Email` | Agent inbox |
| `YOUR_EVOLUTION_API_KEY` | `Show Typing`, `Send WhatsApp Reply` | Evolution API key |
| `YOUR_INSTANCE` | `Show Typing`, `Send WhatsApp Reply` | Evolution instance name |

The exact setup steps are in [`../docs/setup.md`](../docs/setup.md).

## Validate

```bash
node scripts/validate-workflows.mjs
```

The same check runs in GitHub Actions on every push and pull request.
