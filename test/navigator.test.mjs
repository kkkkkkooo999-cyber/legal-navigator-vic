import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const require = createRequire(join("/workspace/sites/_qa-jsdom", "package.json"));
const { JSDOM } = require("jsdom");

function pageHtml() {
  let html = readFileSync(join(root, "index.html"), "utf8");
  for (const f of ["data/services.js", "data/vic-postcodes.js", "data/i18n.js"]) {
    const js = readFileSync(join(root, f), "utf8");
    html = html.replace(`<script src="${f}"></script>`, `<script>\n${js}\n</script>`);
  }
  return html;
}

function load() {
  const fetches = [];
  const stores = { local: 0, session: 0 };
  const { VirtualConsole } = require("jsdom");
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on("jsdomError", (e) => errors.push(String(e)));
  const geo = { impl: null };
  const dom = new JSDOM(pageHtml(), {
    url: "https://example.invalid/legal-navigator-vic/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.fetch = function (...args) {
        fetches.push(args);
        return Promise.reject(new Error("fetch must not be called"));
      };
      window.navigator.sendBeacon = function () {
        fetches.push(["beacon"]);
        return false;
      };
      Object.defineProperty(window.navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition(ok, err) {
            if (geo.impl) return geo.impl(ok, err);
            err && err({ code: 1, message: "denied" });
          }
        }
      });
      const wrap = (store, key) => {
        const orig = store.setItem.bind(store);
        store.setItem = function (k, v) {
          stores[key] += 1;
          return orig(k, v);
        };
      };
      wrap(window.localStorage, "local");
      wrap(window.sessionStorage, "session");
    }
  });
  return { dom, fetches, stores, errors, geo };
}

function click(win, selector, text) {
  const nodes = [...win.document.querySelectorAll(selector)];
  const el = text
    ? nodes.find((n) => (n.textContent || "").trim() === text)
    : nodes[0];
  assert.ok(el, `missing click target ${selector} ${text || ""}`);
  el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
  return el;
}

function goToResults(win, opts = {}) {
  const {
    danger = "No",
    location = "Victoria, Australia",
    place = "skip",
    category = "Work or an employer",
    roles = ["An employer"],
    deadline = "No",
    pay = "I need free or low-cost help",
    callLang = "English",
    desc = ""
  } = opts;
  click(win, "[data-danger]", danger === "Yes, someone is in danger" ? "Yes, someone is in danger" : "No");
  if (danger === "Yes, someone is in danger") click(win, "#continue-after-danger");
  if (location !== "Victoria, Australia") {
    click(win, "[data-loc]", "Somewhere else");
    return;
  }
  click(win, "[data-loc]", "Victoria, Australia");
  if (place === "skip") {
    click(win, "#place-skip");
  } else if (place && place.geo) {
    click(win, "#use-location");
    if (win.document.getElementById("place-use") && !win.document.getElementById("place-error").hidden === false) {
      // resolved via geo
    }
    click(win, "#place-use");
  } else {
    const input = win.document.getElementById("place-input");
    input.value = place;
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    click(win, "#place-use");
  }
  click(win, "#category-choices button", category);
  const roleBox = win.document.getElementById("role-choices");
  roles.forEach((label) => {
    const lab = [...roleBox.querySelectorAll("label")].find((l) => l.textContent.trim() === label);
    assert.ok(lab, "role " + label);
    const inp = lab.querySelector("input");
    if (!inp.checked) {
      inp.checked = true;
      inp.dispatchEvent(new win.Event("change", { bubbles: true }));
    }
  });
  click(win, "#role-next");
  if (deadline === "Yes") {
    click(win, "[data-deadline]", "Yes");
    if (opts.courtDate) win.document.getElementById("court-date").value = opts.courtDate;
    click(win, "#deadline-continue");
  } else {
    click(win, "[data-deadline]", "No");
  }
  click(win, "[data-pay]", pay);
  click(win, "[data-calllang]", callLang);
  if (desc) {
    win.document.getElementById("desc").value = desc;
    click(win, "#show-results");
  } else {
    click(win, "#skip-desc");
  }
}

test("page has no analytics and does not use storage APIs in source", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  assert.doesNotMatch(html, /google-analytics|gtag\(|googletagmanager|umami|plausible|facebook\.net|hotjar/i);
  assert.doesNotMatch(html, /localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(html, /<form/i);
});

test("verified official numbers and finders are in the source", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const services = readFileSync(join(root, "data/services.js"), "utf8") + html;
  assert.match(html, /tel:000/);
  assert.match(html, /tel:1800015188/);
  assert.match(html, /tel:131450/);
  assert.match(html, /tel:1300792387/);
  assert.match(html, /tel:\+61396079550/);
  assert.match(services, /https:\/\/www\.legalaid\.vic\.gov\.au\/our-offices/);
  assert.match(services, /https:\/\/www\.fclc\.org\.au\/find_a_community_legal_centre/);
  assert.match(html, /https:\/\/www\.liv\.asn\.au\/referral/);
  assert.match(html, /TIS National/);
  assert.match(html, /We may earn a commission|docs_commission/);
  assert.match(services, /1300 792 387/);
  assert.match(services, /1800 015 188|Safe Steps|vla-melbourne/);
});

