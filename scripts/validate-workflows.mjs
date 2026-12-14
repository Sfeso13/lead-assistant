#!/usr/bin/env node
/**
 * Validates the exported n8n workflows before they are published.
 *
 * Goals:
 *   - fail on malformed JSON or a broken graph
 *   - fail if a connection points at a node that does not exist
 *   - fail if obvious secrets or personal data are committed
 *   - remind us which placeholders must be replaced after import
 *
 * No dependencies. Run with: node scripts/validate-workflows.mjs
 */

import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const workflowsDir = join(root, "workflows");

const SECRET_PATTERNS = [
  { name: "OpenAI-style key", re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { name: "Google API key", re: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: "Google OAuth token", re: /\bAQ\.[A-Za-z0-9_-]{20,}\b/ },
  { name: "private key", re: /BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/ },
  { name: "bearer token", re: /\bBearer\s+[A-Za-z0-9._-]{20,}/i },
  { name: "hard-coded API key placeholder", re: /your-secure-api-key-here/i },
  { name: "real Google Sheet ID", re: /\b1[A-Za-z0-9_-]{40,}\b/ },
  { name: "email address", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
];

const PLACEHOLDERS = [
  "YOUR_GOOGLE_SHEET_ID",
  "YOUR_NOTIFIER_WORKFLOW_ID",
  "YOUR_AGENT_EMAIL",
  "YOUR_EVOLUTION_API_URL",
  "YOUR_EVOLUTION_INSTANCE",
  "YOUR_GEMINI_MODEL",
];

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function checkSecrets(label, text) {
  for (const { name, re } of SECRET_PATTERNS) {
    if (re.test(text)) {
      fail(`${label}: possible ${name} found in workflow export`);
    }
  }

  if (text.includes("YOUR_EVOLUTION_API_KEY")) {
    fail(
      `${label}: inline Evolution API key placeholder found; use the Header Auth credential instead`
    );
  }
}

function validateGraph(label, workflow) {
  const nodes = workflow.nodes;
  const names = new Set();

  for (const node of nodes) {
    if (!node.name) fail(`${label}: node without a name`);
    if (names.has(node.name)) fail(`${label}: duplicate node name "${node.name}"`);
    names.add(node.name);

    if (!node.type) fail(`${label}: node "${node.name}" has no type`);
    if (node.type && !/^(n8n-nodes-base|@n8n\/n8n-nodes-langchain)\.[A-Za-z0-9_.-]+$/.test(node.type)) {
      fail(`${label}: node "${node.name}" has an invalid type "${node.type}"`);
    }
    if (!node.position) warn(`${label}: node "${node.name}" has no position`);

    if (Object.prototype.hasOwnProperty.call(node, "credentials")) {
      fail(`${label}: node "${node.name}" still contains a credentials block`);
    }
  }

  for (const [source, outputs] of Object.entries(workflow.connections ?? {})) {
    if (!names.has(source)) {
      fail(`${label}: connection source "${source}" is not a node`);
    }

    for (const [outputType, branches] of Object.entries(outputs)) {
      if (!Array.isArray(branches)) {
        fail(`${label}: connection "${source}.${outputType}" is not an array`);
        continue;
      }

      branches.forEach((branch, index) => {
        if (!Array.isArray(branch)) {
          fail(`${label}: connection "${source}.${outputType}[${index}]" is not an array`);
          return;
        }

        for (const connection of branch) {
          if (!connection?.node) {
            fail(`${label}: connection "${source}.${outputType}[${index}]" has no target`);
          } else if (!names.has(connection.node)) {
            fail(`${label}: connection "${source}" points at missing node "${connection.node}"`);
          }
        }
      });
    }
  }

  if (!workflow.settings?.executionOrder) {
    warn(`${label}: settings.executionOrder is missing`);
  }
}

function validateRequiredPlaceholders(label, text) {
  // The notification workflow is self-contained; the main workflow carries
  // the setup placeholders that must be replaced after import.
  if (!label.includes("lead-qualification")) return;

  const missing = PLACEHOLDERS.filter((placeholder) => !text.includes(placeholder));
  if (missing.length > 0) {
    warn(`${label}: expected setup placeholders not found: ${missing.join(", ")}`);
  }
}

const files = (await readdir(workflowsDir))
  .filter((file) => file.endsWith(".json"))
  .sort();

if (files.length === 0) {
  fail("workflows/: no JSON exports found");
}

for (const file of files) {
  const path = join(workflowsDir, file);
  const label = relative(root, path);
  let text;

  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    fail(`${label}: could not read file (${error.message})`);
    continue;
  }

  let workflow;
  try {
    workflow = JSON.parse(text);
  } catch (error) {
    fail(`${label}: invalid JSON (${error.message})`);
    continue;
  }

  if (!workflow.name) fail(`${label}: missing top-level "name"`);
  if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    fail(`${label}: missing or empty "nodes"`);
  }
  if (!workflow.connections || typeof workflow.connections !== "object") {
    fail(`${label}: missing "connections"`);
  }

  checkSecrets(label, text);
  validateRequiredPlaceholders(label, text);

  if (Array.isArray(workflow.nodes) && workflow.connections) {
    validateGraph(label, workflow);
  }

  console.log(
    `✓ ${label} — ${workflow.nodes?.length ?? 0} nodes, ${
      Object.keys(workflow.connections ?? {}).length
    } connection sources`
  );
}

if (warnings.length > 0) {
  console.log("\nWarnings:");
  for (const warning of warnings) console.log(`  ! ${warning}`);
}

if (errors.length > 0) {
  console.error("\nErrors:");
  for (const error of errors) console.error(`  ✗ ${error}`);
  process.exit(1);
}

console.log(`\nAll ${files.length} workflow export(s) look clean.`);
