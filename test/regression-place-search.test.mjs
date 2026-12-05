// Forgiving place search: full street addresses, typos, stations, non-ASCII digits and names.
// Never include a real private address here — use made-up examples only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { load, click, run } from "./helpers.mjs";

function api() { return load().win.__nav; }

function assertMaribyrnong3032(r, q) {
  assert.ok(!r.error, `${q} should resolve, got ${r.error}`);
  assert.equal(r.postcode, "3032", q);
  assert.equal(r.name, "Maribyrnong", q);
}

test("place: Maribyrnong, with state/postcode, and typo-tolerant names", () => {
  const a = api();
  assertMaribyrnong3032(a.resolvePlace("Maribyrnong"), "Maribyrnong");
  assertMaribyrnong3032(a.resolvePlace("maribyrnong vic 3032"), "maribyrnong vic 3032");
  const sk = a.resolvePlace("St Kilda");
  assert.equal(sk.name, "St Kilda"); assert.equal(sk.postcode, "3182");
  const mw = a.resolvePlace("Mt Waverley");
  assert.equal(mw.name, "Mount Waverley"); assert.equal(mw.postcode, "3149");
  const typo = a.resolvePlace("Footscary");
  assert.equal(typo.name, "Footscray"); assert.equal(typo.postcode, "3011");
  const pc = a.resolvePlace("3032");
  assert.equal(pc.kind, "postcode"); assert.equal(pc.postcode, "3032");
  assert.ok((pc.suburbs || []).some((s) => s.name === "Maribyrnong"));
});

test("place: a full street address is parsed on the client (made-up examples only)", () => {
  const a = api();
  // Fictional street. Do not use a real private address.
  assertMaribyrnong3032(a.resolvePlace("99 Example St, Maribyrnong VIC 3032"), "99 Example St, Maribyrnong VIC 3032");
  assertMaribyrnong3032(a.resolvePlace("99 Example Street Maribyrnong 3032"), "99 Example Street Maribyrnong 3032");
  const foot = a.resolvePlace("12 Smith St Footscray");
  assert.equal(foot.name, "Footscray"); assert.equal(foot.postcode, "3011");
});

test("place: full-width, Arabic-Indic and Persian digits extract a Victorian postcode", () => {
  const a = api();
  for (const q of ["３０３２", "٣٠٣٢", "۳۰۳۲"]) {
    const r = a.resolvePlace(q);
    assert.equal(r.postcode, "3032", q);
    assert.ok(!r.error, q + " " + r.error);
  }
  assert.equal(a.asciiDigits("３０３２"), "3032");
  assert.equal(a.asciiDigits("٣٠٣٢"), "3032");
  assert.equal(a.asciiDigits("۳۰۳۲"), "3032");
});

test("place: zh/ko/ar input with a postcode or native suburb name", () => {
  const a = api();
  assertMaribyrnong3032(a.resolvePlace("麥里比談 3032"), "麥里比談 3032");
  assertMaribyrnong3032(a.resolvePlace("매리비농"), "매리비농");
  const zhCity = a.resolvePlace("墨爾本");
  assert.equal(zhCity.name, "Melbourne"); assert.equal(zhCity.postcode, "3000");
  const ruCity = a.resolvePlace("Мельбурн");
  assert.equal(ruCity.name, "Melbourne"); assert.equal(ruCity.postcode, "3000");
});

test("place: zh, ko and ar UI show a localised hint; native-script-only unknown input is not a dead end", () => {
  for (const lang of ["zh-Hans", "ko", "ar"]) {
    const w = load();
    w.win.__nav.setLang(lang);
    const r = w.win.__nav.resolvePlace("３０３２");
    assert.equal(r.postcode, "3032", lang + " ３０３２");
    const r2 = w.win.__nav.resolvePlace("٣٠٣٢");
    assert.equal(r2.postcode, "3032", lang + " ٣٠٣٢");
    const r3 = w.win.__nav.resolvePlace("麥里比談 3032");
    assertMaribyrnong3032(r3, lang + " 麥里比談 3032");

    click(w.win, "#urgent-none");
    click(w.win, '[data-cat="housing"]');
    w.doc.getElementById("place-input").value = "這是一個不存在的地名xyz";
    click(w.win, "#place-use");
    assert.equal(w.doc.getElementById("step-place").hidden, false, lang + " stays on the place step");
    const note = w.doc.getElementById("place-note");
    assert.equal(note.hidden, false, lang + " shows a hint");
    assert.ok(note.textContent.length > 8, lang + " hint is visible: " + note.textContent);
    assert.doesNotMatch(note.textContent, /place_try_english|place_invalid/);
    const items = [...w.doc.querySelectorAll("#place-suggest li button")];
    assert.ok(items.length >= 3, lang + " shows suggestions, got " + items.length);
    assert.equal(w.win.__nav.state.place, null, lang + " does not silently pick a place");
  }
});

test("place: address and typo search stay on the device (no extra network call)", () => {
  const w = load();
  click(w.win, "#urgent-none"); click(w.win, '[data-cat="housing"]');
  w.doc.getElementById("place-input").value = "99 Example St, Maribyrnong VIC 3032";
  click(w.win, "#place-use");
  assert.equal(w.win.__nav.state.place.postcode, "3032");
  assert.equal(w.win.__nav.state.place.name, "Maribyrnong");
  for (const u of w.fetches) assert.match(String(u), /data\/status\.json/, u);
});

test("Directions in Google Maps uses the service address and never includes the user's origin", () => {
  const w = load();
  run(w.win, { cat: "housing", place: "99 Example St, Maribyrnong VIC 3032" });
  const a = w.win.__nav;
  const card = w.doc.querySelector("#results .service");
  assert.ok(card);
  const links = [...card.querySelectorAll("a[href*='google.com/maps/dir']")];
  assert.ok(links.length >= 1, "Directions button present");
  for (const link of links) {
    const href = link.getAttribute("href");
    assert.match(href, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    assert.doesNotMatch(href, /[?&]origin=/i);
    assert.match(href, /destination=/);
    const dest = decodeURIComponent((href.match(/destination=([^&]+)/) || [])[1] || "");
    assert.match(dest, /VIC|Melbourne|Footscray|address|[A-Za-z].*\d{4}/);
  }
  // helper agrees
  const sample = a.gmapsDir({ address: "1 Test St", suburb: "Maribyrnong", state: "VIC", postcode: "3032" });
  assert.equal(sample, "https://www.google.com/maps/dir/?api=1&destination=1%20Test%20St%2C%20Maribyrnong%2C%20VIC%2C%203032");
  assert.doesNotMatch(sample, /origin=/i);
});
