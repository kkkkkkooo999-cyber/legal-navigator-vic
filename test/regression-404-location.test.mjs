// Regression: GitHub Pages 404s (missing custom 404, broken internal paths) and low-accuracy location confirmation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { load, click } from "./helpers.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) { return readFileSync(join(root, rel), "utf8"); }

test("404.html exists, points home with a relative-safe base, and auto-redirects", () => {
  const p = join(root, "404.html");
  assert.ok(existsSync(p), "404.html must be at the repo root for GitHub Pages");
  const html = read("404.html");
  assert.match(html, /<base href="\/legal-navigator-vic\/">/);
  assert.match(html, /http-equiv="refresh"/i);
  assert.match(html, /url=\/legal-navigator-vic\//);
  assert.match(html, /id="nf-home"/);
  assert.match(html, />Go to Legal Navigator home</);
  assert.match(html, /location\.replace/);
  assert.match(html, /stylesheet" href="style.css"/);
});

test("no broken internal links in pages, manifest, service worker precache, or app.js fetch paths", () => {
  const files = ["index.html", "about.html", "privacy.html", "sources.html", "404.html", "style.css", "app.js", "sw.js", "manifest.webmanifest", "config.js"];
  const attr = /(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  const cssurl = /url\(\s*['"]?([^'")]+)['"]?\s*\)/gi;
  const jspath = /["']([A-Za-z0-9_./-]+\.(?:html|js|css|json|svg|png|webmanifest|ico))["']/g;
  const found = new Set();
  for (const f of files) {
    const text = read(f);
    const res = f.endsWith(".css") ? [attr, cssurl, jspath] : [attr, jspath];
    for (const re of res) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const u = m[1];
        if (!u || /^(https?:|mailto:|tel:|data:|#|javascript:)/i.test(u)) continue;
        if (/[+'{}]/.test(u)) continue; // JS concatenations, not literal paths
        if (!/[./]/.test(u) || /^(req\.url|self\.|location\.|this\.)/.test(u)) continue;
        if (u.startsWith("/legal-navigator-vic/")) {
          const rel = u.slice("/legal-navigator-vic/".length) || "index.html";
          found.add(rel === "" ? "index.html" : rel);
          continue;
        }
        if (u.startsWith("/")) continue; // other absolute site paths
        found.add(u.split("?")[0]);
      }
    }
  }
  const sw = read("sw.js");
  const list = sw.match(/FILES\s*=\s*\[(.*?)\]/s);
  assert.ok(list, "sw.js has a FILES list");
  for (const f of list[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1))) found.add(f);
  const missing = [];
  for (const u of [...found].sort()) {
    if (!u || u === "./" || u === "index.html" || u === "./") continue;
    const rel = u.replace(/^\.\//, "");
    if (rel === "") continue;
    const path = join(root, rel);
    if (!existsSync(path) || !statSync(path).isFile()) missing.push(u);
  }
  assert.deepEqual(missing, [], "broken internal paths: " + missing.join(", "));
  assert.ok(found.has("404.html") || /404\.html/.test(sw), "404.html is in the precache list");
  assert.match(sw, /legal-nav-v11/);
  assert.match(read("app.js"), /NAV_CONFIG\.statusUrl|"data\/status.json"/);
  assert.ok(existsSync(join(root, "data/status.json")));
});

test("service worker serves or redirects the app home for navigation 404s and offline navigations", () => {
  const sw = read("sw.js");
  assert.match(sw, /req\.mode === "navigate"/);
  assert.match(sw, /res\.status === 404/);
  assert.match(sw, /caches\.match\("index.html"\)|Response\.redirect/);
});

test("low-accuracy location (above 1.5 km) requires confirmation; device location is a secondary control", () => {
  const w = load();
  assert.equal(w.win.__nav.GEO_CONFIRM_ACC_M, 1500);
  const useBtn = w.doc.getElementById("place-use");
  const locBtn = w.doc.getElementById("use-location");
  assert.ok(useBtn.classList.contains("primary"), "postcode/suburb submit is the primary action");
  assert.ok(locBtn.classList.contains("secondary"), "Use my location is secondary");
  assert.ok(w.doc.getElementById("place-manual"), "typed entry is in a prominent block");

  w.geo.impl = (ok) => ok({ coords: { latitude: -37.8136, longitude: 144.9631, accuracy: 2500 } });
  click(w.win, "#urgent-none");
  click(w.win, '[data-cat="housing"]');
  click(w.win, "#use-location");
  assert.equal(w.win.__nav.state.place, null, "does not silently pick a suburb");
  assert.equal(w.doc.getElementById("step-place").hidden, false);
  assert.equal(w.doc.getElementById("results").hidden, true);
  const note = w.doc.getElementById("place-note");
  assert.equal(note.hidden, false);
  assert.match(note.textContent, /approximate location/i);
  assert.match(note.textContent, /±2\.5 km/);
  assert.match(note.textContent, /confirm or type your suburb\/postcode/i);
  const suggestion = w.doc.getElementById("place-input").value;
  assert.match(suggestion, /[A-Za-z].*\d{4}|\d{4}.*[A-Za-z]/);
  // Confirming the prefilled suburb continues, without treating it as an exact GPS fix
  click(w.win, "#place-use");
  assert.ok(w.win.__nav.state.place);
  assert.notEqual(w.win.__nav.state.place.kind, "geo");
  // Location is never sent: the only fetch target is the local status file (or nothing)
  for (const u of w.fetches) assert.match(String(u), /data\/status\.json/, u);
});
