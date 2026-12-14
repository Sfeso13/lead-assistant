#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { chmod, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  fileExists,
  printHeader,
  resolveEnvPath,
  rootDir,
  readEnv,
  setEnvValue,
  writeEnv,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const envPath = resolveEnvPath();
const localDir = resolve(rootDir, "workflows", "local");
const notifierName = "Real Estate — Agent Handoff Notification";
const mainName = "Real Estate — Lead Qualification Assistant";

function help() {
  console.log(`
Usage: npm run import:workflows -- [options]

Imports the configured workflows from workflows/local/ into n8n, sets
NOTIFIER_WORKFLOW_ID when needed, and publishes both workflows.

Options:
  --help   Show this message
`);
}

function run(command, commandArgs, options = {}) {
  return spawnSync(command, commandArgs, {
    cwd: rootDir,
    encoding: "utf8",
    ...options,
  });
}

function mustRun(command, commandArgs, options = {}) {
  const result = run(command, commandArgs, { stdio: "inherit", ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${commandArgs.join(" ")} failed`);
  }
  return result;
}

function workflowIdByName(name) {
  const query =
    `select id from workflow_entity where name = '` +
    name.replace(/'/g, "''") +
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

async function importOne(file, name) {
  const existing = workflowIdByName(name);
  if (existing) {
    console.log(`  ✓ ${name} already imported (${existing})`);
    return existing;
  }

  const source = join(localDir, file);
  if (!(await fileExists(source))) {
    throw new Error(`Missing ${source}. Run npm run configure first.`);
  }

  console.log(`  Importing ${file}...`);
  mustRun("docker", [
    "compose",
    "--env-file",
    envPath,
    "cp",
    source,
    `n8n:/tmp/${file}`,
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
    `--input=/tmp/${file}`,
  ]);

  const id = workflowIdByName(name);
  if (!id) throw new Error(`Imported ${file}, but could not find "${name}" in n8n.`);
  return id;
}

function publish(id, label) {
  console.log(`  Publishing ${label}...`);
  mustRun("docker", [
    "compose",
    "--env-file",
    envPath,
    "exec",
    "-T",
    "n8n",
    "n8n",
    "publish:workflow",
    `--id=${id}`,
  ]);
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Import workflows");

  if (!(await fileExists(envPath))) {
    throw new Error("Missing .env. Run npm run setup first.");
  }

  if (!(await fileExists(localDir))) {
    throw new Error("Missing workflows/local/. Run npm run configure first.");
  }

  const env = await readEnv(envPath);

  const notifierId = await importOne("agent-handoff-notification.json", notifierName);

  if (env.NOTIFIER_WORKFLOW_ID !== notifierId) {
    const text = await readFile(envPath, "utf8");
    const updated = setEnvValue(text, "NOTIFIER_WORKFLOW_ID", notifierId);
    await writeEnv(envPath, updated);
    await chmod(envPath, 0o600);
    console.log(`  Updated NOTIFIER_WORKFLOW_ID=${notifierId}`);
    console.log("  Regenerating configured workflows...");
    mustRun(process.execPath, ["scripts/configure-workflows.mjs"]);
  }

  const mainId = await importOne(
    "lead-qualification-assistant.json",
    mainName
  );

  publish(notifierId, "notification workflow");
  publish(mainId, "main workflow");

  printHeader("Remaining manual steps");
  console.log("  1. In n8n, add Google Sheets, Gmail, Gemini, and Header Auth credentials.");
  console.log("  2. Attach them to the imported nodes.");
  console.log("  3. Scan the Evolution QR code from .local/evolution-qr.png.");
  console.log("  4. Ensure both workflows show as active/published.");
  console.log("  5. Send a test WhatsApp message.");
  console.log("");
  console.log("  The workflows are imported and published; credentials are not created automatically.");
}

main().catch((error) => {
  console.error(`\nWorkflow import failed: ${error.message}`);
  process.exitCode = 1;
});
