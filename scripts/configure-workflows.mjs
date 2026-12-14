#!/usr/bin/env node
import { chmod, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  fileExists,
  printHeader,
  resolveEnvPath,
  rootDir,
  readEnv,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const envPath = resolveEnvPath();
const workflowsDir = resolve(rootDir, "workflows");
const localDir = resolve(workflowsDir, "local");

function help() {
  console.log(`
Usage: npm run configure -- [options]

Reads .env and writes import-ready copies of the workflows to
workflows/local/. The public exports in workflows/ are never modified.

Options:
  --check     Exit with an error if any YOUR_* placeholder remains
  --help      Show this message
`);
}

function extractSheetId(value) {
  const match = String(value).match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : String(value).trim();
}

function extractWorkflowId(value) {
  const match = String(value).match(/\/workflow\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : String(value).trim();
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Configure workflows");

  if (!(await fileExists(envPath))) {
    console.error(`Missing ${envPath}. Run npm run setup first.`);
    process.exitCode = 1;
    return;
  }

  const env = await readEnv(envPath);
  const sheetId = extractSheetId(env.GOOGLE_SHEET_ID || "");
  const agentEmail = (env.AGENT_EMAIL || "").trim();
  const evolutionInstance = (env.EVOLUTION_INSTANCE || "test-instance").trim();
  const evolutionApiUrl = (env.EVOLUTION_API_URL || "http://evolution_api:8080").replace(
    /\/$/,
    ""
  );
  const geminiModel = (env.GEMINI_MODEL || "models/gemini-2.5-flash").trim();
  const notifierWorkflowId = extractWorkflowId(env.NOTIFIER_WORKFLOW_ID || "");

  const errors = [];
  if (!sheetId) errors.push("GOOGLE_SHEET_ID is empty");
  if (!agentEmail) errors.push("AGENT_EMAIL is empty");
  if (agentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(agentEmail)) {
    errors.push(`AGENT_EMAIL does not look like an email: ${agentEmail}`);
  }

  if (errors.length > 0) {
    console.error("\nCannot configure the workflows:");
    for (const error of errors) console.error(`  ✗ ${error}`);
    console.error("\nEdit .env and run npm run configure again.");
    process.exitCode = 1;
    return;
  }

  console.log(`  Sheet ID:       ${sheetId}`);
  console.log(`  Agent email:    ${agentEmail}`);
  console.log(`  Instance:       ${evolutionInstance}`);
  console.log(`  Evolution URL:  ${evolutionApiUrl}`);
  console.log(`  Gemini model:   ${geminiModel}`);
  console.log(
    `  Notifier ID:    ${notifierWorkflowId || "(not set — import the notifier first)"}`
  );

  const replacements = [
    ["YOUR_GOOGLE_SHEET_ID", sheetId],
    ["YOUR_AGENT_EMAIL", agentEmail],
    ["YOUR_EVOLUTION_INSTANCE", evolutionInstance],
    ["YOUR_INSTANCE", evolutionInstance],
    ["YOUR_EVOLUTION_API_URL", evolutionApiUrl],
    ["YOUR_GEMINI_MODEL", geminiModel],
    [
      "YOUR_NOTIFIER_WORKFLOW_ID",
      notifierWorkflowId || "YOUR_NOTIFIER_WORKFLOW_ID",
    ],
  ];

  await mkdir(localDir, { recursive: true });

  const files = (await readdir(workflowsDir))
    .filter((file) => file.endsWith(".json"))
    .sort();

  if (files.length === 0) {
    console.error("\nNo workflow JSON files found in workflows/.");
    process.exitCode = 1;
    return;
  }

  let anyRemaining = false;

  for (const file of files) {
    const sourcePath = join(workflowsDir, file);
    const outputPath = join(localDir, file);
    let text = await readFile(sourcePath, "utf8");

    if (text.includes("YOUR_EVOLUTION_API_KEY")) {
      console.error(
        `\n✗ ${file} still contains YOUR_EVOLUTION_API_KEY. ` +
          "Use the Header Auth credential instead of an inline key."
      );
      process.exitCode = 1;
      return;
    }

    for (const [placeholder, value] of replacements) {
      text = text.split(placeholder).join(value);
    }

    try {
      JSON.parse(text);
    } catch (error) {
      console.error(`\n✗ ${file} is not valid JSON after configuration: ${error.message}`);
      process.exitCode = 1;
      return;
    }

    const remaining = [...new Set(text.match(/YOUR_[A-Z0-9_]+/g) || [])];
    if (remaining.length > 0) {
      anyRemaining = true;
      console.log(`  ! ${file}: ${remaining.join(", ")} still needs a value`);
    } else {
      console.log(`  ✓ ${file}`);
    }

    await writeFile(outputPath, text, { mode: 0o600 });
    await chmod(outputPath, 0o600);
    console.log(`    → ${outputPath}`);
  }

  if (notifierWorkflowId) {
    console.log("\nLocal workflow copies are ready in workflows/local/.");
  } else {
    console.log(
      "\nImport the notifier workflow first, copy its ID into NOTIFIER_WORKFLOW_ID in .env,"
    );
    console.log("then run npm run configure again before importing the main workflow.");
  }

  console.log("\nImport order:");
  console.log("  1. workflows/local/agent-handoff-notification.json");
  console.log("  2. workflows/local/lead-qualification-assistant.json");

  if (args.has("--check") && anyRemaining) {
    console.error("\nConfiguration incomplete: some placeholders remain.");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\nConfiguration failed: ${error.message}`);
  process.exitCode = 1;
});