test("danger yes shows 000 and Safe Steps", () => {
  const { dom, fetches, stores, errors } = load();
  const win = dom.window;
  click(win, "[data-danger]", "Yes, someone is in danger");
  const em = win.document.getElementById("emergency");
  assert.equal(em.hidden, false);
  assert.ok(em.querySelector('a[href="tel:000"]'));
  assert.ok(em.querySelector('a[href="tel:1800015188"]'));
  click(win, "#continue-after-danger");
  assert.equal(win.document.getElementById("step-location").hidden, false);
  assert.equal(fetches.length, 0);
  assert.equal(stores.local + stores.session, 0);
  assert.equal(errors.filter((e) => !/scrollIntoView/.test(e)).length, 0);
  win.close();
});

test("non-Victoria path says not yet covered", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { location: "Somewhere else" });
  const nc = win.document.getElementById("not-covered");
  assert.equal(nc.hidden, false);
  assert.match(nc.textContent, /Not yet covered/);
  assert.ok(nc.querySelector('a[href="tel:000"]'));
  win.close();
});

const categories = [
  ["Family or family violence", /family lawyer/i],
  ["Police, charges, traffic or going to court for a criminal matter", /criminal lawyer/i],
  ["Work or an employer", /employment lawyer/i],
  ["Renting, a landlord or housing", /tenancy or housing lawyer/i],
  ["Money, debt or a company", /consumer, debt or commercial lawyer/i],
  ["An injury or accident", /personal injury lawyer/i],
  ["Immigration", /immigration lawyer/i],
  ["Wills or estates", /wills and estates lawyer/i],
  ["Government or benefits", /government decisions/i],
  ["I am not sure", /not always clear/i]
];

for (const [label, re] of categories) {
  test(`category "${label}" still routes and keeps statewide Legal Help`, () => {
    const { dom, fetches, stores } = load();
    const win = dom.window;
    goToResults(win, { category: label, roles: ["Someone else"], place: "skip" });
    const res = win.document.getElementById("results");
    assert.equal(res.hidden, false);
    assert.match(win.document.getElementById("lawyer-type").textContent, re);
    assert.ok(res.querySelector('a[href="tel:1300792387"]'));
    assert.ok(res.querySelector('a[href="tel:131450"]'), "TIS National");
    assert.match(res.textContent, /not legal advice/i);
    assert.match(res.textContent, /We may earn a commission/);
    assert.match(res.textContent, /Last verified/);
    assert.ok(res.querySelector('a[href="https://www.legalaid.vic.gov.au/our-offices"]'));
    assert.ok(res.querySelector('a[href="https://www.fclc.org.au/find_a_community_legal_centre"]'));
    assert.ok(!res.querySelector("#aff-lawpath a, #aff-lawdepot a"));
    assert.equal(fetches.length, 0);
    assert.equal(stores.local + stores.session, 0);
    win.close();
  });
}

const postcodeCases = [
  ["3000", /Victoria Legal Aid — Melbourne/],
  ["3220", /Victoria Legal Aid — Geelong|Barwon Community Legal/],
  ["3350", /Victoria Legal Aid — Ballarat|Allied Justice — Ballarat/],
  ["3550", /Victoria Legal Aid — Bendigo|Loddon Campaspe/],
  ["3500", /Victoria Legal Aid — Mildura/]
];

for (const [pc, expect] of postcodeCases) {
  test(`postcode ${pc} lists up to 3 nearby official services including the local one`, () => {
    const { dom } = load();
    const win = dom.window;
    goToResults(win, { place: pc, category: "I am not sure", roles: ["I would rather not say"] });
    const res = win.document.getElementById("results");
    assert.equal(res.hidden, false);
    const cards = res.querySelectorAll("[data-service-id]");
    const nearby = [...res.querySelectorAll(".service")];
    // nearby section cards exist (plus possible specialists)
    assert.ok(nearby.length >= 1, "at least one service card");
    const nearbyHeading = [...res.querySelectorAll("h2")].find((h) => /Nearby official free services/i.test(h.textContent));
    assert.ok(nearbyHeading, "nearby heading");
    const km = res.querySelectorAll(".service");
    const withDist = [...res.querySelectorAll(".service")].filter((el) => /km away/i.test(el.textContent));
    assert.ok(withDist.length >= 1 && withDist.length <= 3, "1-3 nearby cards with distance, got " + withDist.length);
    assert.match(res.textContent, expect);
    assert.ok(withDist[0].querySelector("a[href^='tel:']"));
    assert.ok(withDist[0].querySelector("a[href*='maps']"));
    assert.match(withDist[0].textContent, /Check eligibility/);
    win.close();
  });
}

