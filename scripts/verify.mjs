#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import {
  fileExists,
  missingValues,
  printHeader,
  readEnv,
  resolveEnvPath,
  rootDir,
} from "./lib/env.mjs";

const args = new Set(process.argv.slice(2));
const envPath = resolveEnvPath();
const localDir = join(rootDir, "workflows", "local");
const errors = [];
const warnings = [];

function help() {
  console.log(`
Usage: npm run verify

Runs local safety and setup checks:
  - validates the public workflow exports
  - ensures .env is not tracked by Git
  - ensures workflows/local/ is ignored
  - checks required .env values
  - checks Docker Compose can resolve the stack

It does not connect to Google, WhatsApp, or n8n.
`);
}

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

async function main() {
  if (args.has("--help")) {
    help();
    return;
  }

  printHeader("Verify local setup");

  if (!(await fileExists(envPath))) {
    fail(`Missing ${envPath}. Run npm run setup first.`);
  } else {
    const env = await readEnv(envPath);
    const required = [
      "N8N_ENCRYPTION_KEY",
      "POSTGRES_PASSWORD",
      "EVOLUTION_DB_PASSWORD",
      "EVOLUTION_API_KEY",
      "GOOGLE_SHEET_ID",
      "AGENT_EMAIL",
      "EVOLUTION_INSTANCE",
      "EVOLUTION_API_URL",
      "GEMINI_MODEL",
      "NOTIFIER_WORKFLOW_ID",
    ];

    for (const key of missingValues(env, required)) {
      warn(`${key} is empty or still a placeholder in .env`);
    }

    const mode = (await stat(envPath)).mode & 0o777;
    if (mode & 0o077) {
      warn(`.env permissions are ${mode.toString(8)}; run: chmod 600 .env`);
    }

    const relativeEnv = relative(rootDir, envPath);
    const tracked = spawnSync(
      "git",
      ["ls-files", "--error-unmatch", relativeEnv],
      { cwd: rootDir }
    );
    if (tracked.status === 0) {
      fail(`.env is tracked by Git (${relativeEnv}). Remove it from the index immediately.`);
    }
  }

  const ignored = spawnSync("git", ["check-ignore", "-q", "workflows/local/"], {
    cwd: rootDir,
  });
  if (ignored.status !== 0) {
    fail("workflows/local/ is not ignored by Git. Check .gitignore.");
  }

  const validate = spawnSync(process.execPath, ["scripts/validate-workflows.mjs"], {
    cwd: rootDir,
    stdio: "inherit",
  });
  if (validate.status !== 0) {
    fail("Public workflow validation failed.");
  }

  if (await fileExists(localDir)) {
    const files = (await readdir(localDir)).filter((file) => file.endsWith(".json"));
    if (files.length === 0) {
      warn("workflows/local/ exists but contains no configured workflows. Run npm run configure.");
    } else {
      console.log(`  ✓ workflows/local/ contains ${files.length} configured workflow(s)`);
      for (const file of files) {
        const text = await readFile(join(localDir, file), "utf8");
        const remaining = [...new Set(text.match(/YOUR_[A-Z0-9_]+/g) || [])];
        if (remaining.length > 0) {
          warn(`${file} still contains: ${remaining.join(", ")}`);
        }
      }
    }
  } else {
    warn("workflows/local/ does not exist. Run npm run configure.");
  }

  const docker = spawnSync("docker", ["--version"], { stdio: "ignore" });
  if (docker.status !== 0) {
    warn("Docker is not available; skipping Compose checks.");
  } else if (await fileExists(envPath)) {
    const compose = spawnSync(
      "docker",
      ["compose", "--env-file", envPath, "config", "--quiet"],
      { cwd: rootDir, stdio: "inherit" }
    );
    if (compose.status !== 0) {
      fail("docker compose config failed. Check .env and docker-compose.yaml.");
    } else {
      console.log("  ✓ docker compose config is valid");
    }
  }

  if (warnings.length > 0) {
    console.log("\nWarnings:");
    for (const warning of warnings) console.log(`  ! ${warning}`);
  }

  if (errors.length > 0) {
    console.error("\nErrors:");
    for (const error of errors) console.error(`  ✗ ${error}`);
    process.exitCode = 1;
    return;
  }

  printHeader("Manual verification checklist");
  console.log("  [ ] n8n owner account created");
  console.log("  [ ] Google Sheets OAuth2 credential connected");
  console.log("  [ ] Gmail OAuth2 credential connected");
  console.log("  [ ] Gemini credential connected");
  console.log("  [ ] Header Auth credential connected to the Evolution HTTP nodes");
  console.log("  [ ] Notification workflow imported first");
  console.log("  [ ] Main workflow imported and activated");
  console.log("  [ ] WhatsApp instance shows state: open");
  console.log("  [ ] Test message received a reply");
  console.log("  [ ] Lead row written to the Google Sheet");
  console.log("  [ ] Handoff email sent once on the qualified transition");
  console.log("\nAll automated checks passed.");
}

main().catch((error) => {
  console.error(`\nVerification failed: ${error.message}`);
  process.exitCode = 1;
});
