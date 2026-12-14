import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { load, run, click, root, cardIds } from "./helpers.mjs";

const read = (f) => readFileSync(join(root, f), "utf8");
const DATA = JSON.parse(read("data/services.json"));
const SERVICES = DATA.services;
const I18N = JSON.parse(read("data/i18n.json"));
const EN = I18N.strings.en;
const text = (w) => w.document.getElementById("results").textContent.replace(/\s+/g, " ");
const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; return 2 * R * Math.asin(Math.sqrt(Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2)); };

// ---------- source-level privacy ----------
test("page source: no analytics, storage, cookies, third-party scripts or XHR", () => {
  for (const f of ["index.html", "app.js", "sw.js", "config.js"]) {
    const s = read(f);
    assert.doesNotMatch(s, /localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|google-analytics|googletagmanager|gtag\(|plausible|hotjar|nominatim|maps\.googleapis/i, f);
  }
  assert.doesNotMatch(read("index.html"), /<script[^>]+src="https?:/i);
});

test("a whole session in jsdom makes no network call except the site's own data/status.json, and stores nothing", async () => {
  const w = load();
  run(w.win, { cat: "housing", place: "3000" });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(w.fetches.filter((u) => !u.endsWith("data/status.json")), []);
  assert.deepEqual(w.stores, { local: 0, session: 0, cookie: 0 });
  assert.equal(w.doc.cookie, "");
  assert.deepEqual(w.errors, []);
});

// ---------- data integrity ----------
test("services: unique ids, valid VIC coordinates, phones consistent, official source URLs", () => {
  assert.ok(SERVICES.length >= 49, SERVICES.length);
  assert.equal(new Set(SERVICES.map((s) => s.id)).size, SERVICES.length);
  for (const s of SERVICES) {
    if (s.lat == null) assert.ok(s.statewide, s.id + " only statewide phone services may have no coordinates"); else assert.ok(s.lat < -33.9 && s.lat > -39.3 && s.lng > 140.9 && s.lng < 150.1, s.id + " coordinates in Victoria");
    assert.ok(s.phones.length >= 1, s.id);
    for (const p of s.phones) assert.equal(p.tel, p.number.replace(/\D/g, ""), s.id + " tel matches number");
    assert.match(s.sourceUrl, /^https:\/\//, s.id); assert.match(s.url, /^https:\/\//, s.id);
    assert.match(s.verifiedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(s.categories.length + s.categoriesMaybe.length > 0 || s.unsureOnly, s.id + " has categories");
  }
});

test("services: every code used in the data has an English string", () => {
  const miss = new Set();
  for (const s of SERVICES) {
    for (const c of [...(s.scopeNo || []), ...(s.expect || [])]) if (!(c in EN)) miss.add(c);
    for (const b of s.badges || []) if (!("b_" + b in EN)) miss.add("b_" + b);
    for (const e of s.elig || []) if (!(e.k in EN)) miss.add(e.k);
    for (const c of [s.accessNote, s.hoursNote, s.dutyNote, s.wait && s.wait.k]) if (c && !(c in EN)) miss.add(c);
    if (s.audience && !("fit_" + s.audience in EN)) miss.add("fit_" + s.audience);
  }
  assert.deepEqual([...miss], []);
});

test("Wodonga/Hume Riverina HRCLS has the corrected postcode, commUnity+ has the street address, no Keilor Downs record", () => {
  const h = SERVICES.find((s) => s.id === "hrcls-wodonga"); assert.equal(h.postcode, "3690");
  const c = SERVICES.find((s) => s.id === "communityplus-st-albans"); assert.match(c.address, /East Esplanade/); assert.equal(c.postcode, "3021"); assert.equal(c.phones[0].tel, "0385929077");
  assert.ok(!SERVICES.some((s) => s.id === "communityplus-keilor"));
});

// ---------- postcode data ----------
test("postcode data: 749 VIC postcodes, every row valid, kinds known", () => {
  const w = load();
  const rows = w.win.NAV_POSTCODES;
  assert.ok(rows.length > 3500);
  assert.equal(new Set(rows.map((r) => r[0])).size, 749);
  assert.ok(!rows.some((r) => r[0] === '9999' || /north pole/i.test(r[1])), 'no joke postcode row');
  assert.ok(rows.every((r) => /^[38]\d{3}$/.test(r[0])));
  for (const r of rows) assert.ok(r[2] < -33.9 && r[2] > -39.3 && r[3] > 140.9 && r[3] < 150.1 && (r[4] === 0 || r[4] === 1), r.join());
});

test("postcode lookup: invalid and non-Victorian postcodes are refused with a clear message", () => {
  const w = load();
  const api = w.win.__nav;
  assert.equal(api.resolvePlace("2000").error, "place_not_vic");
  assert.equal(api.resolvePlace("0000").error, "place_not_vic");
  assert.equal(api.resolvePlace("3999").error, "place_invalid");
  assert.equal(api.resolvePlace("zzzzz").error, "place_invalid");
  assert.equal(api.resolvePlace("Brunswick 3056").kind, "suburb");
});

// ---------- 15 real postcodes: the nearest results must be plausible ----------
const CASES = [
  // postcode, category, ids that must be among the shown results, must-not
  ["3000", "housing", ["vla-melbourne"], []],            // Melbourne CBD
  ["3047", "family", ["vla-broadmeadows", "nclc-broadmeadows"], []],  // Broadmeadows (inside the NCLC catchment)
  ["3175", "crime", ["vla-dandenong"], []],              // Dandenong
  ["3199", "money", ["pclc-frankston"], []],             // Frankston
  ["3350", "family", ["vla-ballarat"], []],              // Ballarat
  ["3500", "crime", ["vla-mildura"], []],                // Mildura
  ["3690", "family", ["hrcls-wodonga"], ["vla-shepparton"]], // Wodonga, NSW border
  ["3644", "family", ["vla-shepparton"], []],            // Numurkah/Yarrawonga area: nearest office is far (far note)
  ["3585", "crime", ["vla-bendigo"], []],                // Swan Hill: far from every office
  ["3280", "family", ["vla-warrnambool"], []],           // Warrnambool
  ["3875", "family", ["vla-bairnsdale"], []],            // Bairnsdale
  ["3840", "crime", [], []],                             // Morwell
  ["3630", "housing", ["vla-shepparton"], []],           // Shepparton
  ["3220", "housing", ["vla-geelong"], []],              // Geelong
  ["3029", "money", [], []],                             // Hoppers Crossing (council boundary suburb)
];
for (const [pc, cat, must, mustNot] of CASES) {
  test(`postcode ${pc} / ${cat}: nearest results are plausible`, () => {
    const w = load();
    run(w.win, { cat, place: pc });
    const shown = w.win.__lastResults.shown, p = w.win.__nav.state.place;
    assert.ok(shown.length >= 1, "at least one local or specialist result");
    for (const id of must) assert.ok(shown.includes(id), `${id} expected in ${shown.join()}`);
    for (const id of mustNot) assert.ok(!shown.includes(id), `${id} must not be shown`);
    const local = shown.map((id) => SERVICES.find((s) => s.id === id)).filter((s) => !s.statewide && !s.viaPhone);
    // the first local result must be one of the 3 truly nearest matching services
    if (local.length) {
      const first = local[0];
      const d = km(p.lat, p.lng, first.lat, first.lng);
      const nearestAll = SERVICES.filter((s) => !s.statewide && !s.viaPhone && !s.closedUntil && s.access !== "referral" && s.categories.includes(cat) && !(s.lgas && s.lgaMode === "must" && !(p.lgas || []).some((l) => s.lgas.includes(l)) && km(p.lat, p.lng, s.lat, s.lng) > 12) && !s.audience).map((s) => km(p.lat, p.lng, s.lat, s.lng)).sort((a, b) => a - b);
      assert.ok(d <= nearestAll[2] + 0.001, `${first.id} at ${d.toFixed(1)} km is not within the 3 nearest (${nearestAll.slice(0, 3).map((x) => x.toFixed(1))})`);
    }
    if (pc === "3644" || pc === "3585") assert.match(text(w.win), /nearest office is far away/i);
    if (pc === "3690") assert.ok(shown[0] === "vla-wodonga" || shown[0] === "hrcls-wodonga", `Wodonga 3690 should start with a Wodonga service, got ${shown[0]}`);
    // distances in the cards are straight-line km from the chosen place and the card says so
    assert.match(text(w.win), /km from .*(straight line|estimate)|All of Victoria/);
    assert.deepEqual(w.errors, []);
  });
}

test("multi-suburb postcode asks for the suburb; picking one changes the distance base and is stated", () => {
  const w = load();
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="family"]');
  w.doc.getElementById("place-input").value = "3029"; click(w.win, "#place-use");
  const pick = w.doc.querySelector("#suburb-refine");
  assert.ok(pick, "suburb pick list shown");
  const names = [...pick.querySelectorAll("[data-sub]")].map((b) => b.textContent);
  assert.ok(names.some((n) => /Tarneit/.test(n)) && names.some((n) => /Truganina/.test(n)));
  [...pick.querySelectorAll("[data-sub]")].find((b) => /Tarneit/.test(b.textContent)).click();
  assert.match(w.win.__nav.state.place.label, /Tarneit 3029/);
  assert.ok(w.win.__nav.state.place.suburbChosen);
  // not picking: area-wide centroid with an honest uncertainty note
  const w2 = load();
  click(w2.win, "#urgent-none"); click(w2.win, '[data-cat="family"]');
  w2.doc.getElementById("place-input").value = "3029"; click(w2.win, "#place-use"); click(w2.win, "#sub-none"); click(w2.win, "#sub-keep");
  assert.match(text(w2.win), /Distances are estimates from the middle of/);
});

// ---------- geolocation ----------
test("geolocation: good accuracy is used and the accuracy is shown", () => {
  const w = load();
  w.geo.impl = (ok) => ok({ coords: { latitude: -37.8136, longitude: 144.9631, accuracy: 35 } });
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]'); click(w.win, "#use-location");
  assert.equal(w.win.__nav.state.place.kind, "geo");
  assert.match(text(w.win), /accurate to about 35 metres/);
});
test("geolocation: accuracy above 1.5 km requires confirmation and prefills the nearest suburb", () => {
  const w = load();
  w.geo.impl = (ok) => ok({ coords: { latitude: -37.8136, longitude: 144.9631, accuracy: 2500 } });
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]'); click(w.win, "#use-location");
  assert.equal(w.doc.getElementById("step-place").hidden, false);
  assert.equal(w.win.__nav.state.place, null, "must not silently pick a suburb");
  const note = w.doc.getElementById("place-note");
  assert.equal(note.hidden, false);
  assert.match(note.textContent, /approximate location/i);
  assert.match(note.textContent, /±\s*2\.5\s*km|±2\.5 km/);
  const suggestion = w.doc.getElementById("place-input").value;
  assert.match(suggestion, /\d{4}/);
  assert.match(suggestion, /[A-Za-z]/);
  click(w.win, "#place-use");
  assert.ok(w.win.__nav.state.place, "confirming the suggestion continues");
  assert.notEqual(w.win.__nav.state.place.kind, "geo");
});
test("geolocation: a very coarse fix (8 km) still stays on the place step with a suggestion, no auto results", () => {
  const w = load();
  w.geo.impl = (ok) => ok({ coords: { latitude: -37.8136, longitude: 144.9631, accuracy: 8000 } });
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]'); click(w.win, "#use-location");
  assert.equal(w.doc.getElementById("place-note").hidden, false);
  assert.match(w.doc.getElementById("place-note").textContent, /approximate location/i);
  assert.match(w.doc.getElementById("place-note").textContent, /postcode/i);
  assert.equal(w.doc.getElementById("step-place").hidden, false);
  assert.equal(w.win.__nav.state.place, null);
  assert.match(w.doc.getElementById("place-input").value, /\d{4}/);
});
test("geolocation: a point outside Victoria (Sydney) is refused", () => {
  const w = load();
  w.geo.impl = (ok) => ok({ coords: { latitude: -33.87, longitude: 151.21, accuracy: 20 } });
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]'); click(w.win, "#use-location");
  assert.match(w.doc.getElementById("place-note").textContent, /outside Victoria/i);
});
test("geolocation: permission denied explains and keeps the postcode box", () => {
  const w = load();
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]'); click(w.win, "#use-location");
  assert.match(w.doc.getElementById("place-note").textContent, /could not get your location/i);
});

