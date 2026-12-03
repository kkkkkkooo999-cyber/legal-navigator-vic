import { test } from "node:test";
import assert from "node:assert/strict";
import { scrub } from "../pii.js";
import { validateReview, validateListing, summarise, limiterKey, abnChecksumOk, isPublishable } from "../rules.js";

test("PII filter strips emails, phones, URLs, long numbers, addresses and names", () => {
  const cases = [
    ["Email me at jo.smith@example.com please", /email removed/],
    ["Call 0412 345 678 or (03) 9123 4567", /phone removed/],
    ["See www.myfirm.com.au/jane", /url removed/],
    ["my case number 123456789", /longnumber removed/],
    ["He is at 12 Smith Street", /address removed/],
    ["Mr Anderson was rude", /name removed/],
    ["I spoke with Jane Citizen about it", /name removed/],
    ["Call me on +61 3 9123 4567", /phone removed/],
    ["jo(at)example(dot)com", /email removed/],
  ];
  for (const [input, expect] of cases) { const r = scrub(input); assert.match(r.text, expect, input); assert.ok(r.changed, input); }
  const clean = scrub("They answered fast and explained things clearly."); assert.equal(clean.changed, false);
  assert.equal(scrub("Victoria Legal Aid was helpful").changed, false);
});
test("review: only the fixed fields, ratings 1-5, comment max 280, client tick box", () => {
  const base = { listing_id: "abc-firm-1234", easy_to_contact: 5, responded: 4, clear_explanation: 3, confirm_client: true };
  assert.equal(validateReview(base).ok, true);
  assert.deepEqual(validateReview({ ...base, email: "a@b.co" }).errors, ["unknown_field:email"]);
  assert.deepEqual(validateReview({ ...base, name: "x" }).errors, ["unknown_field:name"]);
  assert.ok(validateReview({ ...base, responded: 6 }).errors.includes("responded"));
  assert.ok(validateReview({ ...base, comment: "x".repeat(281) }).errors.includes("comment_too_long"));
  assert.ok(validateReview({ ...base, confirm_client: false }).errors.includes("confirm_client"));
  const r = validateReview({ ...base, comment: "Great, call 0412 345 678" }); assert.equal(r.ok, true); assert.doesNotMatch(r.review.comment, /0412/); assert.equal(r.review.status, "pending");
});
test("no average until 5 approved reviews; pending/rejected never counted", () => {
  const mk = (n, status = "approved") => Array.from({ length: n }, () => ({ easy_to_contact: 5, responded: 3, clear_explanation: 4, status }));
  assert.deepEqual(summarise(mk(4)), { count: 4, showAverage: false });
  const s = summarise(mk(5)); assert.equal(s.showAverage, true); assert.deepEqual(s.averages, { easy_to_contact: 5, responded: 3, clear_explanation: 4 });
  assert.equal(summarise([...mk(4), ...mk(3, "pending")]).showAverage, false);
});
test("limiter key is a salted hash: differs by day/IP/listing, contains no IP", async () => {
  const a = await limiterKey("salt|2026-12-03", "203.0.113.9", "x"); const b = await limiterKey("salt|2026-12-04", "203.0.113.9", "x"); const c = await limiterKey("salt|2026-12-03", "203.0.113.10", "x");
  assert.notEqual(a, b); assert.notEqual(a, c); assert.doesNotMatch(a, /203|113/); assert.equal(a, await limiterKey("salt|2026-12-03", "203.0.113.9", "x"));
});
test("lawyer listing: required fields, ABN checksum, consent; unverified listing is never publishable", () => {
  assert.equal(abnChecksumOk("42335622126"), true);   // Victoria Legal Aid
  assert.equal(abnChecksumOk("42335622127"), false);
  const good = { name: "A Lawyer", firm: "Firm Pty Ltd", cert_no: "12345", abn: "42 335 622 126", areas: ["family"], languages: ["Greek"], suburb: "Preston", postcode: "3072", phone: "03 9000 0000", consent_public: true };
  const v = validateListing(good); assert.equal(v.ok, true); assert.equal(v.listing.status, "pending_checks");
  assert.ok(validateListing({ ...good, consent_public: false }).errors.includes("consent_public"));
  assert.ok(validateListing({ ...good, abn: "11111111111" }).errors.includes("abn"));
  assert.ok(validateListing({ ...good, areas: ["tax"] }).errors.includes("areas"));
  assert.equal(isPublishable({ ...v.listing, status: "approved" }), false, "approved but checks not done");
  assert.equal(isPublishable({ status: "approved", checks: { abn: "active", vlsbc_certificate: "current", discipline: "none_serious", website_phone: "ok" } }), true);
  assert.equal(isPublishable({ status: "approved", checks: { abn: "cancelled", vlsbc_certificate: "current", discipline: "none_serious", website_phone: "ok" } }), false);
});
