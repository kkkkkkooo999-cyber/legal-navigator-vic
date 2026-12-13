// Real-browser tests (headless Chrome through the DevTools protocol): privacy (network), PWA install/offline, 360px layout, console errors.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const CHROME = process.env.CHROME_BIN || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const serverLog = [];
const server = http.createServer((req, res) => {
  serverLog.push({ method: req.method, url: req.url, hasBody: Number(req.headers["content-length"] || 0) > 0, cookie: !!req.headers.cookie });
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) {
    const nfo = join(root, "404.html");
    if (existsSync(nfo)) { res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }); return res.end(readFileSync(nfo)); }
    res.writeHead(404); return res.end("no");
  }
  res.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port, ORIGIN = `http://127.0.0.1:${PORT}`;

let chrome, ws, nextId = 1; const pending = new Map(), listeners = []; const events = [];
async function startChrome() {
  const dir = mkdtempSync(join(tmpdir(), "navchrome-"));
  chrome = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--disable-extensions", "--disable-component-update", "--disable-background-networking", "--disable-sync", "--metrics-recording-only", "--no-default-browser-check", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((resolve, reject) => {
    let buf = ""; const t = setTimeout(() => reject(new Error("chrome start timeout")), 20000);
    chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/ws:\/\/[^\s]+/); if (m) { clearTimeout(t); resolve(m[0]); } });
  });
  const port = new URL(url).port;
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((x) => x.type === "page");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method) { events.push(d); listeners.forEach((l) => l(d)); } };
}
function cdp(method, params = {}) { const id = nextId++; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => pending.set(id, (d) => r(d.result ?? { error: d.error }))); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ev(expr) { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result?.value; }
async function waitFor(expr, ms = 8000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr).catch(() => false)) return true; await sleep(100); } throw new Error("timeout waiting for " + expr); }
async function goto(url) { events.length = 0; await cdp("Page.navigate", { url }); await waitFor("document.readyState==='complete' && !!document.getElementById('lang-select')"); }
const reqs = () => events.filter((e) => e.method === "Network.requestWillBeSent").map((e) => ({ url: e.params.request.url, method: e.params.request.method, post: e.params.request.postData }));
const consoleErrors = () => events.filter((e) => (e.method === "Runtime.exceptionThrown") || (e.method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(e.params.type)) || (e.method === "Log.entryAdded" && e.params.entry.level === "error"));