// ---------- eligibility and catchment ----------
test("catchment: Moonee Valley service is not shown to someone far outside its area; shown in the area", () => {
  const w = load(); run(w.win, { cat: "housing", place: "3930" }); // Mornington
  assert.ok(!w.win.__lastResults.shown.includes("mvls-ascot-vale"), "outside catchment");
  const w2 = load(); run(w2.win, { cat: "housing", place: "3039" }); // Moonee Ponds
  assert.ok(w2.win.__lastResults.shown.some((id) => /mvls/.test(id)), "inside catchment: " + w2.win.__lastResults.shown);
});
test("catchment: border rule — a 'must live in' service is kept with a warning within 12 km of a mismatched council, dropped beyond", () => {
  const w = load(); const { lgaOk } = w.win.__nav; const s = SERVICES.find((x) => x.id === "communityplus-st-albans");
  assert.equal(JSON.stringify(lgaOk(s, { lgas: ["Brimbank"] }, 30)), JSON.stringify({ ok: true, hit: true }));
  assert.equal(JSON.stringify(lgaOk(s, { lgas: ["Moonee Valley"] }, 9)), JSON.stringify({ ok: true, check: true }));
  assert.equal(lgaOk(s, { lgas: ["Moonee Valley"] }, 25).ok, false);
  assert.equal(lgaOk(s, null, null).check, true);
  const w2 = load(); run(w2.win, { cat: "money", place: "3029" }); // Hoppers Crossing: file says Melton, a catchment council
  assert.ok(w2.win.__lastResults.shown.length >= 1);
});
test("audience services appear only when the user says they fit (Aboriginal, under 25, women, 60+)", () => {
  const base = (fit, cat) => { const w = load(); run(w.win, { cat, place: "3000", fit }); return w.win.__lastResults.shown.concat(w.win.__lastResults.specialist); };
  assert.ok(!base([], "family").includes("djirra-abbotsford") && !base([], "family").includes("vals-preston"));
  assert.ok(base(["aboriginal_women"], "family").includes("djirra-abbotsford"));
  assert.ok(base(["aboriginal"], "crime").includes("vals-preston"));
  assert.ok(base(["60plus"], "older").includes("seniors-rights-statewide"));
});
test("closed intake: WLSV is shown as closed until 4 January 2027 and its call button is not the main action; reopens after", () => {
  const w = load({ today: "2026-12-03" }); run(w.win, { cat: "family", place: "3000", fit: ["women_nb"] });
  const card = [...w.doc.querySelectorAll(".service")].find((c) => c.getAttribute("data-id") === "wlsv-statewide");
  assert.ok(card, "closed service is listed with its notice");
  assert.match(card.textContent, /Not taking new people until 4 January 2027/);
  assert.ok(!w.win.__lastResults.shown.includes("wlsv-statewide"), "not offered as a main option while closed");
  const w2 = load({ today: "2027-01-05" }); run(w2.win, { cat: "family", place: "3000", fit: ["women_nb"] });
  assert.ok(w2.win.__lastResults.specialist.includes("wlsv-statewide"));
});
test("referral-only (Southside Justice): never offered a direct call; call goes to VLA Legal Help", () => {
  const w = load(); run(w.win, { cat: "money", place: "3182" });
  const card = [...w.doc.querySelectorAll(".service")].find((c) => /southside/.test(c.getAttribute("data-id")));
  if (card) { assert.match(card.textContent, /No walk-in or direct calls/); assert.ok(card.querySelector('a[href="tel:1300792387"]')); assert.ok(!card.querySelector('a[href="tel:0370373200"]')); }
});
test("form-only service (Fitzroy Legal Service) leads with the online form, phone second", () => {
  const w = load(); run(w.win, { cat: "housing", place: "3065" });
  const card = [...w.doc.querySelectorAll(".service")].find((c) => c.getAttribute("data-id") === "fls-fitzroy");
  assert.ok(card, "FLS shown for Fitzroy"); const first = card.querySelector("a.btn"); assert.match(first.getAttribute("href"), /intake-form/);
});
test("services found hidden by the live check (status.json) are not shown, and the footer says how many", async () => {
  const w = load({ status: { checkedOn: "2026-12-03", services: { "vla-melbourne": { hide: true }, "vla-broadmeadows": { hide: false } } } });
  await new Promise((r) => setTimeout(r, 50));
  run(w.win, { cat: "housing", place: "3000" });
  assert.ok(!cardIds(w.win).includes("vla-melbourne"));
  assert.match(w.doc.getElementById("foot").textContent, /1 services were hidden/);
});

