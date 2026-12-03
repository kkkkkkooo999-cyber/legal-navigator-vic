import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const html = readFileSync(join(root, "index.html"), "utf8");
const require = createRequire(join("/workspace/sites/_qa-jsdom", "package.json"));
const { JSDOM } = require("jsdom");

function load() {
  const fetches = [];
  const stores = { local: 0, session: 0 };
  const virtualConsole = new (require("jsdom").VirtualConsole)();
  const errors = [];
  virtualConsole.on("jsdomError", (e) => errors.push(String(e)));
  const dom = new JSDOM(html, {
    url: "https://example.invalid/legal-navigator-vic/",
    runScripts: "dangerously",
    resources: "usable",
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
      const ls = window.localStorage;
      const ss = window.sessionStorage;
      const wrap = (store, key) => {
        const orig = store.setItem.bind(store);
        store.setItem = function (k, v) {
          stores[key] += 1;
          return orig(k, v);
        };
      };
      wrap(ls, "local");
      wrap(ss, "session");
    }
  });
  return { dom, fetches, stores, errors };
}

function visible(el) {
  return !!(el && !el.hidden && el.getAttribute("hidden") === null);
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
    category = "Work or an employer",
    roles = ["An employer"],
    deadline = "No",
    pay = "I need free or low-cost help",
    callLang = "English",
    desc = ""
  } = opts;
  click(win, "[data-danger]", danger === "Yes, someone is in danger" ? "Yes, someone is in danger" : "No");
  if (danger === "Yes, someone is in danger") {
    click(win, "#continue-after-danger");
  }
  if (location !== "Victoria, Australia") {
    click(win, "[data-loc]", "Somewhere else");
    return;
  }
  click(win, "[data-loc]", "Victoria, Australia");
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

test("page is a single HTML file with no external scripts or analytics", () => {
  assert.equal([...html.matchAll(/<script/gi)].length, 1);
  assert.doesNotMatch(html, /google-analytics|gtag\(|googletagmanager|umami|plausible|facebook\.net|hotjar/i);
  assert.doesNotMatch(html, /localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(html, /<form/i);
});

test("verified official numbers and links are present in the source", () => {
  assert.match(html, /tel:000/);
  assert.match(html, /tel:1800015188/);
  assert.match(html, /tel:1300792387/);
  assert.match(html, /tel:\+61396079550/);
  assert.match(html, /https:\/\/www\.legalaid\.vic\.gov\.au\/speak-to-us/);
  assert.match(html, /https:\/\/www\.liv\.asn\.au\/referral/);
  assert.match(html, /https:\/\/www\.fclc\.org\.au\/find_a_community_legal_centre/);
  assert.match(html, /https:\/\/justiceconnect\.org\.au\/help\//);
  assert.match(html, /We may earn a commission/);
  assert.match(html, /link to be added once approved/);
});

test("danger yes shows 000 and Safe Steps, then can continue", () => {
  const { dom, fetches, stores, errors } = load();
  const win = dom.window;
  click(win, "[data-danger]", "Yes, someone is in danger");
  const em = win.document.getElementById("emergency");
  assert.equal(em.hidden, false);
  assert.ok(em.textContent.includes("000"));
  assert.ok(em.querySelector('a[href="tel:000"]'));
  assert.ok(em.querySelector('a[href="tel:1800015188"]'));
  assert.ok(em.textContent.includes("1800 015 188"));
  click(win, "#continue-after-danger");
  assert.equal(win.document.getElementById("step-location").hidden, false);
  assert.equal(fetches.length, 0);
  assert.equal(stores.local, 0);
  assert.equal(stores.session, 0);
  assert.equal(errors.length, 0);
  win.close();
});

test("non-Victoria path says not yet covered and offers 000", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { location: "Somewhere else" });
  const nc = win.document.getElementById("not-covered");
  assert.equal(nc.hidden, false);
  assert.match(nc.textContent, /Not yet covered/);
  assert.ok(nc.querySelector('a[href="tel:000"]'));
  assert.equal(win.document.getElementById("results").hidden, true);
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
  test(`category "${label}" routes to the expected lawyer type and official services`, () => {
    const { dom, fetches, stores } = load();
    const win = dom.window;
    goToResults(win, { category: label, roles: ["Someone else"] });
    const res = win.document.getElementById("results");
    assert.equal(res.hidden, false, "results visible");
    const type = win.document.getElementById("lawyer-type").textContent;
    assert.match(type, re);
    assert.ok(res.querySelector('a[href="tel:1300792387"]'), "VLA phone");
    assert.ok(res.querySelector('a[href="tel:+61396079550"]'), "LIV phone");
    assert.ok(res.querySelector('a[href="https://www.legalaid.vic.gov.au/speak-to-us"]'));
    assert.ok(res.querySelector('a[href="https://www.liv.asn.au/referral"]'));
    assert.ok(res.querySelector('a[href="https://www.fclc.org.au/find_a_community_legal_centre"]'));
    assert.ok(res.querySelector('a[href="https://justiceconnect.org.au/help/"]'));
    assert.match(res.textContent, /not legal advice/i);
    assert.match(res.textContent, /We may earn a commission/);
    assert.ok(res.querySelector("#aff-lawpath"));
    assert.ok(res.querySelector("#aff-lawdepot"));
    assert.ok(!res.querySelector("#aff-lawpath a, #aff-lawdepot a"), "no live affiliate href");
    assert.equal(fetches.length, 0);
    assert.equal(stores.local + stores.session, 0);
    win.close();
  });
}

test("family violence result also shows Safe Steps", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { category: "Family or family violence", roles: ["A spouse or ex-partner"] });
  const res = win.document.getElementById("results");
  assert.ok(res.querySelector('a[href="tel:1800015188"]'));
  win.close();
});

