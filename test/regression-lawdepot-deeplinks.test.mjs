// Monetization upgrade (14 Dec 2026): LawDepot affiliate link follows the chosen problem; one link at a time; always disclosed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { load, run, root } from "./helpers.mjs";
const PID = "?pid=pg-W2JD6V5YUA-generaltextlink";
const MAP = {
  housing: "https://www.lawdepot.com/au/real-estate/residential-tenancy-agreement/" + PID,
  work: "https://www.lawdepot.com/au/employment/employment-contract/" + PID,
  wills: "https://www.lawdepot.com/au/estate/last-will-and-testament-au/" + PID,
  family: "https://www.lawdepot.com/au/family/separation-agreement-australia/" + PID,
};
const GENERAL = "https://www.lawdepot.com/" + PID;
const links = (w) => [...w.doc.querySelectorAll('a[href*="lawdepot"]')];

for (const [cat, url] of Object.entries(MAP)) {
  test("category " + cat + " shows exactly its AU LawDepot deep link, with pid, sponsored and disclosure", () => {
    const w = load(); run(w.win, { cat, place: "3000" });
    const ls = links(w); assert.equal(ls.length, 1, "one affiliate link at a time");
    assert.equal(ls[0].getAttribute("href"), url);
    assert.equal(ls[0].getAttribute("rel"), "sponsored noopener noreferrer"); assert.equal(ls[0].getAttribute("target"), "_blank");
    assert.ok(ls[0].getAttribute("href").includes("pid=pg-W2JD6V5YUA-"));
    const slot = w.doc.getElementById("docs-slot"); assert.ok(slot.contains(ls[0]));
    assert.match(slot.textContent, /not legal advice/i); assert.match(slot.textContent, /may earn a commission/);
    assert.match(w.doc.getElementById("foot").textContent, /Some links on this page, to LawDepot, are affiliate links/);
  });
}
for (const cat of ["crime", "money", "gov", "migration", "injury", "older", "unsure"]) {
  test("category " + cat + " falls back to the general LawDepot link", () => {
    const w = load(); run(w.win, { cat, place: "3000" });
    const ls = links(w); assert.equal(ls.length, 1); assert.equal(ls[0].getAttribute("href"), GENERAL); assert.equal(ls[0].getAttribute("rel"), "sponsored noopener noreferrer");
  });
}
test("the link block stays below every free service and never changes the order", () => {
  const w = load(); run(w.win, { cat: "housing", place: "3000" });
  const html = w.doc.getElementById("results").innerHTML;
  assert.ok(html.indexOf("docs-slot") > html.lastIndexOf('class="service'));
  const ids = [...w.doc.querySelectorAll("#results .service")].map((e) => e.getAttribute("data-id"));
  const w2 = load(); run(w2.win, { cat: "housing", place: "3000" });
  assert.deepEqual([...w2.doc.querySelectorAll("#results .service")].map((e) => e.getAttribute("data-id")), ids);
});
test("no page says 'One link' about LawDepot any more, in any language or static page", () => {
  const d = JSON.parse(readFileSync(root + "/data/i18n.json", "utf8"));
  assert.equal(d.strings.en.footer_affiliate, "Some links on this page, to LawDepot, are affiliate links. We may earn a commission if you buy. They never change the order of the list.");
  for (const l of d.languages) { const s = d.strings[l.code].footer_affiliate; assert.ok(s && s.includes("LawDepot"), l.code + " mentions LawDepot"); if (l.code !== "en") assert.notEqual(s, d.strings.en.footer_affiliate, l.code + " translated"); }
  for (const f of ["about.html", "sources.html", "privacy.html"]) assert.doesNotMatch(readFileSync(root + "/" + f, "utf8"), /One link, to LawDepot|is an affiliate link:/);
  assert.match(readFileSync(root + "/about.html", "utf8"), /Some links, to LawDepot \(document templates\), are affiliate links/);
});
