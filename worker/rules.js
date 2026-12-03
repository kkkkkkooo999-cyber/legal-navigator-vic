// Business rules for lawyer self-listing and reviews. Pure and tested; the Worker (index.js) only does I/O.
import { scrub, MAX_COMMENT } from "./pii.js";
export const RATING_KEYS = ["easy_to_contact", "responded", "clear_explanation"];   // 1-5 each
export const MIN_REVIEWS_TO_SHOW_AVERAGE = 5;
export const AREAS = ["family", "crime", "housing", "work", "money", "gov", "migration", "injury", "older", "wills"];
export const LANGS_MAX = 8;

export function validateReview(body) {
  const err = [];
  if (!body || typeof body !== "object") return { ok: false, errors: ["bad_body"] };
  const allowed = new Set(["listing_id", "easy_to_contact", "responded", "clear_explanation", "comment", "confirm_client"]);
  for (const k of Object.keys(body)) if (!allowed.has(k)) err.push("unknown_field:" + k);   // nothing else is accepted, so no accidental PII fields
  if (!/^[a-z0-9-]{3,60}$/.test(String(body.listing_id || ""))) err.push("listing_id");
  for (const k of RATING_KEYS) if (!Number.isInteger(body[k]) || body[k] < 1 || body[k] > 5) err.push(k);
  if (body.confirm_client !== true) err.push("confirm_client");                      // "I contacted or used this lawyer" tick box
  let comment = null, scrubbed = null;
  if (body.comment != null && String(body.comment).trim() !== "") {
    if (String(body.comment).length > MAX_COMMENT) err.push("comment_too_long");
    else { scrubbed = scrub(body.comment); comment = scrubbed.text; }
  }
  if (err.length) return { ok: false, errors: err };
  return { ok: true, review: { listing_id: body.listing_id, easy_to_contact: body.easy_to_contact, responded: body.responded, clear_explanation: body.clear_explanation, comment, piiRemoved: scrubbed ? scrubbed.removed : [], status: "pending" } };
}

export function summarise(reviews) {
  const approved = reviews.filter((r) => r.status === "approved");
  if (approved.length < MIN_REVIEWS_TO_SHOW_AVERAGE) return { count: approved.length, showAverage: false };   // no average below 5 reviews (owner rule)
  const avg = (k) => Math.round((approved.reduce((s, r) => s + r[k], 0) / approved.length) * 10) / 10;
  return { count: approved.length, showAverage: true, averages: Object.fromEntries(RATING_KEYS.map((k) => [k, avg(k)])) };
}

// Rate limit without storing the IP: the Worker hashes (daily-rotating secret + IP + listing) and keeps only the hash with a 24h expiry.
export async function limiterKey(secretForToday, ip, listingId) {
  const data = new TextEncoder().encode(`${secretForToday}|${ip}|${listingId}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return "rl:" + [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function validateListing(body) {
  const err = [];
  if (!body || typeof body !== "object") return { ok: false, errors: ["bad_body"] };
  const allowed = new Set(["name", "firm", "cert_no", "abn", "areas", "languages", "suburb", "postcode", "phone", "email", "website", "consent_public"]);
  for (const k of Object.keys(body)) if (!allowed.has(k)) err.push("unknown_field:" + k);
  const s = (k, max) => typeof body[k] === "string" && body[k].trim().length > 0 && body[k].length <= max;
  if (!s("name", 120)) err.push("name"); if (!s("firm", 160)) err.push("firm");
  if (!/^[A-Za-z0-9\-/ ]{3,20}$/.test(String(body.cert_no || ""))) err.push("cert_no");
  const abn = String(body.abn || "").replace(/\s/g, "");
  if (!/^\d{11}$/.test(abn) || !abnChecksumOk(abn)) err.push("abn");
  if (!Array.isArray(body.areas) || !body.areas.length || body.areas.some((a) => !AREAS.includes(a))) err.push("areas");
  if (!Array.isArray(body.languages) || body.languages.length > LANGS_MAX || body.languages.some((l) => !/^[A-Za-z' -]{2,30}$/.test(l))) err.push("languages");
  if (!s("suburb", 60)) err.push("suburb"); if (!/^3\d{3}$|^8\d{3}$/.test(String(body.postcode || ""))) err.push("postcode");
  if (!/^[0-9 +()-]{8,20}$/.test(String(body.phone || ""))) err.push("phone");
  if (body.email != null && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) err.push("email");
  if (body.website != null && !/^https:\/\/[^\s]+$/.test(body.website)) err.push("website");
  if (body.consent_public !== true) err.push("consent_public");                       // lawyer agrees the business details are published
  if (err.length) return { ok: false, errors: err };
  return { ok: true, listing: { ...body, abn, status: "pending_checks", checks: { abn: "todo", vlsbc_certificate: "manual", discipline: "manual", website_phone: "todo" } } };
}
// ABN checksum (ATO algorithm): subtract 1 from the first digit, weight, sum divisible by 89.
export function abnChecksumOk(abn) {
  const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]; const d = abn.split("").map(Number); d[0] -= 1;
  return d.reduce((s, x, i) => s + x * w[i], 0) % 89 === 0;
}
// A listing is shown only when every check passed AND a moderator approved. 'verified' badge means those checks passed on the stated date.
export function isPublishable(l) {
  return l.status === "approved" && l.checks.abn === "active" && l.checks.vlsbc_certificate === "current" && l.checks.discipline === "none_serious" && l.checks.website_phone === "ok";
}
