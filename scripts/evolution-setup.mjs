#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  fileExists,
  printHeader,
  resolveEnvPath,
  rootDir,
  readEnv,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const envPath = resolveEnvPath();
const qrPath = resolve(rootDir, ".local", "evolution-qr.png");

function help() {
  console.log(`
Usage: npm run evolution:setup -- [options]

Creates (or reuses) an Evolution API instance, points its webhook at n8n,
and writes the connection QR code to .local/evolution-qr.png.

Options:
  --no-create   Do not create the instance; only set the webhook and connect
  --help        Show this message
`);
}

function isAlreadyExists(status, body) {
  if (![400, 409, 422].includes(status)) return false;
  return JSON.stringify(body).toLowerCase().includes("already");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Evolution API setup");

  if (!(await fileExists(envPath))) {
    console.error(`Missing ${envPath}. Run npm run setup first.`);
    process.exitCode = 1;
    return;
  }

  const env = await readEnv(envPath);
  const apiKey = env.EVOLUTION_API_KEY;
  const instance = (env.EVOLUTION_INSTANCE || "test-instance").trim();
  const serverUrl = (env.EVOLUTION_SERVER_URL || "http://localhost:8080").replace(/\/$/, "");
  const webhookUrl =
    env.N8N_WEBHOOK_URL || "http://n8n:5678/webhook/whatsapp";

  const missing = [];
  if (!apiKey) missing.push("EVOLUTION_API_KEY");
  if (!instance) missing.push("EVOLUTION_INSTANCE");
  if (missing.length > 0) {
    console.error(`\nMissing values in .env: ${missing.join(", ")}`);
    process.exitCode = 1;
    return;
  }

  console.log(`  Server:    ${serverUrl}`);
  console.log(`  Instance:  ${instance}`);
  console.log(`  Webhook:   ${webhookUrl}`);
  console.log(`  API key:   ${apiKey.slice(0, 4)}…${apiKey.slice(-4)}`);

  async function api(path, options = {}) {
    const response = await fetch(`${serverUrl}${path}`, {
      ...options,
      signal: options.signal || AbortSignal.timeout(15000),
      headers: {
        apikey: apiKey,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    const text = await response.text();
    let body;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }

    return { response, body };
  }

  try {
    async function instanceExists() {
      const list = await api("/instance/fetchInstances");
      return (
        Array.isArray(list.body) &&
        list.body.some((entry) => entry.name === instance)
      );
    }

    if (!args.has("--no-create")) {
      console.log("\nCreating instance...");
      try {
        const { response, body } = await api("/instance/create", {
          method: "POST",
          body: JSON.stringify({
            instanceName: instance,
            qrcode: true,
            integration: "WHATSAPP-BAILEYS",
          }),
        });

        if (response.ok) {
          console.log("  ✓ instance created");
        } else if (isAlreadyExists(response.status, body)) {
          console.log("  ✓ instance already exists");
        } else if (await instanceExists()) {
          console.log("  ✓ instance exists (create returned an error)");
        } else {
          console.error(`  ✗ ${response.status} ${response.statusText}`);
          console.error(`  ${JSON.stringify(body)}`);
          process.exitCode = 1;
          return;
        }
      } catch (error) {
        if (await instanceExists()) {
          console.log("  ✓ instance exists (create request timed out)");
        } else {
          throw error;
        }
      }
    }

    console.log("\nConfiguring webhook...");
    const webhook = await api(`/webhook/set/${encodeURIComponent(instance)}`, {
      method: "POST",
      body: JSON.stringify({
        webhook: {
          enabled: true,
          url: webhookUrl,
          byEvents: false,
          base64: false,
          events: ["MESSAGES_UPSERT"],
        },
      }),
    });

    if (webhook.response.ok) {
      console.log("  ✓ webhook configured");
    } else {
      console.error(`  ✗ ${webhook.response.status} ${webhook.response.statusText}`);
      console.error(`  ${JSON.stringify(webhook.body)}`);
      console.error("  Check that the instance exists and the API key is correct.");
      process.exitCode = 1;
      return;
    }

    console.log("\nWaiting for the connection QR...");
    let qr = null;
    let lastConnect = null;

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      try {
        const connect = await api(`/instance/connect/${encodeURIComponent(instance)}`);
        lastConnect = connect;
        const payload = connect.body?.qrcode || connect.body;
        if (payload?.base64 || payload?.code) {
          qr = payload;
          break;
        }
      } catch (error) {
        console.log(`  … QR request failed: ${error.message}`);
      }

      if (attempt < 4) {
        console.log(`  … QR not ready yet (attempt ${attempt}/4)`);
        await sleep(2000);
      }
    }

    let stateValue = "unknown";
    const state = await api(`/instance/connectionState/${encodeURIComponent(instance)}`);
    stateValue = state.body?.instance?.state || state.body?.state || "unknown";

    if (stateValue === "open") {
      console.log("  ✓ WhatsApp is already connected.");
    } else if (qr?.base64) {
      const raw = qr.base64.replace(/^data:image\/\w+;base64,/, "");
      await mkdir(dirname(qrPath), { recursive: true });
      await writeFile(qrPath, Buffer.from(raw, "base64"));
      console.log(`  ✓ QR code written to ${qrPath}`);
      console.log("  Open the image and scan it with WhatsApp → Linked devices.");
      console.log(`  Connection state: ${stateValue}`);
    } else if (qr?.code) {
      console.log(`  Pairing code: ${qr.code}`);
      console.log(`  Connection state: ${stateValue}`);
    } else {
      console.log("  Evolution has not produced a QR yet.");
      if (lastConnect && !lastConnect.response.ok) {
        console.log(
          `  Last response: ${lastConnect.response.status} ${lastConnect.response.statusText}`
        );
      }
      console.log(`  Open ${serverUrl}/manager, sign in with EVOLUTION_API_KEY, and connect "${instance}".`);
      console.log("  Then retry this command with --no-create.");
    }

    if (stateValue !== "open") {
      console.log("\n  After scanning, check the state with:");
      console.log(`    curl ${serverUrl}/instance/connectionState/${instance} -H "apikey: $EVOLUTION_API_KEY"`);
    }

    console.log(`\nEvolution manager: ${serverUrl}/manager`);
    console.log(`n8n webhook:       http://localhost:5678/webhook/whatsapp`);
    console.log("\nNext: import workflows/local/lead-qualification-assistant.json and activate it.");
  } catch (error) {
    console.error(`\nEvolution API request failed: ${error.message}`);
    console.error("Is the stack running? Try: docker compose up -d");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\nEvolution setup failed: ${error.message}`);
  process.exitCode = 1;
});
