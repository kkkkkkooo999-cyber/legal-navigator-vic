// Regression (13 Dec 2026 audit): stations/landmarks beat suburb names, street names are not towns, other states are refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { load, click } from "./helpers.mjs";

const api = () => load().win.__nav;

test("landmarks and stations resolve to the real place, not a suburb with a similar name", () => {
  const a = api();
  const want = [
    ["Flinders Street Station", "3005"], ["Flinders St Station", "3005"], ["Flinders Street", "3005"],
    ["Southern Cross Station", "3008"], ["Southern Cross", "3008"], ["Spencer Street Station", "3008"], ["Spencer St", "3008"],
    ["Queen Victoria Market", "3000"], ["Queen Vic Market", "3000"], ["Federation Square", "3005"], ["Highpoint Shopping Centre", "3032"],
  ];
  for (const [q, pc] of want) {
    const r = a.resolvePlace(q);
    assert.ok(!r.error, q + " should resolve: " + r.error);
    assert.equal(r.kind, "landmark", q);
    assert.equal(r.postcode, pc, q);
    assert.ok(r.lat < -37.7 && r.lat > -37.9 && r.lng > 144.8 && r.lng < 145.0, q + " must be inside Melbourne, got " + r.lat + "," + r.lng);
  }
});

test("a typed postcode still wins: 'Southern Cross 3283' and 'Flinders 3929' are the country towns", () => {
  const a = api();
  assert.equal(a.resolvePlace("Southern Cross 3283").postcode, "3283");
  assert.equal(a.resolvePlace("Flinders 3929").postcode, "3929");
  assert.equal(a.resolvePlace("Flinders").postcode, "3929"); // bare suburb name with no station meaning
});

test("short airport aliases do not hide the town: Mildura, Ballarat, Wodonga stay suburbs", () => {
  const a = api();
  for (const q of ["Mildura", "Ballarat", "Wodonga", "Geelong", "Box Hill", "Maribyrnong"]) {
    const r = a.resolvePlace(q);
    assert.equal(r.kind, "suburb", q + " -> " + r.kind + " " + r.label);
  }
});

test("a Melbourne street name alone never resolves to a distant town", () => {
  const a = api();
  for (const q of ["Ballarat Road", "Collins St", "Swanston St", "Sydney Road", "Dandenong Road", "Burwood Highway", "Chapel St", "Princes Hwy", "Maribyrnong Rd", "7 Smith St"]) {
    const r = a.resolvePlace(q);
    assert.equal(r.error, "place_street_needs_suburb", q + " -> " + (r.error || r.label));
    assert.ok(r.suggestions.length >= 1, q + " offers suggestions");
  }
  // with a suburb or postcode the same street still works
  assert.equal(a.resolvePlace("45 Sydney Rd Brunswick").name, "Brunswick");
  assert.equal(a.resolvePlace("3 Ballarat Rd Footscray").name, "Footscray");
  assert.equal(a.resolvePlace("Sunshine Rd Seddon").name, "Seddon");
  assert.equal(a.resolvePlace("10 Collins St Melbourne 3000").postcode, "3000");
  assert.equal(a.resolvePlace("Collins St 3000").postcode, "3000");
  assert.equal(a.resolvePlace("1234 Smith St Footscray").name, "Footscray"); // a house number is not a postcode
});

test("places outside Victoria are refused cleanly, never fuzzy-matched to a Victorian suburb", () => {
  const a = api();
  for (const q of ["Albury", "Darwin", "Gold Coast", "Newcastle", "Sydney", "Brisbane", "Perth", "Adelaide", "Canberra", "Hobart", "Wollongong", "Mount Gambier", "Sydney NSW", "Albury NSW 2640", "Perth 6000", "George St Sydney"]) {
    const r = a.resolvePlace(q);
    assert.equal(r.error, "place_not_vic_name", q + " -> " + (r.error || r.label));
  }
  // Victorian places with similar names still work
  assert.equal(a.resolvePlace("Adelaide Lead").postcode, "3465");
  assert.equal(a.resolvePlace("Wodonga 3690").postcode, "3690");
});

test("fuzzy matching does not accept a two-letter slip on a short word (Queen -> Ouyen)", () => {
  const a = api();
  const r = a.resolvePlace("Queen Victoria Market"); assert.equal(r.kind, "landmark");
  assert.ok(!(a.resolvePlace("Zzqueen Zzmarket").corrected), "no guess for unrelated words");
});

test("typing Albury in the box shows a clear Victoria-only message and does not open results", () => {
  const w = load(); const { doc, win } = w;
  click(win, "#urgent-none"); click(win, '[data-cat="housing"]');
  doc.getElementById("place-input").value = "Albury"; click(win, "#place-use");
  const note = doc.getElementById("place-note");
  assert.ok(!note.hidden); assert.match(note.textContent, /not in Victoria/); assert.match(note.textContent, /Albury/);
  assert.ok(doc.getElementById("results").hidden || doc.getElementById("results").innerHTML.trim() === "", "no results for an interstate place");
  doc.getElementById("place-input").value = "Collins St"; click(win, "#place-use");
  assert.match(note.textContent, /street name/);
});

test("Westjustice-style single-page sites: the verifier reads the phone from the site's own script", async () => {
  const { spawnSync } = await import("node:child_process");
  const py = String.raw`
import importlib.util, sys
sp = importlib.util.spec_from_file_location("v", "tools/legal-nav-verify.py"); v = importlib.util.module_from_spec(sp); sp.loader.exec_module(v)
js = 'contact_phone||"+61 3 9749 7720",x:{phone:"+ 61 3 9749 7720"}'
assert v.phone_in_text(js, "0397497720")
assert v.phone_in_text("Call (03) 9749 7720 today", "0397497720")
assert v.phone_in_text("1300 792 387", "1300792387")
assert not v.phone_in_text('"+61 3 9749 7721"', "0397497720"), "a different number must not match"
assert not v.phone_in_text("x 12039749772099", "0397497720"), "digits inside a longer number must not match"
assert v.same_origin_scripts("https://a.org/x", '<script src="/assets/a.js"><\/script><script src="https://cdn.x/y.js"><\/script>') == ["https://a.org/assets/a.js"]
print("ok")
`;
  const r = spawnSync("python3", ["-c", py], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout);
});
