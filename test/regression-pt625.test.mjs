// Regression tests for the owner's desktop test of 2026-12-03 (23:25-23:34): the 5 severe items, with the owner's exact cases.
import test from "node:test";
import assert from "node:assert/strict";
import { load, run, click, cardIds } from "./helpers.mjs";

const CATS = ["family", "crime", "housing", "work", "money", "gov", "migration", "injury", "older", "wills", "unsure"];
const visible = (w) => [...w.doc.querySelectorAll("main section.card")].filter((s) => !s.hidden).map((s) => s.id);

test("severe 1: postcode 9999 is refused (never 'North Pole' / Melbourne CBD), for every topic", () => {
  const w = load();
  const api = w.win.__nav;
  assert.ok(api.resolvePlace("9999").error, "resolvePlace(9999) must error");
  assert.ok(!w.win.NAV_POSTCODES.some((r) => r[0] === "9999" || /north pole/i.test(r[1])));
  for (const bad of ["9999", "0000", "2000", "3999", "9998", "8999"]) assert.ok(api.resolvePlace(bad).error, bad + " must error");
  const w2 = load();
  click(w2.win, "#urgent-none"); click(w2.win, '[data-cat="housing"]');
  w2.doc.getElementById("place-input").value = "9999";
  click(w2.win, "#place-use");
  assert.ok(!visible(w2).includes("step-results"), "no results shown for 9999: " + visible(w2));
  assert.ok(w2.doc.getElementById("place-note") && !w2.doc.getElementById("place-note").hidden, "an error message is shown");
  assert.ok(!/North Pole|0\.6\s*km/i.test(w2.doc.body.textContent));
  assert.equal(cardIds(w2.win).length, 0);
});

test("severe 2a: Ballarat 3350 - no metro-west office is a top result, a Ballarat service is, for all 11 topics", () => {
  for (const cat of CATS) {
    const w = load();
    run(w.win, { cat, place: "3350" });
    const rows = w.win.__nav.buildResults();
    const main = [].concat(rows.nearby, rows.specialist || []).filter(Boolean);
    for (const r of main) assert.ok(r.km == null || r.km <= (rows.far ? 250 : 150) || r.s.statewide || r.s.access === "referral", `${cat}: ${r.s.id} is ${r.km} km away and listed as a main result`);
    const first = w.win.__lastResults.shown[0];
    assert.ok(!/westjustice|mvls-|imcl|fls-fitzroy/.test(first), `${cat}: first result for Ballarat was ${first}`);
    for (const id of w.win.__lastResults.shown.slice(0, 3)) assert.ok(!/westjustice|mvls-/.test(id), `${cat}: ${id} in top 3 for Ballarat`);
  }
  const w = load();
  run(w.win, { cat: "housing", place: "3350" });
  const shown = w.win.__lastResults.shown;
  assert.ok(shown.includes("allied-ballarat") || shown.includes("vla-ballarat"), "a Ballarat service appears: " + shown.join());
  const card = w.doc.querySelector('article[data-id="allied-ballarat"]');
  if (card) assert.match(card.textContent, /5 Chancery Lane/);
});

test("severe 2b: 3000 Melbourne CBD - Moonee Valley LS (catchment only) is never best or top", () => {
  for (const cat of ["family", "housing", "money", "work", "crime", "unsure"]) {
    const w = load();
    run(w.win, { cat, place: "3000" });
    const rows = w.win.__nav.buildResults();
    const main = [].concat(rows.nearby, rows.specialist || []).filter(Boolean);
    assert.ok(!main.some((r) => r.s.id === "mvls-ascot-vale"), cat + ": MVLS must not be a main result for 3000");
    assert.ok(w.win.__lastResults.shown.indexOf("mvls-ascot-vale") !== 0, cat + ": MVLS must not be first");
    assert.ok(!w.win.__lastResults.shown.slice(0, 3).includes("mvls-ascot-vale"), cat + ": MVLS in top 3");
  }
});

