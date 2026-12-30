// Pre-build guard: tauri.conf.json points frontendDist at ../src, so Tauri
// embeds the whole src/ tree into the installer. Refuse to build if anything
// secret-like (or not a known frontend asset type) is sitting in src/ —
// .gitignore protects git staging, not Tauri's asset embedding.
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const srcRoot = fileURLToPath(new URL("../src", import.meta.url));
const SECRET =
  /(\.env(\..+)?$|\.(pem|p12|pfx|key)$|credential|secret|password|token)/i;
const ALLOWED_EXT = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".svg",
  ".woff2",
  ".json",
  ".png",
  ".ico",
  ".txt",
  ".md",
]);

const offenders = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full);
      continue;
    }
    const dot = name.lastIndexOf(".");
    const ext = dot > 0 ? name.slice(dot).toLowerCase() : "";
    if (SECRET.test(name) || !ALLOWED_EXT.has(ext)) {
      offenders.push(relative(srcRoot, full));
    }
  }
}

walk(srcRoot);

if (offenders.length > 0) {
  console.error(
    "Refusing to build: these files under src/ would be embedded in the installer:",
  );
  for (const f of offenders) console.error(`  src/${f}`);
  console.error(
    "Move credentials/signing keys out of src/ (frontendDist is ../src) and remove unknown file types.",
  );
  process.exit(1);
}

console.log("src/ check passed: no secret-like or unknown files under src/.");
