#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { chmod, copyFile, readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import {
  fileExists,
  mask,
  parseEnv,
  printHeader,
  resolveEnvPath,
  rootDir,
  setEnvValue,
  writeEnv,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const interactive = !args.has("--yes") && !args.has("--dry-run") && Boolean(process.stdin.isTTY);
const envPath = resolveEnvPath();
const examplePath = resolve(rootDir, ".env.example");

function help() {
  console.log(`
Usage: npm run setup -- [options]

Creates .env with generated secrets, optionally starts Docker, and prints
the remaining manual steps.

Options:
  --yes       Use defaults, do not prompt
  --no-up     Create .env but do not run docker compose up
  --reset     Delete local Docker volumes before starting (destructive)
  --force     Regenerate .env (creates a backup; existing n8n data may become unreadable)
  --dry-run   Show what would be written without touching files or Docker
  --help      Show this message
`);
}

function secret(bytes) {
  return randomBytes(bytes).toString("hex");
}

async function ask(rl, label, defaultValue = "") {
  if (!interactive) return defaultValue;

  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = await rl.question(`${label}${suffix}: `);
  return answer.trim() || defaultValue;
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Lead Assistant — local setup");

  if (!(await fileExists(examplePath))) {
    console.error(`Missing ${examplePath}. Run this from the repository root.`);
    process.exitCode = 1;
    return;
  }

  const exists = await fileExists(envPath);
  let envText;
  let env;

  if (exists && !args.has("--force")) {
    envText = await readFile(envPath, "utf8");
    env = parseEnv(envText);
    const additions = {
      EVOLUTION_SERVER_URL: "http://localhost:8080",
      EVOLUTION_API_URL: "http://evolution_api:8080",
      EVOLUTION_INSTANCE: "test-instance",
      N8N_WEBHOOK_URL: "http://n8n:5678/webhook/whatsapp",
      GOOGLE_SHEET_ID: "",
      AGENT_EMAIL: "",
      GEMINI_MODEL: "models/gemini-2.5-flash",
      GEMINI_API_KEY: "",
      GEMINI_API_URL: "https://generativelanguage.googleapis.com/v1beta",
      NOTIFIER_WORKFLOW_ID: "",
    };
    const secretSizes = {
      N8N_ENCRYPTION_KEY: 32,
      POSTGRES_PASSWORD: 24,
      EVOLUTION_DB_PASSWORD: 24,
      EVOLUTION_API_KEY: 24,
    };
    const added = [];
    const generated = [];

    for (const [key, value] of Object.entries(additions)) {
      if (!(key in env)) {
        envText = setEnvValue(envText, key, value);
        added.push(key);
      }
    }

    for (const [key, size] of Object.entries(secretSizes)) {
      if (!env[key] || /^change-me/i.test(env[key])) {
        envText = setEnvValue(envText, key, secret(size));
        generated.push(key);
      }
    }

    if (added.length > 0 || generated.length > 0) {
      const backup = `${envPath}.backup-${Date.now()}`;
      await copyFile(envPath, backup);
      await chmod(backup, 0o600);
      await writeEnv(envPath, envText);
      await chmod(envPath, 0o600);
      env = parseEnv(envText);
      if (generated.length > 0) {
        console.log(`Generated secrets for: ${generated.join(", ")}`);
        console.log(
          "If this stack was already started with the old placeholder passwords, run " +
            "`docker compose down -v` before starting it again (this deletes local data)."
        );
      }
      if (added.length > 0) {
        console.log(`Added missing keys: ${added.join(", ")}`);
      }
      console.log(`Backup: ${backup}`);
    } else {
      await chmod(envPath, 0o600);
      console.log(`Using existing ${envPath}`);
    }

    console.log("Existing values were not changed. Use --force to regenerate secrets.");
  } else {
    envText = await readFile(examplePath, "utf8");

    if (exists && !args.has("--dry-run")) {
      const backup = `${envPath}.backup-${Date.now()}`;
      await copyFile(envPath, backup);
      await chmod(backup, 0o600);
      console.log(`Backed up existing .env to ${backup}`);
    }

    const values = {
      N8N_ENCRYPTION_KEY: secret(32),
      POSTGRES_PASSWORD: secret(24),
      EVOLUTION_DB_PASSWORD: secret(24),
      EVOLUTION_API_KEY: secret(24),
    };

    const rl = interactive
      ? createInterface({ input: process.stdin, output: process.stdout })
      : null;

    try {
      values.GOOGLE_SHEET_ID = await ask(
        rl,
        "Google Sheet ID (optional, can be added later to .env)"
      );
      values.AGENT_EMAIL = await ask(rl, "Agent email for handoff notifications (optional)");
      values.EVOLUTION_INSTANCE = await ask(
        rl,
        "Evolution instance name",
        "test-instance"
      );
      values.EVOLUTION_API_URL = await ask(
        rl,
        "Evolution API URL from inside n8n",
        "http://evolution_api:8080"
      );
      values.N8N_WEBHOOK_URL = await ask(
        rl,
        "n8n webhook URL reachable from Evolution",
        "http://n8n:5678/webhook/whatsapp"
      );
      values.NOTIFIER_WORKFLOW_ID = await ask(
        rl,
        "Notification workflow ID (optional, add after importing the notifier)"
      );
    } finally {
      rl?.close();
    }

    for (const [key, value] of Object.entries(values)) {
      envText = setEnvValue(envText, key, value);
    }

    env = parseEnv(envText);

    if (args.has("--dry-run")) {
      console.log("\nDry run — would write the following values to .env:");
      for (const [key, value] of Object.entries(values)) {
        const shown = key.includes("KEY") || key.includes("PASSWORD") ? mask(value) : value || "(empty)";
        console.log(`  ${key}=${shown}`);
      }
      console.log("\nNo files were written and Docker was not started.");
      return;
    }

    await writeEnv(envPath, envText);
    await chmod(envPath, 0o600);
    console.log(`\nWrote ${envPath} (mode 0600).`);
  }

  if (args.has("--dry-run")) {
    console.log("\nDry run — skipping Docker.");
    return;
  }

  if (args.has("--no-up")) {
    console.log("\nSkipped docker compose up (--no-up).");
  } else {
    const docker = spawnSync("docker", ["--version"], { stdio: "ignore" });
    const compose = spawnSync("docker", ["compose", "version"], { stdio: "ignore" });

    if (docker.status !== 0 || compose.status !== 0) {
      console.error("\nDocker or Docker Compose is not available. Start the stack manually:");
      console.error("  docker compose up -d");
    } else {
      if (args.has("--reset")) {
        console.log("\nRemoving local volumes (--reset)...");
        const reset = spawnSync(
          "docker",
          ["compose", "--env-file", envPath, "down", "-v"],
          { cwd: rootDir, stdio: "inherit" }
        );
        if (reset.status !== 0) {
          console.error("\nCould not remove local volumes.");
          process.exitCode = 1;
          return;
        }
      }

      console.log("\nStarting the stack...");
      const up = spawnSync(
        "docker",
        ["compose", "--env-file", envPath, "up", "-d"],
        { cwd: rootDir, stdio: "inherit" }
      );

      if (up.status !== 0) {
        console.error("\ndocker compose up failed. Check the output above.");
        process.exitCode = 1;
      } else {
        spawnSync("docker", ["compose", "--env-file", envPath, "ps"], {
          cwd: rootDir,
          stdio: "inherit",
        });
      }
    }
  }

  printHeader("Next steps");
  console.log(`  1. Open http://localhost:5678 and create the owner account.`);
  console.log(`  2. Add n8n credentials: Google Sheets, Gmail, Gemini, and Header Auth.`);
  console.log(`  3. Create the Google Sheet with "leads" and "properties" tabs.`);
  console.log(`  4. Put GOOGLE_SHEET_ID and AGENT_EMAIL in ${envPath}.`);
  console.log(`  5. Run: npm run configure`);
  console.log(`  6. Run: npm run evolution:setup`);
  console.log(`  7. Import workflows/local/agent-handoff-notification.json first.`);
  console.log(`  8. Copy its workflow ID into NOTIFIER_WORKFLOW_ID and run npm run configure again.`);
  console.log(`  9. Import workflows/local/lead-qualification-assistant.json.`);
  console.log(` 10. Run: npm run verify`);

  if (!env.GOOGLE_SHEET_ID) {
    console.log("\n  GOOGLE_SHEET_ID is empty. Add it to .env before running configure.");
  }
  if (!env.AGENT_EMAIL) {
    console.log("  AGENT_EMAIL is empty. Add a test inbox before running configure.");
  }
  if (!env.NOTIFIER_WORKFLOW_ID) {
    console.log("  NOTIFIER_WORKFLOW_ID is empty. Add it after importing the notifier workflow.");
  }

  console.log("\nEvolution API: http://localhost:8080");
  console.log("n8n:           http://localhost:5678");
  console.log("Setup guide:   docs/setup.md\n");
}

main().catch((error) => {
  console.error(`\nSetup failed: ${error.message}`);
  process.exitCode = 1;
});
