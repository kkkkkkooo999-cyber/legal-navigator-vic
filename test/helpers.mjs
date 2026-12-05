import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, "..");
function loadJsdom() {
  const dirs = [process.env.JSDOM_DIR, process.cwd(), "/workspace/sites/_qa-jsdom"].filter(Boolean);
  let last;
  for (const dir of dirs) {
    try {
      const require = createRequire(join(dir, "package.json"));
      return require("jsdom");
    } catch (e) { last = e; }
  }
  throw last || new Error("jsdom not found (set JSDOM_DIR or npm install jsdom)");
}
const __jsdom = loadJsdom();
export const JSDOM = __jsdom.JSDOM;
export const VirtualConsole = __jsdom.VirtualConsole;

export function pageHtml() {
  let html = readFileSync(join(root, "index.html"), "utf8");
  for (const f of ["data/services.js", "data/vic-postcodes.js", "data/vic-landmarks.js", "data/vic-name-aliases.js", "data/i18n.js", "app.js"]) {
    const js = readFileSync(join(root, f), "utf8");
    html = html.replace(`<script src="${f}"></script>`, () => `<script>\n${js}\n</script>`);
  }
  return html;
}

/** opts: status (object served for data/status.json), now {dow,min}, today "YYYY-MM-DD", speech (bool), lang (navigator language) */
export function load(opts = {}) {
  const fetches = [];
  const stores = { local: 0, session: 0, cookie: 0 };
  const errors = [];
  const spoken = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(String(e)));
  vc.on("error", (e) => errors.push("console.error " + e));
  const geo = { impl: null };
  const dom = new JSDOM(pageHtml(), {
    url: "https://example.invalid/legal-navigator-vic/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.fetch = function (...args) {
        fetches.push(String(args[0]));
        if (String(args[0]).includes("data/status.json") && opts.status) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(opts.status) });
        }
        return Promise.reject(new Error("blocked in test"));
      };
      window.navigator.sendBeacon = function () { fetches.push("beacon"); return false; };
      if (opts.lang) Object.defineProperty(window.navigator, "languages", { configurable: true, value: [opts.lang] });
      if (opts.now) window.__NAV_NOW = opts.now;
      window.__NAV_TODAY = opts.today || "2026-12-03";
      Object.defineProperty(window.navigator, "geolocation", {
        configurable: true,
        value: { getCurrentPosition(ok, err) { if (geo.impl) return geo.impl(ok, err); err && err({ code: 1 }); } }
      });
      if (opts.speech) {
        window.speechSynthesis = { speak: (u) => spoken.push({ text: u.text, lang: u.lang }), cancel() {} };
        window.SpeechSynthesisUtterance = function (text) { this.text = text; };
      }
      const wrap = (store, key) => { const o = store.setItem.bind(store); store.setItem = (k, v) => { stores[key]++; return o(k, v); }; };
      wrap(window.localStorage, "local"); wrap(window.sessionStorage, "session");
    }
  });
  return { dom, win: dom.window, doc: dom.window.document, fetches, stores, errors, geo, spoken };
}

export function click(win, selector, text) {
  const nodes = [...win.document.querySelectorAll(selector)];
  const el = text ? nodes.find((n) => (n.textContent || "").trim().includes(text)) : nodes[0];
  assert.ok(el, `missing click target ${selector} ${text || ""}`);
  el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
  return el;
}

/** Drive the real UI: no emergency -> problem -> place (postcode text or null=skip) -> results. */
export function run(win, { cat = "family", place = null, fit = [] } = {}) {
  click(win, "#urgent-none");
  click(win, `[data-cat="${cat}"]`);
  for (const f of fit) click(win, `[data-fit="${f}"]`);
  if (place) {
    const input = win.document.getElementById("place-input");
    input.value = place;
    click(win, "#place-use");
    const pick = win.document.querySelector("#suburb-pick:not([hidden]) [data-sub]");
    if (pick) pick.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  } else click(win, "#place-skip");
  return win.document.getElementById("results");
}

export function resultIds(win) { return win.__lastResults; }
export function cardIds(win) { return [...win.document.querySelectorAll("#results .service")].map((e) => e.getAttribute("data-id")); }
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