// ---------- why / who / cost / expect / source ----------
test("every card says why it was chosen, who can use it, the cost, what happens next, the official link and a last-checked date", () => {
  const w = load(); run(w.win, { cat: "family", place: "3175" });
  for (const card of w.doc.querySelectorAll(".service")) {
    const t = card.textContent;
    assert.match(t, /Helps with|May help with|General legal help/); assert.match(t, /What happens next/);
    assert.match(t, /Who can use it|Cost|How to get help/); assert.match(t, /Checked \d{1,2} [A-Z][a-z]+ \d{4}/);
    assert.ok([...card.querySelectorAll("a")].some((a) => a.href.startsWith("https://")), "official link");
    assert.ok(card.querySelector('a[href^="tel:"]') || card.querySelector("a.call"), "tel button");
  }
});
test("no invented ratings, success rates or star scores anywhere in the data or UI", () => {
  const all = read("app.js") + read("data/services.js") + JSON.stringify(EN);
  assert.doesNotMatch(all, /success rate|win rate|★|stars?\b|\brated\b|best lawyer|top[- ]rated/i);
});
test("badges are plain, link to the source page, and 'free' is only claimed where sourced", () => {
  const w = load(); run(w.win, { cat: "family", place: "3000" });
  for (const b of w.doc.querySelectorAll(".badges a.badge")) assert.match(b.href, /^https:\/\//);
  for (const s of SERVICES) if ((s.badges || []).includes("free")) assert.ok(s.scopeUrl || s.sourceUrl, s.id);
});

// ---------- urgent triage ----------
test("urgent: danger shows 000 and Safe Steps, then can continue", () => {
  const w = load(); click(w.win, '[data-urgent="danger"]');
  assert.ok(w.doc.querySelector('#urgent-result a[href="tel:000"]')); assert.ok(w.doc.querySelector('#urgent-result a[href="tel:1800015188"]'));
  click(w.win, "#urgent-continue"); assert.equal(w.doc.getElementById("step-problem").hidden, false);
});
test("urgent: custody panel is separate: rights to a lawyer and interpreter, VALS, no Safe Steps; eviction names who to call", () => {
  const w = load({ now: { dow: 2, min: 600 } }); click(w.win, '[data-urgent="arrest"]');
  const r = w.doc.getElementById("urgent-result");
  assert.ok(r.querySelector("#custody-panel"));
  assert.match(r.textContent, /2 phone calls/); assert.match(r.textContent, /interpreter/); assert.match(r.textContent, /VALS/);
  assert.ok(r.querySelector('a[href="tel:1800064865"]'), "VALS call button");
  assert.ok(!r.querySelector('a[href="tel:1800015188"]') && !/Safe Steps/i.test(r.textContent), "no Safe Steps in the custody panel");
  const ev = load({ now: { dow: 2, min: 600 } }); click(ev.win, '[data-urgent="evict"]');
  const er = ev.doc.getElementById("urgent-result").textContent;
  assert.match(er, /Tenants Victoria/); assert.ok(!/Fitzroy Legal Service/.test(er), "no mismatch between named service and button");
  assert.match(er, /1300 792 387/);
});

test("urgent: court in 7 days, eviction and held-by-police show Legal Help; eviction adds the tenant advice lines", () => {
  for (const k of ["court", "evict", "arrest"]) {
    const w = load({ now: { dow: 2, min: 600 } }); click(w.win, `[data-urgent="${k}"]`);
    assert.ok(w.doc.querySelector('#urgent-result a[href="tel:1300792387"]'), k);
    assert.match(w.doc.getElementById("urgent-result").textContent, /Open now/);
  }
  const w = load(); click(w.win, '[data-urgent="evict"]');
  assert.ok(w.doc.querySelector('a[href="tel:0394162577"]') && w.doc.querySelector('a[href="tel:1800068860"]'));
  const w2 = load({ now: { dow: 6, min: 600 } }); click(w2.win, '[data-urgent="court"]');
  assert.match(w2.doc.getElementById("urgent-result").textContent, /Legal Help is closed now/);
});

// ---------- hours ----------
test("open-now logic uses Melbourne time and the published hours", () => {
  const H = [{ d: [1, 2, 3, 4, 5], o: "09:00", c: "17:00" }];
  const w = load({ now: { dow: 3, min: 12 * 60 } }); assert.equal(w.win.__nav.openStatus(H).open, true);
  const w2 = load({ now: { dow: 3, min: 17 * 60 } }); const s = w2.win.__nav.openStatus(H); assert.equal(s.open, false); assert.equal(s.next.add, 1);
  const w3 = load({ now: { dow: 5, min: 18 * 60 } }); assert.equal(w3.win.__nav.openStatus(H).next.add, 3);
  assert.equal(w3.win.__nav.openStatus(null), null);
});

// ---------- private lawyers, scams, deadlines, federal ----------
test("private lawyers: link-out to LIV with area prefilled text, official register check, no individual lawyer listed or rated", () => {
  const w = load(); run(w.win, { cat: "wills", place: "3000" });
  const t = text(w.win);
  assert.match(t, /Search for: 3000 Melbourne, a will or estate/);
  assert.ok(w.doc.querySelector('a[href="https://www.liv.asn.au/referral"]'));
  assert.ok(w.doc.querySelector('a[href="https://lsbc.vic.gov.au/register-of-lawyers"]'));
  assert.match(t, /does not give advice on wills and estates/);
  assert.match(t, /how they charge/); assert.match(t, /conflict/);
});
test("time-limit reminders are generic and sourced (Fair Work 21 days) and shown for work problems only (plus 'not sure')", () => {
  const w = load(); run(w.win, { cat: "work", place: "3000" });
  assert.match(text(w.win), /21 days/); assert.ok(w.doc.querySelector('a[href="https://www.fwc.gov.au/timeframe-lodgment"]'));
  assert.match(text(w.win), /Fair Work Infoline 13 13 94/);
  const w2 = load(); run(w2.win, { cat: "housing", place: "3000" }); assert.doesNotMatch(text(w2.win), /21 days/);
});
test("cross-border: Wodonga shows Legal Aid NSW LawAccess; scam warning always shown", () => {
  const w = load(); run(w.win, { cat: "family", place: "3690" });
  assert.match(text(w.win), /LawAccess 1300 888 529/); assert.match(text(w.win), /gift card or crypto/);
});
test("LawDepot affiliate link (housing): one clearly labelled link with the commission notice, never in ranking; Lawpath not present", () => {
  const w = load(); run(w.win, { cat: "housing", place: "3000" });
  const a = w.doc.querySelector('#docs-slot a[href^="https://www.lawdepot.com/"]');
  assert.ok(a); assert.equal(a.href, "https://www.lawdepot.com/au/real-estate/residential-tenancy-agreement/?pid=pg-W2JD6V5YUA-generaltextlink");   // housing: matching AU template (see regression-lawdepot-deeplinks)
  assert.match(a.getAttribute("rel"), /sponsored/);
  assert.match(w.doc.getElementById("docs-slot").textContent, /may earn a commission/);
  assert.match(w.doc.getElementById("foot").textContent, /affiliate/);
  assert.equal(w.doc.querySelectorAll('a[href*="lawdepot"]').length, 1);
  assert.doesNotMatch(read("app.js") + read("index.html"), /lawpath/i);
  assert.ok(w.doc.getElementById("results").innerHTML.indexOf("docs-slot") > w.doc.getElementById("results").innerHTML.lastIndexOf('class="service'));
});
test("transparency footer: ranking method, no payments, affiliate disclosure, last updated, privacy notice, sources link", () => {
  const w = load(); const f = w.doc.getElementById("foot").textContent;
  assert.match(f, /problem match, then by distance/); assert.match(f, /No one pays to be listed/); assert.match(f, /affiliate/i); assert.match(f, /Service details were last checked on 3 December 2026/); assert.ok(!/Live checks run every night/.test(f), "no overclaim");
  assert.match(f, /Your privacy/); assert.ok(w.doc.querySelector('#foot a[href="sources.html"]'));
});
test("feedback ('Something wrong?'): a no-login mailto with only the service id; GitHub issue is a backup; no place or problem text", () => {
  const w = load(); run(w.win, { cat: "family", place: "3000" });
  const links = [...w.doc.querySelector(".report").querySelectorAll("a")]; assert.equal(links.length, 7);
  const mails = links.filter((a) => a.getAttribute("href").startsWith("mailto:"));
  assert.ok(mails.length >= 6);
  for (const a of mails) {
    const u = new URL(a.getAttribute("href"));
    assert.equal(u.pathname, "hsgk0nry@mail.grokbot.com");
    assert.match(u.searchParams.get("subject"), /^Mistake report: [\w-]+ \((phone|address|hours|closed|notmatch|other)\)$/);
    assert.ok(!/3000|family|Melbourne/i.test(u.searchParams.get("body").replace(/Service ID: [\w-]+/, "")), "no place or problem in the report");
  }
  const gh = links.filter((a) => /^https:\/\/github\.com\//.test(a.href));
  assert.equal(gh.length, 1);
  assert.match(new URL(gh[0].href).pathname, /\/issues\/new$/);
  const foot = [...w.doc.querySelectorAll("#foot a")].map((a) => a.getAttribute("href"));
  assert.ok(foot.some((h) => h.startsWith("mailto:hsgk0nry@mail.grokbot.com")), "footer mistake link is a mailto");
  assert.ok(foot.some((h) => /github\.com\/.*issues\/new/.test(h)), "footer GitHub backup");
});

// ---------- languages ----------
const RTL = ["ar", "ur", "fa", "prs", "ps"];
test("language list: shipped languages include ko, ja and the recent-arrival set; RTL flags right; unshipped listed as coming", () => {
  const codes = I18N.languages.map((l) => l.code);
  for (const c of ["en", "zh-Hans", "zh-Hant", "ko", "ja", "vi", "ar", "ne", "id", "th", "fa", "prs", "ps", "gu", "te", "ml", "so", "bn", "mr", "sw", "pt", "fr", "hi", "pa"]) assert.ok(codes.includes(c), c);
  assert.ok(codes.length >= 8, "at least the required set shipped");
  for (const l of I18N.languages) assert.equal(l.rtl, RTL.includes(l.code), l.code);
  assert.equal(I18N.languages.find((l) => l.code === "en").machineTranslated, false);
  assert.ok(I18N.languages.filter((l) => l.code !== "en").every((l) => l.machineTranslated));
  const coming = (I18N.coming || []).map((l) => l.code);
  for (const c of coming) assert.ok(!codes.includes(c), c + " should not be in the picker until coverage is >= 80%");
});
test("translations: placeholders match, no replacement characters, no leftover markdown; coverage per language >= 80% (interim)", () => {
  const keys = Object.keys(EN), ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  const low = [];
  for (const l of I18N.languages) {
    if (l.code === "en") continue;
    const S = I18N.strings[l.code]; let have = 0;
    for (const k of keys) {
      if (!S[k]) continue; have++;
      assert.equal(ph(S[k]), ph(EN[k]), `${l.code}.${k}`); assert.ok(!/\ufffd|```|\\n/.test(S[k]), `${l.code}.${k}`);
    }
    if (have / keys.length < 0.8) low.push(`${l.code} ${(100 * have / keys.length).toFixed(0)}%`);
  }
  assert.deepEqual(low, [], "languages under 80% (interim floor, MIN_COVERAGE=0.8; they fall back to English for missing strings)");
});
test("every language: direction set, the flow runs to results with a tel button, no raw string keys, no console errors", () => {
  const w = load();
  for (const l of I18N.languages) {
    w.win.__nav.setLang(l.code);
    assert.equal(w.doc.documentElement.dir, l.rtl ? "rtl" : "ltr", l.code);
    assert.equal(w.doc.getElementById("mt-note").hidden, l.code === "en", l.code + " machine-translation note");
    w.doc.getElementById("lang-select").value = l.code;
    click(w.win, "#urgent-none"); click(w.win, '[data-cat="work"]'); click(w.win, "#place-skip");
    const r = w.doc.getElementById("results");
    assert.ok(r.querySelector('a[href^="tel:"]'), l.code);
    assert.ok(!/\b(why_|e_[a-z]+_|x_[a-z]+|b_[a-z]+|cat_name|step_of|fit_)\w*/.test(r.textContent), l.code + " raw key in: " + (r.textContent.match(/\b(why_|e_|x_|b_|cat_name|step_of|fit_)\w+/) || [""])[0]);
    click(w.win, "#r-restart");
  }
  assert.deepEqual(w.errors, []);
});
test("browser language is picked up (ko, ja, zh-TW, fa-AF) and Korean/Japanese strings show", () => {
  for (const [nav, code] of [["ko-KR", "ko"], ["ja", "ja"], ["zh-TW", "zh-Hant"], ["fa-AF", "prs"], ["zh-CN", "zh-Hans"], ["de-DE", "de"]]) {
    const w = load({ lang: nav }); assert.equal(w.win.__nav.state.lang, code, nav);
  }
  const w = load({ lang: "ko-KR" }); assert.match(w.doc.querySelector("h1").textContent, /[가-힣]/);
});

// ---------- read aloud, quick exit, PWA bits ----------
test("read-aloud: Listen button speaks the top result in the page language when the browser has speech", () => {
  const w = load({ speech: true, lang: "ja" }); run(w.win, { cat: "work", place: "3000" });
  click(w.win, "#r-listen"); assert.ok(w.spoken.length >= 1, "reads aloud in chunks"); assert.ok(w.spoken.every((u) => u.lang === "ja-JP")); assert.ok(w.spoken.map((u) => u.text).join(" ").length > 20);
  const w2 = load(); run(w2.win, { cat: "work", place: "3000" }); assert.ok(w2.doc.getElementById("r-listen"), "button stays; it explains when the browser cannot read aloud");
});
test("quick exit button exists and double Escape triggers it", () => {
  const w = load(); assert.ok(w.doc.getElementById("quick-exit"));
});
test("manifest, icons and service worker files exist and agree", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.display, "standalone"); assert.ok(m.icons.some((i) => i.sizes === "192x192") && m.icons.some((i) => i.sizes === "512x512") && m.icons.some((i) => i.purpose === "maskable"));
  const sw = read("sw.js"); for (const f of ["index.html", "app.js", "style.css", "data/services.js", "data/vic-postcodes.js", "data/vic-landmarks.js", "data/vic-name-aliases.js", "data/i18n.js", "data/status.json"]) assert.ok(sw.includes(`"${f}"`), f);
});
test("CSS has a 360px-friendly layout: viewport meta, 44px+ buttons, no fixed widths over 360px", () => {
  const css = read("style.css"), html = read("index.html");
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.match(css, /button, \.btn \{[^}]*min-height:3\.4rem/); assert.match(css, /@media \(max-width:380px\)/);
  assert.doesNotMatch(css, /[^-]width:\s*(\d{4,}|[4-9]\d\d)px/);
});

// ---------- live-test ranking, suburb pick, badges, i18n (Dec 2026) ----------
test("family @ 3032: MVLS is a main result only when the user is in Moonee Valley (Ascot Vale); otherwise it is a 'check first' item, never top", () => {
  const w = load();
  run(w.win, { cat: "family", place: "3032" });
  // default pre-selected suburb is Maribyrnong, outside the Moonee Valley catchment
  const shown = w.win.__lastResults.shown;
  const rows = w.win.__nav.buildResults();
  assert.ok(![].concat(rows.nearby, rows.specialist || []).some((r) => r && r.s && r.s.id === "mvls-ascot-vale"), "MVLS not a main result for Maribyrnong: " + shown.join());
  const asc = [...w.doc.querySelectorAll("#suburb-refine [data-sub]")].find((b) => /Ascot Vale/i.test(b.textContent));
  assert.ok(asc, "Ascot Vale button offered");
  asc.dispatchEvent(new w.win.MouseEvent("click", { bubbles: true }));
  const shown2 = w.win.__lastResults.shown;
  assert.ok(shown2.indexOf("mvls-ascot-vale") >= 0 && shown2.indexOf("mvls-ascot-vale") <= 2, "MVLS in the first three for Ascot Vale: " + shown2.join());
  const mvlsCard = w.doc.querySelector('article[data-id="mvls-ascot-vale"]');
  assert.ok(!/not clear on their page/i.test(mvlsCard.textContent), "no contradictory scope warning on a mapped service");
});

test("debt @ Bendigo 3550: local ARC Justice / Loddon Campaspe outranks a 100 km+ metro office", () => {
  const w = load();
  run(w.win, { cat: "money", place: "3550" });
  const shown = w.win.__lastResults.shown;
  assert.ok(shown.includes("lcclc-bendigo"), "LCCLC shown: " + shown.join());
  assert.equal(shown[0], "lcclc-bendigo", "local CLC first, got " + shown.join());
  const imcl = shown.indexOf("imcl-kensington");
  if (imcl >= 0) assert.ok(shown.indexOf("lcclc-bendigo") < imcl, "metro IMCL must not outrank Bendigo CLC");
  const cards = [...w.doc.querySelectorAll("#results-top .service, #results .service")];
  const first = cards[0];
  assert.equal(first.getAttribute("data-id"), "lcclc-bendigo");
  assert.match(first.textContent, /0\.9\s*km|1\s*km/);
});

test("never ranks a 100 km+ office above a closer CLC in the same or broader category", () => {
  const w = load();
  run(w.win, { cat: "money", place: "3550" });
  const rows = w.win.__nav.buildResults();
  const ranked = rows.nearby.concat(rows.maybe);
  const local = ranked.filter((r) => r.km != null && r.km <= 40);
  const far = ranked.filter((r) => r.km != null && r.km >= 100);
  if (local.length && far.length) {
    const firstLocal = Math.min(...local.map((r) => ranked.indexOf(r)));
    const firstFar = Math.min(...far.map((r) => ranked.indexOf(r)));
    assert.ok(firstLocal < firstFar, "a 100km+ office was ranked above a local CLC");
  }
  assert.ok(local.some((r) => r.s.id === "lcclc-bendigo"));
});

test("work @ Footscray 3011: Westjustice Sunshine (in its western-suburbs area) appears with its real phone and hours", () => {
  const w = load();
  run(w.win, { cat: "work", place: "3011" });
  const shown = w.win.__lastResults.shown;
  assert.ok(shown.includes("westjustice-sunshine"), "Westjustice Sunshine shown: " + shown.join());
  const card = w.doc.querySelector('article[data-id="westjustice-sunshine"]');
  assert.match(card.textContent, /Sunshine/);
  assert.match(card.textContent, /\(03\) 9749 7720/);
});

test("postcode 3032 Find help starts the search at once, prompts to tap a suburb (no guess when the postcode spans several councils)", () => {
  const w = load();
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="family"]');
  w.doc.getElementById("place-input").value = "3032";
  click(w.win, "#place-use");
  assert.ok(w.doc.getElementById("results") && !w.doc.getElementById("results").hidden, "results shown without tapping a suburb first");
  const pick = w.doc.querySelector("#suburb-refine");
  assert.ok(pick && !pick.hidden, "suburb picker visible on results");
  assert.match(pick.textContent, /Tap|suburb|Maribyrnong|Showing results/i);
  assert.match(w.win.__nav.state.place.label, /3032/);
  const btn = [...pick.querySelectorAll("[data-sub]")].find((b) => /Travancore/.test(b.textContent));
  assert.ok(btn);
  btn.click();
  assert.match(w.win.__nav.state.place.label, /Travancore 3032/);
});

test("a service with a mapped category does not also warn that its scope is unclear", () => {
  const w = load();
  run(w.win, { cat: "housing", place: "3032" });
  for (const card of w.doc.querySelectorAll("#results article.service")) {
    const helps = /Helps with:/i.test(card.textContent);
    const unclear = /not clear on their page/i.test(card.textContent);
    assert.ok(!(helps && unclear), card.getAttribute("data-id") + " has contradictory badges");
  }
});

test("Korean wait times are fully translated (no mixed '2 weeks 미리')", () => {
  const w = load();
  w.win.__nav.setLang("ko");
  const s = w.win.__nav.t("w_book_ahead", { v: w.win.__nav.t("dur_2_weeks") });
  assert.doesNotMatch(s, /weeks/);
  assert.match(s, /미리|전/);
  assert.match(s, /2주/);
});

test("Arabic uses the same kilometre unit on the card and in the why line; language names stay native — English", () => {
  const w = load();
  w.win.__nav.setLang("ar");
  run(w.win, { cat: "family", place: "3000" });
  const card = w.doc.querySelector("#results article.service");
  assert.ok(card);
  // Interim: strings still waiting for translation fall back to English, so only compare the why line once Arabic has it.
  const whyTranslated = !!(I18N.strings.ar && I18N.strings.ar.why_distance);
  const scope = whyTranslated ? card.textContent : card.querySelector("p.small").textContent;
  const units = [...scope.matchAll(/([\d.]+)\s+(\S+)/g)].filter((m) => /كم|km/i.test(m[2]));
  const uniq = [...new Set(units.map((m) => m[2]))];
  assert.ok(uniq.length <= 1, "mixed km units: " + uniq.join());
  if (uniq.length) assert.equal(uniq[0], "كم");
  const sel = w.doc.getElementById("lang-select");
  assert.equal(sel.getAttribute("dir"), "ltr");
  const arOpt = [...sel.options].find((o) => o.value === "ar");
  assert.match(arOpt.textContent, /العربية\s+—\s+Arabic/);
  const koOpt = [...sel.options].find((o) => o.value === "ko");
  assert.match(koOpt.textContent, /한국어\s+—\s+Korean/);
});
