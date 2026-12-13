// SEO / social sharing: canonical, Open Graph, Twitter Card, honest JSON-LD, sitemap, robots, share image. No browser needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/";
const PAGES = { "index.html": BASE, "about.html": BASE + "about.html", "privacy.html": BASE + "privacy.html", "sources.html": BASE + "sources.html" };
const read = (f) => readFileSync(join(ROOT, f), "utf8");
const meta = (h, attr, name) => { const m = h.match(new RegExp("<meta " + attr + '="' + name + '" content="([^"]*)"')); return m && m[1]; };
const ldOf = (h) => { const m = h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []; return m.map((s) => JSON.parse(s.replace(/^<script[^>]*>|<\/script>$/g, ""))); };

for (const [file, url] of Object.entries(PAGES)) {
  test(file + ": exact canonical, full Open Graph and Twitter Card", () => {
    const h = read(file);
    assert.equal((h.match(/<link rel="canonical"/g) || []).length, 1);
    assert.ok(h.includes('<link rel="canonical" href="' + url + '">'), "canonical " + url);
    assert.equal(meta(h, "property", "og:url"), url);
    for (const k of ["og:title", "og:description", "og:type", "og:site_name", "og:locale", "og:image", "og:image:width", "og:image:height", "og:image:alt"]) assert.ok(meta(h, "property", k), k);
    assert.equal(meta(h, "property", "og:image"), BASE + "assets/og-share.png");
    assert.equal(meta(h, "property", "og:image:width"), "1200"); assert.equal(meta(h, "property", "og:image:height"), "630");
    assert.equal(meta(h, "property", "og:locale"), "en_AU");
    assert.equal(meta(h, "name", "twitter:card"), "summary_large_image");
    for (const k of ["twitter:title", "twitter:description", "twitter:image"]) assert.ok(meta(h, "name", k), k);
    assert.ok(meta(h, "property", "og:description").length <= 200);
  });
  test(file + ": JSON-LD parses, is honest (no ratings, reviews or legal-advice claims)", () => {
    const h = read(file); const lds = ldOf(h); assert.equal(lds.length, 1);
    const txt = JSON.stringify(lds[0]);
    assert.doesNotMatch(txt, /aggregateRating|"review"|ratingValue|reviewCount|LegalService|Attorney|Lawyer"|legalName/i);
    assert.doesNotMatch(txt, /endorse|government (service|body|agency)|approved by|accredited/i);
    if (file === "index.html") {
      assert.equal(lds[0]["@type"], "WebApplication"); assert.equal(lds[0].url, BASE); assert.equal(lds[0].isAccessibleForFree, true);
      assert.equal(lds[0].offers.price, "0"); assert.equal(lds[0].inLanguage.length, 39);
      assert.match(lds[0].description, /Not legal advice/);
    } else {
      const types = lds[0]["@graph"].map((x) => x["@type"]); assert.deepEqual(types, ["WebPage", "BreadcrumbList"]);
      assert.equal(lds[0]["@graph"][0].url, url);
      assert.deepEqual(lds[0]["@graph"][1].itemListElement.map((x) => x.item), [BASE, url]);
    }
  });
}
test("index.html CSP still blocks inline scripts (JSON-LD is data, not script)", () => {
  const h = read("index.html"); assert.match(h, /script-src 'self'/); assert.doesNotMatch(h, /unsafe-inline/);
  assert.doesNotMatch(h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ""), /<script(?![^>]*\bsrc=)[^>]*>/, "no other inline script");
});
test("sitemap.xml lists exactly the four pages with valid lastmod dates; robots.txt names it", () => {
  const x = read("sitemap.xml");
  const locs = [...x.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)];
  assert.deepEqual(locs.map((m) => m[1]), Object.values(PAGES));
  for (const m of locs) { assert.match(m[2], /^\d{4}-\d{2}-\d{2}$/); assert.ok(!Number.isNaN(Date.parse(m[2]))); assert.ok(Date.parse(m[2]) <= Date.now() + 86400000, "lastmod not in the future"); }
  const rb = read("robots.txt"); assert.match(rb, /^User-agent: \*$/m); assert.match(rb, /^Allow: \/$/m); assert.ok(rb.includes("Sitemap: " + BASE + "sitemap.xml")); assert.doesNotMatch(rb, /Disallow: \/\s*$/m);
});
test("assets/og-share.png is a 1200x630 PNG under 300 KB", () => {
  const b = readFileSync(join(ROOT, "assets/og-share.png"));
  assert.equal(b.subarray(1, 4).toString(), "PNG"); assert.equal(b.readUInt32BE(16), 1200); assert.equal(b.readUInt32BE(20), 630); assert.ok(b.length < 300000, b.length + " bytes");
});
test("Quick exit is translated in every non-English language", () => {
  const d = JSON.parse(read("data/i18n.json"));
  const still = d.languages.map((l) => l.code).filter((c) => c !== "en" && d.strings[c].quick_exit === "Quick exit");
  assert.deepEqual(still, [], "still English: " + still.join(","));
});