test("court date path mentions duty lawyers / Help Before Court", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, {
    category: "Police, charges, traffic or going to court for a criminal matter",
    roles: ["Police"],
    deadline: "Yes",
    courtDate: "2026-12-20"
  });
  assert.match(win.document.getElementById("results").textContent, /Help Before Court|duty lawyers/i);
  win.close();
});

test("optional description is not copied into results and is not transmitted", () => {
  const { dom, fetches } = load();
  const win = dom.window;
  const secret = "SECRET_CASE_TEXT_9f3c_do_not_leak";
  goToResults(win, { desc: secret });
  const res = win.document.getElementById("results");
  assert.doesNotMatch(res.innerHTML, /SECRET_CASE_TEXT_9f3c_do_not_leak/);
  assert.equal(win.document.getElementById("desc").value, secret);
  assert.equal(fetches.length, 0);
  win.close();
});

test("language toggle changes visible English into Traditional Chinese and Spanish", () => {
  const { dom } = load();
  const win = dom.window;
  const h1 = win.document.querySelector("h1");
  assert.equal(h1.textContent, "Find legal help in Victoria");
  click(win, ".langs button", "繁體中文");
  assert.equal(h1.textContent, "在維多利亞州尋找法律協助");
  assert.equal(win.document.documentElement.lang, "zh-Hant");
  click(win, ".langs button", "Español");
  assert.equal(h1.textContent, "Encontrar ayuda legal en Victoria");
  assert.equal(win.document.documentElement.lang, "es");
  win.close();
});

test("back and start over work", () => {
  const { dom } = load();
  const win = dom.window;
  click(win, "[data-danger]", "No");
  click(win, "[data-loc]", "Victoria, Australia");
  assert.equal(win.document.getElementById("step-category").hidden, false);
  click(win, "#step-category [data-back]");
  assert.equal(win.document.getElementById("step-location").hidden, false);
  click(win, "[data-loc]", "Somewhere else");
  click(win, "#start-over-other");
  assert.equal(win.document.getElementById("step-danger").hidden, false);
  win.close();
});

test("interpreter path still reaches results", () => {
  const { dom } = load();
  const win = dom.window;
  goToResults(win, { callLang: "I would like an interpreter" });
  assert.match(win.document.getElementById("results").textContent, /free interpreter/i);
  win.close();
});
