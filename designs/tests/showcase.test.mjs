/* ByteSize design showcase — automated checks.
   Run with: npm.cmd test  (or: node --test designs/tests/showcase.test.mjs) */

import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { DESIGNS } from "../shared/registry.js";
import { startServer } from "../server.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DESIGN_ROOT = resolve(HERE, "..");
const REPO_ROOT = resolve(DESIGN_ROOT, "..");

const read = (rel) => readFile(join(DESIGN_ROOT, rel), "utf8");
const exists = (rel) =>
  stat(join(DESIGN_ROOT, rel))
    .then(() => true)
    .catch(() => false);

const actionAttrs = (src) => new Set([...src.matchAll(/data-action="([a-zA-Z]+)"/g)].map((m) => m[1]));
const bindAttrs = (src) => new Set([...src.matchAll(/data-bind="([a-zA-Z]+)"/g)].map((m) => m[1]));

/* Every concept must expose these controls (or helper calls that render them). */
const REQUIRED_ACTIONS = ["add", "help", "samples", "resize", "compare", "lock", "zip", "downloadSelected"];
const REQUIRED_BINDS = ["width", "height", "naming", "suffix", "quality", "noUpscale", "targetOn", "targetKb"];

describe("concept registry", () => {
  test("lists exactly 10 unique, sequential concepts", () => {
    assert.equal(DESIGNS.length, 10);
    assert.deepEqual(
      DESIGNS.map((d) => d.no),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    );
    assert.equal(new Set(DESIGNS.map((d) => d.id)).size, 10, "ids are unique");
    assert.equal(new Set(DESIGNS.map((d) => d.slug)).size, 10, "slugs are unique");
    assert.equal(new Set(DESIGNS.map((d) => d.name)).size, 10, "names are unique");
  });

  test("each entry carries complete review metadata", () => {
    for (const d of DESIGNS) {
      assert.match(d.id, /^[a-z0-9-]+$/, `${d.id}: id format`);
      assert.match(d.slug, /^\d\d-[a-z0-9-]+$/, `${d.id}: slug format`);
      assert.ok(d.slug.startsWith(String(d.no).padStart(2, "0") + "-"), `${d.id}: slug starts with padded number`);
      assert.ok(["dark", "light"].includes(d.theme), `${d.id}: theme`);
      assert.ok(d.name.length > 2 && d.nickname.length > 2 && d.blurb.length > 40, `${d.id}: copy`);
      assert.ok(d.fonts.length >= 1 && d.fonts.length <= 2, `${d.id}: fonts`);
      assert.ok(d.tags.length >= 2, `${d.id}: tags`);
      assert.ok(d.highlights.length >= 2, `${d.id}: highlights`);
      assert.equal(d.palette.length, 4, `${d.id}: palette swatches`);
      for (const hex of [...d.palette, d.accent]) {
        assert.match(hex, /^#[0-9a-f]{6}$/i, `${d.id}: ${hex} is a hex colour`);
      }
      assert.ok(d.palette.includes(d.accent), `${d.id}: accent is one of the palette swatches`);
    }
  });

  test("each concept has a captured screenshot in designs/shared/shots", async () => {
    for (const d of DESIGNS) {
      const rel = `shared/shots/${d.id}.jpg`;
      assert.ok(await exists(rel), `${rel} exists`);
      const buf = await readFile(join(DESIGN_ROOT, rel));
      assert.ok(buf.length > 20_000, `${rel} is a real capture (${buf.length} bytes)`);
      assert.equal(buf[0], 0xff, `${rel}: JPEG SOI byte 0`);
      assert.equal(buf[1], 0xd8, `${rel}: JPEG SOI byte 1`);
    }
  });
});

describe("design folders and source files", () => {
  for (const d of DESIGNS) {
    test(`${d.slug} has index.html, design.js and style.css wired to the shared runtime`, async () => {
      for (const file of ["index.html", "design.js", "style.css"]) {
        assert.ok(await exists(`${d.slug}/${file}`), `${d.slug}/${file} exists`);
        assert.ok((await read(`${d.slug}/${file}`)).trim().length > 100, `${d.slug}/${file} is not empty`);
      }

      const html = await read(`${d.slug}/index.html`);
      assert.match(html, /<title>[^<]*ByteSize[^<]*<\/title>/, "title mentions ByteSize");
      assert.match(html, /\/shared\/fonts\.css/, "loads shared fonts");
      assert.match(html, /\/shared\/base\.css/, "loads shared base styles");
      assert.match(html, /\.\/style\.css/, "loads its own stylesheet");
      assert.match(html, /<script type="module" src="\.\/design\.js"><\/script>/, "boots design.js as a module");
      assert.match(html, /\/shared\/logo\.svg/, "uses the ByteSize logo as favicon");

      const js = await read(`${d.slug}/design.js`);
      assert.match(js, /import\s*\{\s*mount\s*\}\s*from\s*["']\.\.\/shared\/ui\.js["']/, "imports mount from the shared runtime");
      assert.match(js, /export\s+const\s+config\s*=/, "exports config");
      assert.match(js, new RegExp(`id:\\s*["']${d.id}["']`), "config.id matches the registry");
      assert.match(js, /template\s*\(/, "defines a template");
      assert.match(js, /mount\s*\(/, "mounts into #app");

      const actions = actionAttrs(js);
      for (const act of REQUIRED_ACTIONS) assert.ok(actions.has(act), `exposes data-action="${act}"`);
      assert.ok(
        actions.has("clear") || actions.has("clearDone"),
        "exposes a clear or clearDone action"
      );

      const binds = bindAttrs(js);
      for (const b of REQUIRED_BINDS) assert.ok(binds.has(b), `exposes data-bind="${b}"`);

      // layout controls can come from helpers (modeSeg / formatChips / presetChips / selects)
      assert.match(js, /mode|MODES|data-mode/, "wires resize modes");
      assert.match(js, /format|FORMATS|data-format/, "wires output formats");
      assert.match(js, /preset|PRESETS|data-preset/, "wires presets");
      assert.match(js, /data-zoom="fit"/, "exposes fit zoom");
      assert.match(js, /data-zoom="100"/, "exposes 1:1 zoom");
    });
  }

  test("gallery, review shell and 404 page are present and wired together", async () => {
    const index = await read("index.html");
    assert.match(index, /id="grid"/, "gallery has a card grid mount point");
    assert.match(index, /gallery\.js/, "gallery loads its script");
    assert.match(index, /gallery\.css/, "gallery loads its stylesheet");
    assert.match(index, /\/view\.html\?d=evergreen-studio&amp;samples=1/, "hero links into Review mode");

    const galleryJs = await read("gallery.js");
    assert.match(galleryJs, /from\s*["']\.\/shared\/registry\.js["']/, "gallery reads the shared registry");
    assert.match(galleryJs, /shared\/shots\//, "gallery shows captured screenshots");
    assert.match(galleryJs, /\/view\.html\?d=/, "cards link to the review shell");

    const view = await read("view.html");
    for (const id of ["rv-prev", "rv-next", "rv-samples", "rv-standalone", "rv-expand", "rv-frame", "rv-exit", "rv-loading"]) {
      assert.match(view, new RegExp(`id="${id}"`), `review shell has #${id}`);
    }
    assert.match(view, /view\.css/, "review shell loads its stylesheet");
    assert.match(view, /view\.js/, "review shell loads its script");

    const viewJs = await read("view.js");
    assert.match(viewJs, /bs:ready/, "review shell hides its veil when a design is ready");
    assert.match(viewJs, /bs:nav/, "review shell reacts to keyboard navigation messages");
    assert.match(viewJs, /samples=1/, "review shell passes the samples flag to designs");

    const notFound = await read("404.html");
    assert.match(notFound, /cropped out/, "404 page uses the showcase voice");
    assert.match(notFound, /href="\/"/, "404 page links back to the gallery");
  });

  test("README documents the showcase", async () => {
    const readme = await readFile(join(REPO_ROOT, "README.md"), "utf8");
    assert.match(readme, /^## Design concepts$/m, "README has a Design concepts section");
    assert.match(readme, /npm run designs/, "README explains how to start the showcase server");
    assert.match(readme, /localhost:4180/, "README names the local address");
  });

  test("package.json exposes the showcase scripts", async () => {
    const pkg = JSON.parse(await readFile(join(REPO_ROOT, "package.json"), "utf8"));
    assert.equal(pkg.scripts.designs, "node designs/server.mjs");
    assert.equal(pkg.scripts.test, "node --test designs/tests/showcase.test.mjs");
    assert.ok(pkg.scripts.dev && pkg.scripts.build && pkg.scripts.tauri, "existing Tauri scripts are untouched");
  });

  test("every JavaScript module parses cleanly", async () => {
    const files = ["server.mjs", "gallery.js", "view.js", "shared/registry.js", "shared/ui.js", "shared/core.js", "shared/icons.js", "shared/samples.js"];
    for (const d of DESIGNS) files.push(`${d.slug}/design.js`);
    for (const rel of files) {
      const r = spawnSync(process.execPath, ["--check", join(DESIGN_ROOT, rel)], { encoding: "utf8" });
      assert.equal(r.status, 0, `${rel}: ${r.stderr || r.stdout}`);
    }
  });

  test("shared fonts are bundled locally (no network font dependency)", async () => {
    const fontsCss = await read("shared/fonts.css");
    assert.doesNotMatch(fontsCss, /https?:\/\//, "fonts.css has no remote URLs");
    const faces = [...fontsCss.matchAll(/url\(["']?\.\/fonts\/([^"')]+)["']?\)/g)].map((m) => m[1]);
    assert.ok(faces.length >= 6, `fonts.css references bundled files (${faces.length})`);
    for (const file of new Set(faces)) {
      assert.ok(await exists(`shared/fonts/${file}`), `shared/fonts/${file} exists`);
      const info = await stat(join(DESIGN_ROOT, "shared/fonts", file));
      assert.ok(info.size > 4000, `shared/fonts/${file} is a real woff2 (${info.size} bytes)`);
    }
    const allFiles = await readdir(join(DESIGN_ROOT, "shared/fonts"));
    assert.ok(allFiles.every((f) => f.endsWith(".woff2")), "only woff2 font files are bundled");
  });

  test("gallery, review shell and concepts do not load external network resources", async () => {
    const htmlFiles = ["index.html", "view.html", "404.html", ...DESIGNS.map((d) => `${d.slug}/index.html`)];
    for (const rel of htmlFiles) {
      const html = await read(rel);
      const remote = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]).filter((u) => !/github\.com\/angelo-destro\/ByteSize/.test(u));
      assert.deepEqual(remote, [], `${rel} has no remote assets`);
    }
    const cssFiles = ["gallery.css", "view.css", "shared/base.css", "shared/fonts.css", ...DESIGNS.map((d) => `${d.slug}/style.css`)];
    for (const rel of cssFiles) {
      assert.doesNotMatch(await read(rel), /url\(\s*["']?https?:/i, `${rel} has no remote url()`);
    }
  });
});

describe("showcase server", () => {
  let srv;
  let base;

  before(async () => {
    srv = await startServer({ port: 0 });
    base = srv.url;
  });

  after(async () => {
    if (srv) await srv.close();
  });

  const get = (path, init) => fetch(base + path, { redirect: "manual", ...init });

  test("serves the gallery at / with HTML", async () => {
    const res = await get("/");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /^text\/html/);
    const body = await res.text();
    assert.match(body, /Ten ways to resize/);
    assert.match(body, /gallery\.js/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });

  test("serves the review shell with and without the clean-URL fallback", async () => {
    for (const path of ["/view.html?d=compare-first&samples=1", "/view"]) {
      const res = await get(path);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get("content-type"), /^text\/html/, path);
      const body = await res.text();
      assert.match(body, /id="rv-frame"/, path);
    }
  });

  test("serves every concept folder, stylesheet, script and screenshot", async () => {
    for (const d of DESIGNS) {
      const page = await get(`/${d.slug}/`);
      assert.equal(page.status, 200, `/${d.slug}/`);
      assert.match(page.headers.get("content-type"), /^text\/html/);
      assert.match(await page.text(), new RegExp(`<title>[^<]*ByteSize`));

      const css = await get(`/${d.slug}/style.css`);
      assert.equal(css.status, 200, `${d.slug}/style.css`);
      assert.match(css.headers.get("content-type"), /^text\/css/);

      const js = await get(`/${d.slug}/design.js`);
      assert.equal(js.status, 200, `${d.slug}/design.js`);
      assert.match(js.headers.get("content-type"), /^text\/javascript/);

      const shot = await get(`/shared/shots/${d.id}.jpg`);
      assert.equal(shot.status, 200, `shot ${d.id}`);
      assert.equal(shot.headers.get("content-type"), "image/jpeg");
      await shot.arrayBuffer();
    }
  });

  test("serves shared assets with correct MIME types", async () => {
    const cases = [
      ["/gallery.css", /^text\/css/],
      ["/gallery.js", /^text\/javascript/],
      ["/view.css", /^text\/css/],
      ["/view.js", /^text\/javascript/],
      ["/shared/base.css", /^text\/css/],
      ["/shared/fonts.css", /^text\/css/],
      ["/shared/registry.js", /^text\/javascript/],
      ["/shared/ui.js", /^text\/javascript/],
      ["/shared/core.js", /^text\/javascript/],
      ["/shared/icons.js", /^text\/javascript/],
      ["/shared/samples.js", /^text\/javascript/],
      ["/shared/logo.svg", /^image\/svg\+xml/],
    ];
    for (const [path, mime] of cases) {
      const res = await get(path);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get("content-type"), mime, path);
      await res.arrayBuffer();
    }
    const fontsCss = await read("shared/fonts.css");
    const firstFont = fontsCss.match(/url\(["']?\.\/fonts\/([^"')]+)["']?\)/)?.[1];
    assert.ok(firstFont, "a font file is referenced");
    const font = await get(`/shared/fonts/${firstFont}`);
    assert.equal(font.status, 200, `fonts/${firstFont}`);
    assert.equal(font.headers.get("content-type"), "font/woff2");
    await font.arrayBuffer();
  });

  test("redirects folder URLs without a trailing slash and keeps the query string", async () => {
    const plain = await get("/01-evergreen-studio");
    assert.equal(plain.status, 301);
    assert.equal(plain.headers.get("location"), "/01-evergreen-studio/");

    const withQuery = await get("/01-evergreen-studio?samples=1");
    assert.equal(withQuery.status, 301);
    assert.equal(withQuery.headers.get("location"), "/01-evergreen-studio/?samples=1");

    const followed = await get(withQuery.headers.get("location"));
    assert.equal(followed.status, 200);
    await followed.arrayBuffer();
  });

  test("returns the custom 404 page for unknown paths", async () => {
    for (const path of ["/nope", "/11-does-not-exist/", "/shared/missing.js"]) {
      const res = await get(path);
      assert.equal(res.status, 404, path);
      assert.match(res.headers.get("content-type"), /^text\/html/);
      const body = await res.text();
      assert.match(body, /cropped out/, path);
      assert.match(body, /href="\/"/, path);
    }
  });

  test("never serves files outside designs/", async () => {
    for (const path of ["/%2e%2e%2fpackage.json", "/..%2fpackage.json", "/shared/%2e%2e/%2e%2e/package.json"]) {
      const res = await get(path);
      assert.equal(res.status, 404, path);
      const body = await res.text();
      assert.doesNotMatch(body, /"name":\s*"bytesize"/, `${path} did not leak the repo package.json`);
    }
  });

  test("rejects unsupported methods and answers HEAD without a body", async () => {
    const post = await get("/", { method: "POST" });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get("allow"), "GET, HEAD");
    await post.arrayBuffer();

    const head = await get("/", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.match(head.headers.get("content-type"), /^text\/html/);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
  });
});