test("severe 2c: catchment rule is hard - a 'must' service far away is excluded entirely", () => {
  const w = load();
  const api = w.win.__nav;
  const s = { lgas: ["Moonee Valley"], lgaMode: "must", catchSuburbs: ["Ascot Vale"] };
  const far = api.resolvePlace("3350");
  assert.equal(api.lgaOk(s, far, 100).ok, false);
  assert.equal(api.lgaOk({ lgas: ["Brimbank"], lgaMode: "must" }, far, 90).ok, false);
  assert.equal(api.lgaOk({ lgas: ["Brimbank"], lgaMode: "must" }, far, 5).check, true, "near the border it is only 'check', never a hit");
});

test("severe 3: 'My suburb is not here' opens a suburb entry; a valid suburb changes the result, an unknown one explains, 'keep postcode' works (3032 and 3350)", () => {
  const w = load();
  run(w.win, { cat: "family", place: "3032" });
  assert.ok(w.doc.querySelector("#sub-none"), "button present");
  assert.ok(w.doc.getElementById("sub-manual").hidden);
  click(w.win, "#sub-none");
  assert.ok(!w.doc.getElementById("sub-manual").hidden, "manual entry opens");
  w.doc.getElementById("sub-input").value = "zzzz nowhere";
  click(w.win, "#sub-use");
  assert.ok(!w.doc.getElementById("sub-msg").hidden && w.doc.getElementById("sub-msg").textContent.length > 10, "explains unknown suburb");
  w.doc.getElementById("sub-input").value = "Travancore";
  click(w.win, "#sub-use");
  assert.match(w.win.__nav.state.place.label, /Travancore/);
  assert.ok(w.win.__lastResults.shown.includes("mvls-ascot-vale"), "Travancore is in Moonee Valley");
  const w2 = load();
  run(w2.win, { cat: "housing", place: "3350" });
  if (w2.doc.querySelector("#sub-none")) {
    click(w2.win, "#sub-none");
    click(w2.win, "#sub-keep");
    assert.equal(w2.win.__nav.state.place.postcode, "3350");
    assert.ok(w2.win.__lastResults.shown.length > 0);
  }
});

test("severe 4: 'Start again' resets topic, postcode, suburb, results and every filter; only the language stays", () => {
  const w = load();
  w.win.__nav.setLang("vi");
  run(w.win, { cat: "housing", place: "3032", fit: ["interpreter", "under25"] });
  assert.ok(w.doc.querySelectorAll('[data-fit][aria-pressed="true"]').length >= 2);
  click(w.win, "#r-restart");
  const st = w.win.__nav.state;
  assert.equal(st.cat, null); assert.equal(st.place, null); assert.equal(JSON.stringify(st.fit), "{}");
  assert.equal(w.doc.getElementById("place-input").value, "");
  assert.equal(w.doc.querySelectorAll('[data-fit][aria-pressed="true"]').length, 0, "filter chips cleared");
  assert.equal(w.doc.getElementById("results").innerHTML.trim(), "");
  assert.deepEqual(visible(w), ["step-urgent"]);
  assert.equal(st.lang, "vi", "language kept");
  // the next search must not inherit anything
  run(w.win, { cat: "work", place: "3350" });
  assert.ok(!/interpreter|phiên dịch/i.test(JSON.stringify(w.win.__nav.state.fit)));
  assert.equal(w.win.__nav.state.place.postcode, "3350");
});

test("severe 5: English + 'interpreter' filter never writes 'I need an interpreter. My language is English.'", () => {
  const w = load({ lang: "en" });
  run(w.win, { cat: "housing", place: "3000", fit: ["interpreter"] });
  const text = w.doc.getElementById("results").textContent;
  assert.ok(!/I need an interpreter/i.test(text), "no contradictory interpreter sentence");
  assert.ok(!/My language is English/i.test(text));
  // other languages keep the sentence
  const w2 = load({ lang: "en" });
  w2.win.__nav.setLang("vi");
  run(w2.win, { cat: "housing", place: "3000", fit: ["interpreter"] });
  assert.match(w2.doc.getElementById("results").textContent, /I need an interpreter\. My language is/);
});
