import { access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const defaultEnvPath = resolve(rootDir, ".env");

/** Resolve the env file, allowing tests or alternate setups via ENV_FILE. */
export function resolveEnvPath() {
  return process.env.ENV_FILE ? resolve(process.env.ENV_FILE) : defaultEnvPath;
}

export async function fileExists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/** Small dotenv parser: comments, blank lines, optional export, simple quotes. */
export function parseEnv(text) {
  const env = {};

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const match = trimmed.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    env[match[1]] = value;
  }

  return env;
}

export async function readEnv(path = resolveEnvPath()) {
  return parseEnv(await readFile(path, "utf8"));
}

export async function writeEnv(path, text) {
  await writeFile(path, text, { mode: 0o600 });
}

/** Replace or append a key in dotenv text without disturbing comments. */
export function setEnvValue(text, key, value) {
  const expression = new RegExp(`^(?:export\\s+)?${key}\\s*=.*$`, "m");
  const line = `${key}=${value}`;

  if (expression.test(text)) {
    return text.replace(expression, line);
  }

  return `${text.replace(/\s*$/, "")}\n${line}\n`;
}

export function mask(value) {
  if (!value) return "(empty)";
  if (value.length <= 8) return "*".repeat(value.length);
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function missingValues(env, keys) {
  return keys.filter((key) => !env[key] || /^change-me/i.test(env[key]));
}

export function printHeader(title) {
  console.log(`\n${title}`);
  console.log("─".repeat(title.length));
}

export function printStep(text) {
  console.log(`  ${text}`);
}