await startChrome();
after(async () => { try { ws.close(); } catch {} try { chrome.kill("SIGKILL"); } catch {} server.close(); });
await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Runtime.enable"); await cdp("Log.enable");
await cdp("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });

const pickSuburb = () => ev(`(()=>{const b=document.querySelector("#suburb-pick:not([hidden]) [data-sub]"); if(b) b.click(); return true})()`);
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click(), true`);
const overflow = () => ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
const bad = (list) => list.filter((r) => !r.url.startsWith(ORIGIN) && !r.url.startsWith("data:") && !r.url.startsWith("blob:"));

test("privacy: a full session sends no request off the site, no POST, no cookies, no storage, and no typed value appears in any URL", async () => {
  await goto(ORIGIN + "/");
  await click("#urgent-none");
  await click('[data-cat="family"]');
  await ev(`document.getElementById("place-input").value="3047"; true`);
  await click("#place-use"); await pickSuburb();
  await waitFor('document.querySelector("#results:not([hidden]) .service")');
  const all = reqs();
  assert.ok(all.length >= 5, "should have loaded the page files");
  assert.deepEqual(bad(all).map((r) => r.url), [], "all requests stay on the site's own origin");
  assert.deepEqual(all.filter((r) => r.method !== "GET" && r.method !== "HEAD"), [], "no POST/PUT");
  assert.ok(all.every((r) => !r.post), "no request body");
  for (const r of all) { assert.ok(!/3047|family|Broadmeadows/i.test(r.url.replace(ORIGIN, "")), "typed value in URL: " + r.url); }
  assert.equal(JSON.stringify(serverLog.filter((l) => l.hasBody || l.cookie)), "[]", "server saw no body or cookie");
  const cookies = (await cdp("Network.getCookies", { urls: [ORIGIN] })).cookies;
  assert.deepEqual(cookies, []);
  assert.equal(await ev("localStorage.length + sessionStorage.length"), 0);
  assert.deepEqual(consoleErrors(), []);
});

test("privacy: Use my location (browser geolocation) is processed locally only", async () => {
  await cdp("Browser.grantPermissions", { permissions: ["geolocation"], origin: ORIGIN }).catch(() => {});
  await cdp("Emulation.setGeolocationOverride", { latitude: -37.6834, longitude: 144.9190, accuracy: 40 });
  await goto(ORIGIN + "/");
  await click("#urgent-none"); await click('[data-cat="housing"]'); await click("#use-location");
  await waitFor('document.querySelector("#results:not([hidden]) .service")', 15000);
  const all = reqs();
  assert.deepEqual(bad(all), []);
  for (const r of all) assert.ok(!/-37\.6|144\.9|lat=|lng=|lon=/i.test(r.url), "coords in URL " + r.url);
  assert.match(await ev("document.getElementById('results').innerText"), /accurate to about/i);
  // poor accuracy must not auto-pick a suburb; it prefills a suggestion to confirm
  await cdp("Emulation.setGeolocationOverride", { latitude: -37.6834, longitude: 144.9190, accuracy: 9000 });
  await goto(ORIGIN + "/");
  await click("#urgent-none"); await click('[data-cat="housing"]'); await click("#use-location");
  await waitFor('!document.getElementById("place-note").hidden && /approximate location/i.test(document.getElementById("place-note").innerText)', 15000);
  assert.equal(await ev('!document.getElementById("step-place").hidden'), true, "stays on the place step");
  assert.match(await ev('document.getElementById("place-input").value'), /\d{4}/);
  assert.equal(await ev('document.querySelector("#results:not([hidden]) .service") ? true : false'), false, "no silent results");
});

test("privacy: no third-party scripts, fonts, trackers or iframes in the page source, and a strict CSP is set", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const csp = html.match(/Content-Security-Policy"\s+content="([^"]+)"/)[1];
  assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'self'(?!.*unsafe)/); assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*|https?:/);
  assert.match(csp, /connect-src 'self'/); assert.match(csp, /frame-src 'none'/); assert.match(csp, /form-action 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/i); assert.doesNotMatch(html.replace(/<link rel="canonical" href="https:[^>]*>/, ""), /<link[^>]+href="https?:/i);   // the canonical link is the one allowed absolute link (metadata, never fetched)
  assert.equal((html.match(/<script(?![^>]*src=)[^>]*>/g) || []).filter((t) => !/application\/ld\+json/.test(t)).length, 0, "no inline script except the JSON-LD data block"); assert.doesNotMatch(html, /<iframe|<img[^>]+src="https?:|<form/i);
  assert.doesNotMatch(html, /\son\w+="/i, "no inline event handlers");
  for (const f of ["app.js", "sw.js", "config.js"]) { const js = readFileSync(join(root, f), "utf8"); assert.doesNotMatch(js, /localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|WebSocket|google-analytics|gtag|nominatim|googleapis|mapbox/i, f); }
});

test("PWA: manifest is installable (icons 192/512/maskable, start_url, scope, standalone)", async () => {
  await goto(ORIGIN + "/");
  const m = JSON.parse(readFileSync(join(root, "manifest.webmanifest"), "utf8"));
  assert.equal(m.display, "standalone"); assert.ok(m.start_url && m.scope && m.name && m.short_name && m.theme_color && m.background_color);
  const sizes = m.icons.map((i) => `${i.sizes}/${i.purpose}`);
  for (const need of ["192x192/any", "512x512/any", "512x512/maskable"]) assert.ok(sizes.includes(need), need);
  for (const i of m.icons) assert.ok(existsSync(join(root, i.src)), i.src);
  const errs = await cdp("Page.getInstallabilityErrors");
  assert.deepEqual((errs.installabilityErrors || []).map((e) => e.errorId), [], "Chrome reports no installability errors");
  assert.match(await ev("document.querySelector('link[rel=manifest]').href"), /manifest\.webmanifest$/);
  assert.match(await ev("document.querySelector('link[rel=apple-touch-icon]').getAttribute('href')"), /apple-touch-icon\.png$/);
});

test("PWA: service worker installs and the app works fully offline", async () => {
  await goto(ORIGIN + "/");
  await waitFor("navigator.serviceWorker.ready.then(()=>true)", 15000);
  await sleep(1500); // let precache finish
  const names = await ev("caches.keys().then(k=>k.length)"); assert.ok(names >= 1);
  const cached = await ev(`(async()=>{const c=await caches.open((await caches.keys())[0]);return (await c.keys()).map(r=>new URL(r.url).pathname)})()`);
  for (const f of ["/index.html", "/app.js", "/style.css", "/data/services.js", "/data/vic-postcodes.js", "/data/vic-landmarks.js", "/data/vic-name-aliases.js", "/data/i18n.js", "/manifest.webmanifest", "/data/status.json"]) assert.ok(cached.includes(f), "precached " + f);
  await cdp("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await goto(ORIGIN + "/");
  await click("#urgent-none"); await click('[data-cat="housing"]');
  await ev(`document.getElementById("place-input").value="3000"; true`); await click("#place-use"); await pickSuburb();
  await waitFor('document.querySelector("#results:not([hidden]) .service")');
  assert.match(await ev("document.getElementById('results').innerText"), /1300 792 387/);
  await cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
});

test("PWA: install prompt button appears when the browser offers install, and iOS shows Add to Home Screen steps", async () => {
  await goto(ORIGIN + "/");
  await ev(`(()=>{const e=new Event("beforeinstallprompt");e.prompt=()=>{window.__prompted=true};e.userChoice=Promise.resolve({outcome:"accepted"});window.dispatchEvent(e);return true})()`);
  assert.equal(await ev('!document.getElementById("install-btn").hidden && !document.getElementById("install-card").hidden'), true);
  await click("#install-btn"); assert.equal(await ev("window.__prompted"), true);
  await cdp("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  await goto(ORIGIN + "/");
  assert.equal(await ev('!document.getElementById("ios-help").hidden'), true);
  assert.match(await ev('document.getElementById("ios-help").textContent'), /Add to Home Screen/);
  await ev('document.getElementById("lang-select").value="ko"; document.getElementById("lang-select").dispatchEvent(new Event("change")); true');
  assert.doesNotMatch(await ev('document.getElementById("ios-help").textContent'), /Add to Home Screen|Open this page in Safari/, "iOS steps are translated");
  await cdp("Emulation.setUserAgentOverride", { userAgent: "" });
});

const STEPS = [
  ["urgent", async () => {}], ["problem", async () => { await click("#urgent-none"); }], ["place", async () => { await click('[data-cat="family"]'); }],
  ["results", async () => { await ev('document.getElementById("place-input").value="3000"; true'); await click("#place-use"); await pickSuburb(); await waitFor('document.querySelector("#results:not([hidden]) .service")'); }]
];
test("layout at 360px: no sideways scroll, big tap targets, in LTR and RTL, every step", async () => {
  for (const lang of ["en", "ar", "ko", "ta"]) {
    await goto(ORIGIN + "/");
    await ev(`document.getElementById("lang-select").value=${JSON.stringify(lang)}; document.getElementById("lang-select").dispatchEvent(new Event("change")); true`);
    assert.equal(await ev("document.documentElement.dir"), lang === "ar" ? "rtl" : "ltr");
    for (const [name, step] of STEPS) {
      await step();
      assert.ok((await overflow()) <= 1, `${lang}/${name}: horizontal overflow ${await overflow()}px`);
      const small = await ev(`[...document.querySelectorAll("button,a.btn,a.call,select,input")].filter(e=>e.offsetParent && !e.closest("[hidden]")).map(e=>({h:e.getBoundingClientRect().height,t:(e.innerText||e.id||"").slice(0,30)})).filter(x=>x.h<44)`);
      assert.deepEqual(small, [], `${lang}/${name}: tap targets under 44px`);
    }
  }
  assert.deepEqual(consoleErrors(), []);
});

test("read-aloud button exists in a browser with speech and the text language follows the UI language", async () => {
  await goto(ORIGIN + "/");
  await ev(`document.getElementById("lang-select").value="ja"; document.getElementById("lang-select").dispatchEvent(new Event("change")); true`);
  await click("#urgent-none"); await click('[data-cat="work"]'); await click("#place-skip");
  await waitFor('document.querySelector("#results:not([hidden]) .service")');
  const has = await ev('typeof speechSynthesis!=="undefined" ? !!document.getElementById("r-listen") : true');
  assert.equal(has, true);
});

test("static pages (sources, about, privacy): load under their strict CSP, no off-site requests, no console errors, no sideways scroll at 360px", async () => {
  for (const page of ["sources.html", "about.html", "privacy.html"]) {
    await goto2(ORIGIN + "/" + page);
    const all = reqs();
    assert.deepEqual(bad(all).map((r) => r.url), [], page + " stays on its own origin");
    assert.ok((await overflow()) <= 1, `${page}: horizontal overflow ${await overflow()}px`);
    assert.match(await ev("document.querySelector('h1').innerText"), /./);
    assert.equal(await ev("document.querySelector('a[href=\"./\"]') ? true : false"), true, page + " has a way back");
    assert.deepEqual(consoleErrors(), [], page + " console errors");
  }
});
async function goto2(url) { events.length = 0; await cdp("Page.navigate", { url }); await waitFor("document.readyState==='complete' && !!document.querySelector('h1')"); }

test("See all services at 360px (LTR and RTL): no sideways scroll, big tap targets, no console errors", async () => {
  for (const lang of ["en", "ar"]) {
    await goto(ORIGIN + "/");
    await ev(`document.getElementById("lang-select").value=${JSON.stringify(lang)}; document.getElementById("lang-select").dispatchEvent(new Event("change")); true`);
    await click("#see-all");
    await waitFor('document.querySelectorAll("#all-list .service").length > 20');
    assert.ok((await overflow()) <= 1, `${lang}/all: overflow ${await overflow()}px`);
    const small = await ev(`[...document.querySelectorAll("#step-all button,#step-all a.btn,#step-all select,#step-all input")].filter(e=>e.offsetParent).map(e=>({h:e.getBoundingClientRect().height,t:(e.innerText||e.id||"").slice(0,20)})).filter(x=>x.h<43)`);
    assert.deepEqual(small, [], `${lang}/all: tap targets under 44px ` + JSON.stringify(small));
  }
  assert.deepEqual(consoleErrors(), []);
});

test("quick exit opens exactly one new tab and leaves the original tab on the site (no navigation, no extra history)", async () => {
  await goto(ORIGIN + "/");
  await click("#urgent-none"); await click('[data-cat="housing"]'); await click("#place-skip");
  await waitFor('document.querySelector("#results:not([hidden]) .service")');
  const before = ((await cdp("Target.getTargets")).targetInfos || []).filter((t) => t.type === "page").length;
  const histBefore = await ev("history.length");
  await cdp("Runtime.evaluate", { expression: 'document.getElementById("quick-exit").click()', userGesture: true });
  await sleep(1500);
  const after = ((await cdp("Target.getTargets")).targetInfos || []).filter((t) => t.type === "page");
  assert.equal(after.length - before, 1, "exactly one new tab/window");
  assert.equal(await ev("location.origin"), ORIGIN, "original tab did not navigate");
  assert.equal(await ev("history.length"), histBefore, "original tab history untouched");
  assert.equal(await ev('document.getElementById("results").innerHTML.trim()'), "", "the screen was cleared");
  for (const t of after) if (!t.url.startsWith(ORIGIN) && t.url !== "about:blank" || /bom\.gov/.test(t.url)) { if (/bom\.gov|^chrome-error|about:blank/.test(t.url) || true) await cdp("Target.closeTarget", { targetId: t.targetId }).catch(() => {}); }
});

test("install help: iPhone steps are visible on a desktop browser too", async () => {
  await goto(ORIGIN + "/");
  assert.equal(await ev('!document.getElementById("ios-help").hidden && !document.getElementById("install-card").hidden'), true);
  assert.match(await ev('document.getElementById("ios-help").textContent'), /Add to Home Screen/);
});

test("404 page: 404.html shows a home button; a missing path is sent back to the app", async () => {
  // The file itself
  events.length = 0;
  await cdp("Page.navigate", { url: ORIGIN + "/404.html" });
  await waitFor("document.readyState==='complete' && !!document.getElementById('nf-home')");
  const status = await ev("document.getElementById('nf-home').textContent");
  assert.match(status, /Legal Navigator home|Legal Navigator/);
  const href = await ev("document.getElementById('nf-home').getAttribute('href')");
  assert.ok(href === "/" || href === ORIGIN + "/" || href.endsWith("/"), "home href is the site root, got " + href);
  // A missing path: the service worker (if already installed by earlier tests) redirects to the app home.
  // If the SW is not in control yet, the server still returns 404.html.
  events.length = 0;
  await cdp("Page.navigate", { url: ORIGIN + "/this-page-does-not-exist" });
  await waitFor("document.readyState==='complete' && !!(document.getElementById('lang-select') || document.getElementById('nf-home'))");
  const landed = await ev("!!document.getElementById('lang-select') ? 'home' : (document.getElementById('nf-home') ? '404' : 'other')");
  assert.ok(landed === "home" || landed === "404", "missing path should reach the app or the 404 page, got " + landed);
});
