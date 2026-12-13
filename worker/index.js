// Cloudflare Worker (free tier) with D1 + KV. NOT DEPLOYED YET: it needs a Cloudflare account (see worker/README.md, one command: ./deploy.sh).
// Endpoints accept only JSON with fixed fields. IP addresses are never stored: the limiter keeps a salted daily hash for 24 hours in KV.
import { validateReview, validateListing, summarise, limiterKey } from "./rules.js";
export const MAX_BODY = 8192;   // bytes; every valid request is far smaller
const JSON_H = { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", "vary": "Origin" };
const ok = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: JSON_H });
async function dailySecret(env) { const day = new Date().toISOString().slice(0, 10); return `${env.LIMITER_SALT}|${day}`; }   // rotates daily so hashes cannot be linked across days
// Read a JSON body with a hard size cap. Returns {body} or {status, error}.
async function readJson(req) {
  if (!(req.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) return { status: 415, error: "content_type" };
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY) return { status: 413, error: "too_large" };
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return { status: 413, error: "too_large" };
  try { return { body: JSON.parse(text) }; } catch { return { status: 400, error: "json" }; }
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("origin");
    if (!env.ALLOWED_ORIGIN || !env.LIMITER_SALT) return ok({ error: "not_configured" }, 500);   // never run with an empty salt: every visitor would share one rate-limit key
    if (origin && origin !== env.ALLOWED_ORIGIN) return ok({ error: "origin" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": env.ALLOWED_ORIGIN, "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", "vary": "Origin" } });
    const cors = { ...JSON_H, "access-control-allow-origin": env.ALLOWED_ORIGIN };
    const reply = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
    const isWrite = req.method === "POST";
    if (isWrite && origin !== env.ALLOWED_ORIGIN) return reply({ error: "origin" }, 403);     // writes only from the site itself (browsers always send Origin on cross-site POST)
    try {
      if (req.method === "GET" && url.pathname === "/api/listings") {
        const rows = (await env.DB.prepare("SELECT id,name,firm,areas,languages,suburb,postcode,phone,website,verified_on FROM listings WHERE status='approved' AND verified_on IS NOT NULL").all()).results;
        return reply({ listings: rows });
      }
      const m = url.pathname.match(/^\/api\/reviews\/([a-z0-9-]{3,60})$/);
      if (req.method === "GET" && m) {
        const rows = (await env.DB.prepare("SELECT easy_to_contact,responded,clear_explanation,comment,status,created_on FROM reviews WHERE listing_id=? AND status='approved' ORDER BY id DESC LIMIT 50").bind(m[1]).all()).results;
        return reply({ summary: summarise(rows), reviews: rows.map((r) => ({ comment: r.comment, on: r.created_on })) });
      }
      if (isWrite && url.pathname === "/api/reviews") {
        const j = await readJson(req); if (!j.body) return reply({ error: j.error }, j.status);
        const v = validateReview(j.body); if (!v.ok) return reply({ errors: v.errors }, 422);
        const r = v.review;
        const exists = await env.DB.prepare("SELECT 1 AS x FROM listings WHERE id=? AND status='approved'").bind(r.listing_id).first();
        if (!exists) return reply({ error: "listing_not_found" }, 404);
        const key = await limiterKey(await dailySecret(env), req.headers.get("cf-connecting-ip") || "", r.listing_id);
        if (await env.RL.get(key)) return reply({ error: "one_review_per_day" }, 429);
        await env.RL.put(key, "1", { expirationTtl: 86400 });                             // hash only, auto-deleted after 24h
        await env.DB.prepare("INSERT INTO reviews (listing_id,easy_to_contact,responded,clear_explanation,comment,pii_removed,status,created_on) VALUES (?,?,?,?,?,?,'pending',date('now'))")
          .bind(r.listing_id, r.easy_to_contact, r.responded, r.clear_explanation, r.comment, JSON.stringify(r.piiRemoved)).run();
        return reply({ ok: true, message: "pending_moderation" }, 202);
      }
      if (isWrite && url.pathname === "/api/listings") {
        const j = await readJson(req); if (!j.body) return reply({ error: j.error }, j.status);
        const v = validateListing(j.body); if (!v.ok) return reply({ errors: v.errors }, 422);
        const key = await limiterKey(await dailySecret(env), req.headers.get("cf-connecting-ip") || "", "listing");
        if (await env.RL.get(key)) return reply({ error: "slow_down" }, 429);
        await env.RL.put(key, "1", { expirationTtl: 3600 });
        const l = v.listing, id = (l.firm + "-" + l.suburb).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) + "-" + l.abn.slice(-4);
        const dup = await env.DB.prepare("SELECT 1 AS x FROM listings WHERE id=?").bind(id).first();
        if (dup) return reply({ error: "already_listed" }, 409);
        await env.DB.prepare("INSERT INTO listings (id,name,firm,cert_no,abn,areas,languages,suburb,postcode,phone,email,website,status,checks,created_on) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,date('now'))")
          .bind(id, l.name, l.firm, l.cert_no, l.abn, JSON.stringify(l.areas), JSON.stringify(l.languages), l.suburb, l.postcode, l.phone, l.email || null, l.website || null, "pending_checks", JSON.stringify(l.checks)).run();
        return reply({ ok: true, id, message: "pending_checks_and_moderation" }, 202);
      }
      return reply({ error: "not_found" }, 404);
    } catch {
      return reply({ error: "server" }, 500);     // no error text is returned: it could contain request data
    }
  }
};
