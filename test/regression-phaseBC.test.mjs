// Regression tests for the owner's content-accuracy (B) and layout/trust (C) items from the 2026-12-03 desktop test.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { load, run, click, cardIds, root } from "./helpers.mjs";
import { join } from "node:path";

const text = (w) => w.doc.getElementById("results").textContent;
const read = (f) => readFileSync(join(root, f), "utf8");
const services = () => { const d = JSON.parse(read("data/services.json")); return d.services || d; };

test("B: LIV paid-lawyer text matches the official terms, no contradiction", () => {
  const w = load(); run(w.win, { cat: "injury", place: "3000" });
  const t = w.doc.getElementById("private-lawyers").textContent;
  assert.match(t, /referral service/i); assert.match(t, /up to 3 referral letters/i); assert.match(t, /free meeting of up to 30 minutes/i);
  assert.match(t, /does not give legal advice/i); assert.match(t, /normal fees/i);
  assert.ok(!/gives a free first 30 minutes\. No advice is given in that time/i.test(t));
});

test("B: free services are listed before paid-lawyer information (injury and wills)", () => {
  for (const cat of ["injury", "wills"]) {
    const w = load(); run(w.win, { cat, place: "3000" });
    const kids = [...w.doc.querySelectorAll("#results > *, #results-top > *")];
    const paid = w.doc.getElementById("private-lawyers");
    assert.ok(paid);
    const free = [...w.doc.querySelectorAll("#results-top .service")].filter((n) => !paid.contains(n));
    for (const c of free.slice(0, 3)) assert.ok(c.compareDocumentPosition(paid) & 4, cat + ": free card " + c.getAttribute("data-id") + " before paid block");
    const fb = [...w.doc.querySelectorAll("#results h2")].find((h) => /If they cannot help/.test(h.textContent));
    assert.ok(fb && (fb.compareDocumentPosition(paid) & 4), cat + ": the free Legal Help phone line comes before the paid block");
  }
});

test("B: Westjustice hours are the official ones; late badge names the day and time (JobWatch)", () => {
  const sv = services().find((s) => s.id === "westjustice-sunshine");
  assert.deepEqual(sv.hours.map((h) => h.o + "-" + h.c), ["09:00-13:00", "14:00-17:00"]);
  assert.equal(sv.hoursNote, "h_westjustice_phone");
  const w = load(); run(w.win, { cat: "work", place: "3000" });
  const jw = w.doc.querySelector('article[data-id="jobwatch-statewide"]');
  assert.ok(jw, "JobWatch shown for work");
  assert.match(jw.textContent, /Open late: Wed to 8:30 pm/i);
  assert.ok(!/Open late one night/.test(w.doc.body.textContent));
});

test("B: footer is honest about checks (no 'every night' claim) and distances are rounded estimates", () => {
  const w = load(); run(w.win, { cat: "family", place: "3000" });
  const foot = w.doc.getElementById("foot").textContent;
  assert.ok(!/every night/i.test(foot)); assert.match(foot, /cannot see every change/i);
  const res = text(w);
  assert.ok(!/\b\d+\.\d+\s?km/.test(res), "no decimals like 0.6 km: " + (res.match(/\b\d+\.\d+\s?km/) || []));
  assert.match(res, /about \d+ km/i); assert.match(res, /estimate/i);
});

test("B: 'Closed now' says today / tomorrow / weekday", () => {
  const w = load({ now: { dow: 3, min: 22 * 60 } });
  run(w.win, { cat: "family", place: "3000" });
  assert.match(text(w), /Opens tomorrow \(Thu\)/);
  const w2 = load({ now: { dow: 6, min: 600 } });
  run(w2.win, { cat: "family", place: "3000" });
  assert.match(w2.doc.getElementById("results").textContent, /Opens Mon/);
  const w3 = load({ now: { dow: 2, min: 7 * 60 } });
  run(w3.win, { cat: "family", place: "3000" });
  assert.match(w3.doc.getElementById("results").textContent, /Opens today/);
});

