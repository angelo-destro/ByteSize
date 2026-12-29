#!/usr/bin/env node
/* ByteSize design showcase — tiny zero-dependency static server.
   Serves everything under designs/ so every prototype runs on a local port
   without touching the Tauri build or installing anything. */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const DEFAULT_PORT = 4180;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function safeResolve(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const rel = normalize(decoded).replace(/^([/\\])+/, "");
  const abs = resolve(root, rel);
  if (abs !== root && !abs.startsWith(root + sep)) return null;
  return abs;
}

async function resolveFile(root, urlPath) {
  let abs = safeResolve(root, urlPath);
  if (!abs) return null;
  try {
    const info = await stat(abs);
    if (info.isDirectory()) {
      const index = join(abs, "index.html");
      const idx = await stat(index).catch(() => null);
      return idx && idx.isFile() ? index : null;
    }
    return abs;
  } catch (err) {
    // Clean URL fallback: /view -> /view.html
    if (!extname(abs)) {
      const alt = abs + ".html";
      const info = await stat(alt).catch(() => null);
      if (info && info.isFile()) return alt;
    }
    return null;
  }
}

export function createShowcaseServer({ root = DEFAULT_ROOT } = {}) {
  return createServer(async (req, res) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain" });
        res.end("Method Not Allowed");
        return;
      }
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      // Folder URLs without a trailing slash (/01-evergreen-studio) get redirected
      // so relative links inside the page still resolve to the folder itself.
      if (!pathname.endsWith("/") && !extname(pathname)) {
        const dir = safeResolve(root, pathname);
        const info = dir ? await stat(dir).catch(() => null) : null;
        if (info && info.isDirectory()) {
          const query = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          res.writeHead(301, { Location: pathname + "/" + query });
          res.end();
          return;
        }
      }
      const file = await resolveFile(root, pathname);
      if (!file) {
        const notFound = join(root, "404.html");
        const page = await readFile(notFound).catch(() => null);
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(page || "<!doctype html><meta charset=utf-8><title>Not found</title><body style='font-family:system-ui;padding:48px'><h1>404</h1><p>Nothing here. <a href='/'>Back to all designs</a></p>");
        return;
      }
      const data = await readFile(file);
      const type = MIME[extname(file).toLowerCase()] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": type,
        "Content-Length": data.length,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      if (req.method === "HEAD") res.end();
      else res.end(data);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Server error: " + (err && err.message ? err.message : String(err)));
    }
  });
}

export function listen(server, { port = DEFAULT_PORT, host = "127.0.0.1", tries = 12 } = {}) {
  return new Promise((resolveUrl, reject) => {
    let attempt = 0;
    const tryPort = (p) => {
      const onError = (err) => {
        server.off("listening", onListening);
        if (err.code === "EADDRINUSE" && port !== 0 && attempt < tries) {
          attempt++;
          tryPort(p + 1);
        } else reject(err);
      };
      const onListening = () => {
        server.off("error", onError);
        const addr = server.address();
        const actual = typeof addr === "object" && addr ? addr.port : p;
        resolveUrl({ port: actual, host, url: `http://localhost:${actual}` });
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(p, host);
    };
    tryPort(port);
  });
}

export async function startServer(opts = {}) {
  const server = createShowcaseServer({ root: opts.root });
  const info = await listen(server, opts);
  return { server, ...info, close: () => new Promise((r) => server.close(() => r())) };
}

const isDirectRun = (() => {
  try {
    return process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
  } catch (err) {
    return false;
  }
})();

if (isDirectRun) {
  const wantPort = Number(process.env.PORT || process.env.BYTESIZE_DESIGNS_PORT || DEFAULT_PORT);
  startServer({ port: wantPort })
    .then(({ url, port }) => {
      console.log("");
      console.log("  ByteSize · 10 design concepts");
      console.log("  ──────────────────────────────────────────────");
      console.log(`  Gallery   ${url}/`);
      console.log(`  Review    ${url}/view.html?d=evergreen-studio&samples=1`);
      console.log(`  Port      ${port}`);
      console.log("");
      console.log("  Press Ctrl+C to stop.");
      console.log("");
    })
    .catch((err) => {
      console.error("Could not start showcase server:", err && err.message ? err.message : err);
      process.exit(1);
    });
}