test("invalid postcode stays on the place step", () => {
  const { dom } = load();
  const win = dom.window;
  click(win, "[data-danger]", "No");
  click(win, "[data-loc]", "Victoria, Australia");
  win.document.getElementById("place-input").value = "9999";
  click(win, "#place-use");
  assert.equal(win.document.getElementById("step-place").hidden, false);
  assert.match(win.document.getElementById("place-error").textContent, /not found/i);
  win.close();
});

test("use my location is computed locally and can continue", () => {
  const { dom, geo, fetches } = load();
  geo.impl = (ok) => ok({ coords: { latitude: -37.814, longitude: 144.9633 } });
  const win = dom.window;
  click(win, "[data-danger]", "No");
  click(win, "[data-loc]", "Victoria, Australia");
  click(win, "#use-location");
  click(win, "#place-use");
  assert.equal(win.document.getElementById("step-category").hidden, false);
  assert.equal(fetches.length, 0);
  win.close();
});

test("family result shows Safe Steps and WLSV or VALS specialist when relevant", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { place: "3000", category: "Family or family violence", roles: ["A spouse or ex-partner"] });
  const res = win.document.getElementById("results");
  assert.ok(res.querySelector('a[href="tel:1800015188"]'));
  assert.match(res.textContent, /Women’s Legal Service Victoria|Victorian Aboriginal Legal Service|Safe Steps/);
  win.close();
});

test("work category surfaces JobWatch as a statewide specialist", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { place: "3000", category: "Work or an employer", roles: ["An employer"] });
  assert.match(win.document.getElementById("results").textContent, /JobWatch/);
  assert.ok(win.document.getElementById("results").querySelector('a[href="tel:0396621933"], a[href="tel:1800331617"]'));
  win.close();
});

test("can-pay path keeps LIV Find Your Lawyer", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { place: "skip", pay: "I can look at paying a lawyer" });
  const res = win.document.getElementById("results");
  assert.ok(res.querySelector('a[href="https://www.liv.asn.au/referral"]'));
  assert.ok(res.querySelector('a[href="tel:+61396079550"]'));
  win.close();
});

test("optional description is not copied into results", () => {
  const { dom, fetches } = load();
  const win = dom.window;
  const secret = "SECRET_CASE_TEXT_9f3c_do_not_leak";
  goToResults(win, { place: "skip", desc: secret });
  assert.doesNotMatch(win.document.getElementById("results").innerHTML, /SECRET_CASE_TEXT_9f3c_do_not_leak/);
  assert.equal(fetches.length, 0);
  win.close();
});

test("language list covers Census languages plus simplified Chinese, and Arabic is RTL", () => {
  const { dom } = load();
  const win = dom.window;
  const sel = win.document.getElementById("lang-select");
  const codes = [...sel.options].map((o) => o.value);
  for (const c of ["en","zh-Hans","zh-Hant","vi","el","pa","it","ar","hi","si","es","ur","tr","ta","mk","fil"]) {
    assert.ok(codes.includes(c), "missing language " + c);
  }
  assert.equal(win.document.documentElement.dir, "ltr");
  sel.value = "zh-Hans";
  sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.match(win.document.querySelector("h1").textContent, /维多利亚|法律/);
  sel.value = "ar";
  sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(win.document.documentElement.dir, "rtl");
  assert.equal(win.document.documentElement.lang, "ar");
  assert.equal(win.document.getElementById("mt-note").hidden, false);
  assert.match(win.document.querySelector("h1").textContent, /مساعدة قانونية|فيكتوريا/);
  sel.value = "ur";
  sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(win.document.documentElement.dir, "rtl");
  assert.equal(win.document.documentElement.lang, "ur");
  assert.match(win.document.querySelector("h1").textContent, /قانونی مدد|وکٹوریہ/);
  sel.value = "it";
  sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(win.document.documentElement.dir, "ltr");
  assert.match(win.document.querySelector("h1").textContent, /aiuto legale|Victoria/i);
  sel.value = "en";
  sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(win.document.documentElement.dir, "ltr");
  win.close();
});

test("back and start over still work with the place step", () => {
  const { dom } = load();
  const win = dom.window;
  click(win, "[data-danger]", "No");
  click(win, "[data-loc]", "Victoria, Australia");
  click(win, "#place-skip");
  assert.equal(win.document.getElementById("step-category").hidden, false);
  click(win, "#step-category [data-back]");
  assert.equal(win.document.getElementById("step-place").hidden, false);
  win.close();
});

test("court date path mentions duty lawyers / Help Before Court", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, {
    place: "skip",
    category: "Police, charges, traffic or going to court for a criminal matter",
    roles: ["Police"],
    deadline: "Yes",
    courtDate: "2026-12-20"
  });
  assert.match(win.document.getElementById("results").textContent, /Help Before Court|duty lawyers/i);
  win.close();
});