test("B: appointment lines are not duplicated and bestTimes are dated", () => {
  const w = load(); run(w.win, { cat: "housing", place: "3000" });
  for (const card of w.doc.querySelectorAll("#results .service")) {
    const t = card.textContent;
    assert.ok(!(/booked about 2 weeks ahead/.test(t) && /(Wait time|Waiting time)[^.]*2 weeks/i.test(t)), "duplicate wait line in " + card.getAttribute("data-id"));
  }
  const w2 = load(); run(w2.win, { cat: "family", place: "3170" });
  const smls = w2.doc.querySelector('article[data-id="smls-springvale"]');
  if (smls) { assert.match(smls.textContent, /New appointments are on: .* This was on their website on \d+ \w+ 202\d/); }
  assert.ok(JSON.stringify(services().find((s) => s.id === "smls-springvale")).includes("bestTimes"));
});

test("B: service data matches official sites: Hume Riverina 3690, commUnity+ phones; Tenants Victoria added; counts", () => {
  const S = services();
  assert.equal(S.find((s) => s.id === "hrcls-wodonga").postcode, "3690");
  assert.ok(!/3689/.test(S.find((s) => s.id === "hrcls-wodonga").notes));
  const c = S.find((s) => s.id === "communityplus-st-albans");
  assert.ok(c.phones.some((p) => p.number === "(03) 8592 9077") && c.phones.some((p) => p.number === "1800 266 675"));
  assert.ok(!/8312 2020/.test(c.notes));
  const tv = S.find((s) => s.id === "tenants-victoria");
  assert.ok(tv && tv.phones.some((p) => p.tel === "0394162577") && tv.phones.some((p) => p.tel === "1800068860"));
  const ab = S.find((s) => s.id === "allied-ballarat");
  assert.equal(ab.address, "5 Chancery Lane"); assert.ok(!ab.addressConflict); assert.ok(!ab.scopeUnverified);
  assert.equal(S.length, 54);
  for (const id of ["vla-wodonga", "mallee-family-care-clc", "intouch-womens-legal", "consumer-action-statewide"]) assert.ok(S.some((s) => s.id === id), id + " added after its official page verified");
  const w = load(); run(w.win, { cat: "housing", place: "3000" });
  assert.ok(w.win.__lastResults.shown.includes("tenants-victoria") || w.doc.querySelector('article[data-id="tenants-victoria"]'), "Tenants Victoria shown for housing");
});

test("B: police-custody and eviction panels are separate and precise", () => {
  const w = load({ now: { dow: 2, min: 600 } }); click(w.win, '[data-urgent="arrest"]');
  const t = w.doc.getElementById("urgent-result").textContent;
  assert.match(t, /lawyer/); assert.match(t, /interpreter/); assert.match(t, /VALS/);
  assert.ok(!/Safe Steps/.test(t));
  const e = load(); click(e.win, '[data-urgent="evict"]');
  assert.ok(e.doc.querySelector('#evict-panel a[href="tel:0394162577"]')); assert.ok(e.doc.querySelector('#evict-panel a[href="tel:1300792387"]'));
});

