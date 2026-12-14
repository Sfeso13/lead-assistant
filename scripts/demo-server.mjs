#!/usr/bin/env node
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const demoDir = resolve(rootDir, "demo");
const port = Number(process.env.DEMO_PORT || 3001);
const n8nWebhook =
  process.env.DEMO_N8N_WEBHOOK || "http://localhost:5678/webhook/demo-chat";
const n8nHealth = process.env.DEMO_N8N_HEALTH || "http://localhost:5678/healthz";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function sendJson(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
  });
  response.end(payload);
}

async function readBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) {
      throw new Error("Request body is too large");
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString("utf8");

  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON body");
  }
}

async function callWorkflow(payload) {
  let response;
  try {
    response = await fetch(n8nWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    throw new Error(
      `Could not reach n8n at ${n8nWebhook}. Is the stack running? (${error.message})`
    );
  }

  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { reply: text };
  }

  if (!response.ok) {
    const detail =
      body?.error || body?.message || body?.description || `HTTP ${response.status}`;
    throw new Error(String(detail));
  }

  if (Array.isArray(body)) return body[0] ?? {};
  return body;
}

async function serveStatic(pathname, response) {
  const requested = pathname === "/" ? "/live.html" : pathname;
  const decoded = decodeURIComponent(requested);
  const safePath = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = resolve(join(demoDir, safePath));

  if (!filePath.startsWith(demoDir + "/")) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      await serveStatic(join(pathname, "index.html"), response);
      return;
    }

    const data = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": data.length,
      "Cache-Control": "no-store",
    });
    response.end(data);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (request.method === "GET" && pathname === "/api/health") {
    try {
      const health = await fetch(n8nHealth, { signal: AbortSignal.timeout(3000) });
      sendJson(response, health.ok ? 200 : 503, {
        ok: health.ok,
        n8n: health.status,
      });
    } catch (error) {
      sendJson(response, 503, { ok: false, error: error.message });
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/chat") {
    try {
      const body = await readBody(request);
      const message = String(body.message || "").trim();
      if (!message) {
        sendJson(response, 400, { error: "Message is required" });
        return;
      }
      const result = await callWorkflow({
        user_id: String(body.user_id || "demo-user"),
        message,
      });
      sendJson(response, 200, result);
    } catch (error) {
      sendJson(response, 502, { error: error.message });
    }
    return;
  }

  if (request.method === "POST" && pathname === "/api/reset") {
    try {
      const body = await readBody(request);
      const result = await callWorkflow({
        user_id: String(body.user_id || "demo-user"),
        action: "reset",
      });
      sendJson(response, 200, result);
    } catch (error) {
      sendJson(response, 502, { error: error.message });
    }
    return;
  }

  if (request.method === "GET" || request.method === "HEAD") {
    await serveStatic(pathname, response);
    return;
  }

  sendJson(response, 405, { error: "Method not allowed" });
});

server.listen(port, () => {
  console.log("Lead Assistant — local workflow demo");
  console.log(`  UI:      http://localhost:${port}`);
  console.log(`  n8n:     ${n8nWebhook}`);
  console.log("");
  console.log("Press Ctrl+C to stop.");
});
