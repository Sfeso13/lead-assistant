#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { chmod, readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import {
  fileExists,
  printHeader,
  resolveEnvPath,
  rootDir,
  setEnvValue,
  writeEnv,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const envPath = resolveEnvPath();
const examplePath = resolve(rootDir, ".env.example");
const demoWorkflowPath = resolve(rootDir, "workflows", "demo-local-chat.json");
const demoWorkflowName = "Lead Assistant — Local Workflow Demo";
const interactive = !args.has("--yes") && Boolean(process.stdin.isTTY);

function help() {
  console.log(`
Usage: npm run demo:setup -- [options]

Sets up the local n8n workflow demo. It only needs n8n, Postgres, and a
Gemini API key. No Google OAuth, WhatsApp, Evolution API, or Gmail.

Options:
  --yes       Use defaults and do not prompt
  --no-start  Do not start Docker; assume n8n is already running
  --force     Delete and re-import an existing demo workflow
  --help      Show this message
`);
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd: rootDir,
    encoding: "utf8",
    ...options,
  });
  return result;
}

function mustRun(command, commandArgs, options = {}) {
  const result = run(command, commandArgs, { stdio: "inherit", ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${commandArgs.join(" ")} failed`);
  }
  return result;
}

function secret(bytes) {
  return randomBytes(bytes).toString("hex");
}

function isPlaceholder(value) {
  return !value || /^change-me/i.test(value);
}

async function ensureEnv() {
  let text;
  if (await fileExists(envPath)) {
    text = await readFile(envPath, "utf8");
  } else if (await fileExists(examplePath)) {
    text = await readFile(examplePath, "utf8");
    console.log(`Created ${envPath} from .env.example`);
  } else {
    throw new Error("Missing .env.example");
  }

  const generated = [];
  const secretSizes = {
    N8N_ENCRYPTION_KEY: 32,
    POSTGRES_PASSWORD: 24,
    EVOLUTION_DB_PASSWORD: 24,
    EVOLUTION_API_KEY: 24,
  };

  // Read values from the text before changing anything.
  const current = Object.fromEntries(
    text
      .split(/\r?\n/)
      .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
      .map((line) => {
        const [key, ...rest] = line.split("=");
        return [key.trim(), rest.join("=").trim()];
      })
  );

  for (const [key, size] of Object.entries(secretSizes)) {
    if (isPlaceholder(current[key])) {
      text = setEnvValue(text, key, secret(size));
      generated.push(key);
    }
  }

  if (!current.GEMINI_MODEL) {
    text = setEnvValue(text, "GEMINI_MODEL", "models/gemini-2.5-flash");
  }
  if (!current.GEMINI_API_URL) {
    text = setEnvValue(
      text,
      "GEMINI_API_URL",
      "https://generativelanguage.googleapis.com/v1beta"
    );
  }

  if (!("GEMINI_API_KEY" in current)) {
    text = setEnvValue(text, "GEMINI_API_KEY", "");
  }

  let geminiKey = current.GEMINI_API_KEY || "";
  if (isPlaceholder(geminiKey)) {
    if (!interactive) {
      throw new Error(
        "GEMINI_API_KEY is empty. Add it to .env or run npm run demo:setup interactively."
      );
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = await rl.question("Gemini API key for the local demo: ");
      geminiKey = answer.trim();
    } finally {
      rl.close();
    }
    if (!geminiKey) throw new Error("A Gemini API key is required for the local demo.");
    text = setEnvValue(text, "GEMINI_API_KEY", geminiKey);
  }

  await writeEnv(envPath, text);
  await chmod(envPath, 0o600);

  if (generated.length > 0) {
    console.log(`Generated secrets: ${generated.join(", ")}`);
  }
  console.log(`Using ${envPath}`);
}

async function waitForN8n() {
  const url = "http://localhost:5678/healthz";
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        console.log("  ✓ n8n is healthy");
        return;
      }
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("n8n did not become healthy at http://localhost:5678/healthz");
}

async function getWorkflowId() {
  const query =
    `select id from workflow_entity where name = '` +
    demoWorkflowName.replace(/'/g, "''") +
    `' order by "createdAt" desc limit 1;`;
  const result = run("docker", [
    "compose",
    "--env-file",
    envPath,
    "exec",
    "-T",
    "postgres",
    "psql",
    "-U",
    "n8n",
    "-d",
    "n8n",
    "-tAc",
    query,
  ]);
  if (result.status !== 0) return "";
  return result.stdout.trim();
}

async function deleteWorkflow(workflowId) {
  const statements = [
    `delete from workflow_published_version where "workflowId" = '${workflowId}';`,
    `delete from workflow_entity where id = '${workflowId}';`,
    `delete from workflow_history where "workflowId" = '${workflowId}';`,
  ];
  mustRun("docker", [
    "compose",
    "--env-file",
    envPath,
    "exec",
    "-T",
    "postgres",
    "psql",
    "-U",
    "n8n",
    "-d",
    "n8n",
    "-c",
    statements.join(" "),
  ]);
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Lead Assistant — local workflow demo setup");

  if (args.has("--force") && !(await fileExists(demoWorkflowPath))) {
    throw new Error(`Missing ${demoWorkflowPath}`);
  }

  await ensureEnv();

  if (args.has("--no-start")) {
    console.log("Skipping Docker start (--no-start).");
  } else {
    console.log("\nStarting n8n and Postgres...");
    mustRun("docker", [
      "compose",
      "--env-file",
      envPath,
      "up",
      "-d",
      "postgres",
      "n8n",
    ]);
  }

  console.log("\nWaiting for n8n...");
  await waitForN8n();

  const existingId = await getWorkflowId();

  if (existingId && args.has("--force")) {
    console.log(`\nDeleting existing demo workflow (${existingId})...`);
    await deleteWorkflow(existingId);
  }

  if (existingId && !args.has("--force")) {
    console.log(`\nDemo workflow already imported (${existingId}).`);
    console.log("Use --force to delete and re-import it after changing the workflow.");
  } else {
    console.log("\nImporting the demo workflow...");
    mustRun("docker", [
      "compose",
      "--env-file",
      envPath,
      "cp",
      demoWorkflowPath,
      "n8n:/tmp/lead-assistant-demo-local-chat.json",
    ]);
    mustRun("docker", [
      "compose",
      "--env-file",
      envPath,
      "exec",
      "-T",
      "n8n",
      "n8n",
      "import:workflow",
      "--input=/tmp/lead-assistant-demo-local-chat.json",
    ]);
  }

  const workflowId = await getWorkflowId();
  if (!workflowId) {
    throw new Error("Could not find the imported demo workflow in the n8n database.");
  }

  console.log("\nPublishing the demo workflow...");
  const publish = mustRun("docker", [
    "compose",
    "--env-file",
    envPath,
    "exec",
    "-T",
    "n8n",
    "n8n",
    "publish:workflow",
    `--id=${workflowId}`,
  ]);
  if (publish.stdout && publish.stdout.trim()) console.log(publish.stdout.trim());

  printHeader("Demo is ready");
  console.log("  Start the local chat UI:");
  console.log("    npm run demo:live");
  console.log("");
  console.log("  Then open:");
  console.log("    http://localhost:3001/live.html");
  console.log("");
  console.log("  No Google, WhatsApp, Evolution, or Gmail required.");
  console.log("  The Gemini key is read from GEMINI_API_KEY in .env.");
}

main().catch((error) => {
  console.error(`\nDemo setup failed: ${error.message}`);
  process.exitCode = 1;
});