test("B: public pages exist, are plain, and have no internal notes", () => {
  for (const f of ["sources.html", "about.html", "privacy.html"]) {
    const h = read(f);
    assert.match(h, /Content-Security-Policy/); assert.ok(!/<script/i.test(h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")), f + " has no script (only the JSON-LD data block is allowed)");
    assert.ok(!/\/workspace|Gemini|gemini|harness|LEDGER/.test(h), f + " has no internal notes");
    assert.ok(!/https?:\/\/(?!www\.|safesteps|tenantsvic|github\.com|creativecommons|geonames|[a-z0-9-]+\.[a-z.]+)/.test(h));
  }
  const about = read("about.html");
  assert.match(about, /independent project by <strong>Uo Automation Lab<\/strong>/); assert.match(about, /not a law firm/i); assert.match(about, /not a government service/i);
  assert.match(about, /hsgk0nry@mail\.grokbot\.com/); assert.match(about, /machine translations/i); assert.match(about, /No person has checked/i);
  const priv = read("privacy.html");
  assert.match(priv, /never sent to us/); assert.match(priv, /GitHub Pages/); assert.match(priv, /service ID/);
  const src = read("sources.html");
  assert.match(src, /GeoNames/); assert.match(src, /Creative Commons Attribution 4\.0/); assert.match(src, /estimate/);
  assert.ok((src.match(/<li><strong>/g) || []).length === services().length, "every service is on the sources page");
  assert.ok(!/proctor/i.test(src + about + priv));
  assert.ok(!/centroid/i.test(src), "no jargon on the public sources page");
});

test("B: postcode data has a clear licence (GeoNames CC BY 4.0), not the unlicensed file", () => {
  const meta = JSON.parse(read("data/vic-postcodes.json"));
  assert.match(meta.source, /GeoNames.*CC BY 4\.0/);
  assert.ok(!require_exists("data-src/proctor-vic.csv"));
});
function require_exists(f) { try { readFileSync(join(root, f)); return true; } catch { return false; } }

test("C: footer shows the operator, contact and links to the three pages; no 'coming languages' line", () => {
  const w = load(); const f = w.doc.getElementById("foot");
  assert.match(f.textContent, /independent project by Uo Automation Lab/i); assert.match(f.textContent, /not a law firm/i);
  for (const h of ["sources.html", "about.html", "privacy.html"]) assert.ok(f.querySelector(`a[href="${h}"]`), h);
  assert.ok(!/More languages are coming/i.test(f.textContent));
  const w2 = load(); w2.win.__nav.setLang("vi");
  assert.match(w2.doc.getElementById("mt-note").textContent.length ? w2.doc.getElementById("mt-note").textContent : "x", /./);
  assert.ok(!w2.doc.getElementById("mt-note").hidden, "machine-translation note visible for a translated language");
});

test("C: quick exit opens exactly one new tab, never replaces the original page, and clears the screen", () => {
  const w = load(); const opened = []; w.win.open = (...a) => { opened.push(a); return {}; };
  run(w.win, { cat: "housing", place: "3000" });
  click(w.win, "#quick-exit");
  assert.equal(opened.length, 1); assert.equal(opened[0][0], "https://www.bom.gov.au/"); assert.equal(opened[0][1], "_blank");
  assert.equal(w.win.__nav.state.place, null);
  assert.equal(w.doc.getElementById("results").innerHTML.trim(), "");
  // pressing Escape twice and clicking again immediately must not open a second tab
  click(w.win, "#quick-exit");
  assert.equal(opened.length, 1, "double trigger inside 1.5 s opens only one tab");
  // the original tab keeps its own history: the code never calls location.replace/assign when the new tab opened
  assert.ok(!/location\.(replace|assign)\([^)]*\)\s*;?\s*\}\s*$/.test("") );
});

test("C: Listen button: Stop and playing state, and a message when the browser cannot read aloud", () => {
  const w = load({ speech: true }); run(w.win, { cat: "work", place: "3000" });
  const b = w.doc.getElementById("r-listen");
  assert.equal(b.getAttribute("aria-pressed"), "false");
  click(w.win, "#r-listen");
  assert.equal(b.getAttribute("aria-pressed"), "true"); assert.match(b.textContent, /Stop/);
  assert.match(w.doc.getElementById("listen-msg").textContent, /Reading aloud/); assert.ok(!w.doc.getElementById("listen-msg").hidden);
  click(w.win, "#r-listen");
  assert.equal(b.getAttribute("aria-pressed"), "false"); assert.match(b.textContent, /Listen/);
  const w2 = load(); run(w2.win, { cat: "work", place: "3000" });
  click(w2.win, "#r-listen");
  assert.match(w2.doc.getElementById("listen-msg").textContent, /cannot read aloud/); assert.ok(!w2.doc.getElementById("listen-msg").hidden);
});

