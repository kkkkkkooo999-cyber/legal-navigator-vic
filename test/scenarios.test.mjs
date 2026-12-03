// 20 realistic user scenarios, run through the real UI. Expectations were checked by hand against official pages
// (see data-src/scenario-evidence.json: the sentence on the official page that supports each expected service).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { load, run, click, root } from "./helpers.mjs";

const EV = JSON.parse(readFileSync(join(root, "data-src/scenario-evidence.json"), "utf8"));
const I18N = JSON.parse(readFileSync(join(root, "data/i18n.json"), "utf8"));
const rows = [];
const S = [
  // n, who/where, lang, cat, place, fit, expected ids (all must be shown), mustNot, extra check(w) => string|null
  [1, "Renter facing eviction, Melbourne CBD", "en", "housing", "3000", [], ["vla-melbourne"], [], null],
  [2, "Family violence, Broadmeadows", "en", "family", "3047", [], ["vla-broadmeadows", "nclc-broadmeadows"], [], (w) => /Family violence duty lawyer at Broadmeadows/.test(w.doc.getElementById("results").textContent) ? null : "missing the duty-lawyer day note"],
  [3, "Criminal charge, Dandenong, Punjabi speaker", "pa", "crime", "3175", [], ["vla-dandenong"], [], (w) => (w.doc.documentElement.lang === "pa" ? null : "UI not Punjabi")],
  [4, "Fines and debt, Frankston", "en", "money", "3199", [], ["pclc-frankston"], [], null],
  [5, "Family/children matter, Ballarat", "en", "family", "3350", [], ["vla-ballarat"], [], null],
  [6, "Criminal charge, Mildura, Arabic (RTL)", "ar", "crime", "3500", [], ["vla-mildura"], [], (w) => (w.doc.documentElement.dir === "rtl" ? null : "not RTL")],
  [7, "Family matter, Wodonga (NSW border)", "en", "family", "3690", [], ["hrcls-wodonga"], ["vla-shepparton"], (w) => /LawAccess 1300 888 529/.test(w.doc.getElementById("results").textContent) ? null : "no NSW routing"],
  [8, "Criminal charge, Swan Hill (very far from any office)", "en", "crime", "3585", [], ["vla-bendigo"], [], (w) => /nearest office is far away/i.test(w.doc.getElementById("results").textContent) ? null : "no far warning"],
  [9, "Tenancy problem, Warrnambool", "en", "housing", "3280", [], ["vla-warrnambool"], [], null],
  [10, "Aboriginal woman, family violence, Bairnsdale", "en", "family", "3875", ["aboriginal_women"], ["djirra-abbotsford"], [], null],
  [11, "Sacked from work, Shepparton", "en", "work", "3630", [], ["jobwatch-statewide"], [], (w) => /21 days/.test(w.doc.getElementById("results").textContent) ? null : "no 21-day reminder"],
  [12, "Tenancy problem, Geelong, Korean speaker", "ko", "housing", "3220", [], ["vla-geelong"], [], (w) => (w.doc.documentElement.lang === "ko" ? null : "UI not Korean")],
  [13, "Aboriginal man, criminal charge, Preston", "en", "crime", "3072", ["aboriginal"], ["vals-preston"], [], null],
  [14, "Visa/refugee matter, Springvale, Japanese speaker", "ja", "migration", "3171", [], ["refugee-legal-melbourne"], [], (w) => (w.doc.documentElement.lang === "ja" ? null : "UI not Japanese")],
  [15, "Young person (under 25) with a fine, Carlton", "en", "money", "3053", ["under25"], ["youthlaw-carlton"], [], null],
  [16, "Woman needing family-violence legal help; WLSV intake is closed (to 4 Jan 2027)", "en", "family", "3000", ["women_nb"], ["vla-melbourne"], [], (w) => /Not taking new people until 4 January 2027/.test(w.doc.getElementById("results").textContent) ? null : "closed notice missing"],
  [17, "Older person (60+) being pressured by family, Box Hill", "en", "older", "3128", ["60plus"], ["seniors-rights-statewide"], [], null],
  [18, "Will for a relative who died, Bendigo", "en", "wills", "3550", [], [], [], (w) => (/does not give advice on wills and estates/.test(w.doc.getElementById("results").textContent) && w.doc.querySelector('a[href="https://www.liv.asn.au/referral"]') ? null : "no LIV referral / VLA scope note")],
  [19, "Danger now, Hindi speaker (emergency screen)", "hi", "urgent:danger", null, [], [], [], (w) => (w.doc.querySelector('#urgent-result a[href="tel:000"]') && w.doc.querySelector('#urgent-result a[href="tel:1800015188"]') ? null : "no 000 / Safe Steps")],
  [20, "Low-literacy path: not sure what the problem is, skips place, reaches a Call button in 3 taps, can listen", "en", "unsure", null, [], [], [], null],
];
for (const [n, who, lang, cat, place, fit, must, mustNot, extra] of S) {
  test(`scenario ${n}: ${who}`, () => {
    let problem = null;
    try {
      const w = load({ speech: n === 20, lang: lang === "en" ? "en-AU" : lang });
      if (!I18N.languages.some((l) => l.code === lang)) { problem = `language ${lang} not shipped yet`; throw new Error(problem); }
      assert.equal(w.win.__nav.state.lang, lang);
      let shown = [];
      if (cat === "urgent:danger") click(w.win, '[data-urgent="danger"]');
      else if (n === 20) {
        click(w.win, "#urgent-none"); click(w.win, '[data-cat="unsure"]'); click(w.win, "#place-skip"); // 3 taps
        assert.ok(w.doc.querySelector('#results .service a.call[href^="tel:"]') || w.doc.querySelector("#results a.call"), "a big Call button is visible");
        assert.ok(w.doc.getElementById("r-listen"), "read-aloud button");
        assert.ok(w.doc.querySelector(".service .why"), "says why chosen");
        click(w.win, "#r-listen"); assert.equal(w.spoken.length, 1);
        shown = w.win.__lastResults.shown;
      } else { run(w.win, { cat, place, fit }); shown = w.win.__lastResults.shown.concat(w.win.__lastResults.specialist); }
      for (const id of must) assert.ok(shown.includes(id) || [...w.doc.querySelectorAll(".service")].some((c) => c.getAttribute("data-id") === id), `${id} not shown (got ${shown.join()})`);
      for (const id of mustNot) assert.ok(!shown.includes(id), `${id} wrongly shown`);
      if (cat !== "urgent:danger") assert.ok(w.doc.querySelector('#results a[href^="tel:"]'), "tel button");
      const bad = extra && extra(w); if (bad) { problem = bad; throw new Error(bad); }
      assert.deepEqual(w.errors, []);
      rows.push({ n, who, lang, cat, place, result: "PASS", shown: shown.slice(0, 3).join(", "), note: "" });
    } catch (e) {
      rows.push({ n, who, lang, cat, place, result: "FAIL", shown: "", note: problem || e.message.slice(0, 160) });
      throw e;
    }
  });
}
test("write the scenario table", () => {
  rows.sort((a, b) => a.n - b.n);
  const md = ["# 20-scenario user simulation", "", `Run on ${new Date().toISOString().slice(0, 10)} against the built site. Expected results were hand-checked against the official pages (evidence column).`, "", "| # | Scenario | Lang | Postcode | Result | Top results shown | Official-page evidence (hand check) |", "|---|---|---|---|---|---|---|"];
  for (const r of rows) {
    const ev = (EV[r.n] || []).map((e) => e.snippet ? `“…${e.snippet.replace(/\|/g, "/").slice(0, 140)}…” (${e.service})` : `${e.service}: no snippet`).join("<br>") || "—";
    md.push(`| ${r.n} | ${r.who} | ${r.lang} | ${r.place || "—"} | **${r.result}**${r.note ? " — " + r.note : ""} | ${r.shown} | ${ev} |`);
  }
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "docs/scenarios.md"), md.join("\n") + "\n");
  assert.equal(rows.length, 20);
});