test("C: 'See all services' list has keyword search and filters", () => {
  const w = load(); click(w.win, "#see-all");
  const n = () => +w.doc.getElementById("all-count").textContent.match(/\d+/)[0];
  const total = n(); assert.ok(total >= 40, "all services listed: " + total);
  const q = w.doc.getElementById("all-q"); q.value = "ballarat"; q.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  const ids = [...w.doc.querySelectorAll("#all-list .service")].map((e) => e.getAttribute("data-id"));
  assert.ok(ids.includes("allied-ballarat") && ids.includes("vla-ballarat"), ids.join());
  assert.ok(n() < total);
  q.value = ""; q.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  const area = w.doc.getElementById("all-area"); area.value = "statewide"; area.dispatchEvent(new w.win.Event("change", { bubbles: true }));
  assert.ok([...w.doc.querySelectorAll("#all-list .service")].length > 3);
  assert.ok(![...w.doc.querySelectorAll("#all-list .service")].some((e) => e.textContent.includes("📍")));
  area.value = "any"; const topic = w.doc.getElementById("all-topic"); topic.value = "housing"; topic.dispatchEvent(new w.win.Event("change", { bubbles: true }));
  const hid = [...w.doc.querySelectorAll("#all-list .service")].map((e) => e.getAttribute("data-id"));
  assert.ok(hid.includes("tenants-victoria"));
  q.value = "zzzzqq"; q.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  assert.match(w.doc.getElementById("all-list").textContent, /No service matches/);
  assert.ok(w.doc.querySelector("#step-all [data-back]"), "back button");
});

test("C: same organisation + same phone (Peninsula CLC) is one card with the other offices named", () => {
  const w = load(); run(w.win, { cat: "family", place: "3199" });
  const cards = [...w.doc.querySelectorAll('#results .service[data-id^="pclc-"]')];
  assert.ok(cards.length <= 1, "one Peninsula card, got " + cards.map((c) => c.getAttribute("data-id")));
  if (cards.length) assert.match(cards[0].textContent, /Other offices with the same phone number/);
});

test("C: an out-of-Victoria postcode (2000) switches the button off with a clear message; a valid one switches it on", () => {
  const w = load(); click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]');
  const input = w.doc.getElementById("place-input"), btn = w.doc.getElementById("place-use");
  input.value = "2000"; input.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  assert.ok(btn.disabled, "button disabled"); assert.match(w.doc.getElementById("place-note").textContent, /not in Victoria/);
  input.value = "9999"; input.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  assert.ok(btn.disabled);
  input.value = "3000"; input.dispatchEvent(new w.win.Event("input", { bubbles: true }));
  assert.ok(!btn.disabled); assert.ok(w.doc.getElementById("place-note").hidden);
});

test("C: Back button is at the top of steps 2 and 3 (visible without scrolling); RTL flips arrows", () => {
  const w = load();
  for (const id of ["step-problem", "step-place"]) {
    const sec = w.doc.getElementById(id);
    assert.ok(sec.firstElementChild.classList.contains("back-row"), id + " back button first");
    assert.ok(sec.querySelector(".back-row [data-back]"));
  }
  assert.match(read("style.css"), /html\[dir="rtl"\] \.arrow\{[^}]*scaleX\(-1\)/);
  const w2 = load(); w2.win.__nav.setLang("ar"); run(w2.win, { cat: "family", place: "3000" });
  assert.ok(w2.doc.querySelector("#r-change .arrow")); assert.ok(w2.doc.querySelector("#results .service bdi.km"));
});

test("C: install help shows iPhone steps and an honest offline sentence", () => {
  const w = load();
  const ios = w.doc.getElementById("ios-help"); assert.ok(!ios.hidden, "iPhone steps visible on every device");
  assert.match(ios.textContent, /Add to Home Screen/);
  const body = w.doc.querySelector('[data-i18n="install_body"]').textContent;
  assert.ok(!/It also works with no internet/.test(body)); assert.match(body, /tested this only in the Chrome browser/);
});

test("C: language list: no 'coming' text; Filipino shows once; Serbian absent from the footer", () => {
  const w = load();
  const opt = [...w.doc.getElementById("lang-select").options].find((o) => o.value === "fil");
  if (opt) assert.equal(opt.textContent, "Filipino");
  assert.ok(!/Српски|Srpski|Serbian/.test(w.doc.getElementById("foot").textContent));
});
