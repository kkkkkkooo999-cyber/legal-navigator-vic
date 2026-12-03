// Cloudflare Worker (free tier) with D1 + KV. NOT DEPLOYED YET: it needs a Cloudflare account created in a browser.
// Endpoints accept only JSON with fixed fields. IP addresses are never stored: the limiter keeps a salted daily hash for 24 hours in KV.
import { validateReview, validateListing, summarise, limiterKey } from "./rules.js";
const JSON_H = { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const ok = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: JSON_H });
async function dailySecret(env) { const day = new Date().toISOString().slice(0, 10); return `${env.LIMITER_SALT}|${day}`; }   // rotates daily so hashes cannot be linked across days
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("origin");
    if (origin && origin !== env.ALLOWED_ORIGIN) return ok({ error: "origin" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": env.ALLOWED_ORIGIN, "access-control-allow-methods": "GET,POST", "access-control-allow-headers": "content-type" } });
    const cors = { ...JSON_H, "access-control-allow-origin": env.ALLOWED_ORIGIN };
    const reply = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cors });
    if (req.method === "GET" && url.pathname === "/api/listings") {
      const rows = (await env.DB.prepare("SELECT id,name,firm,areas,languages,suburb,postcode,phone,website,verified_on FROM listings WHERE status='approved'").all()).results;
      return reply({ listings: rows });
    }
    const m = url.pathname.match(/^\/api\/reviews\/([a-z0-9-]{3,60})$/);
    if (req.method === "GET" && m) {
      const rows = (await env.DB.prepare("SELECT easy_to_contact,responded,clear_explanation,comment,status,created_on FROM reviews WHERE listing_id=? AND status='approved' ORDER BY id DESC LIMIT 50").bind(m[1]).all()).results;
      return reply({ summary: summarise(rows), reviews: rows.map((r) => ({ comment: r.comment, on: r.created_on })) });
    }
    if (req.method === "POST" && url.pathname === "/api/reviews") {
      let body; try { body = await req.json(); } catch { return reply({ error: "json" }, 400); }
      const v = validateReview(body); if (!v.ok) return reply({ errors: v.errors }, 422);
      const key = await limiterKey(await dailySecret(env), req.headers.get("cf-connecting-ip") || "", v.review.listing_id);
      if (await env.RL.get(key)) return reply({ error: "one_review_per_day" }, 429);
      await env.RL.put(key, "1", { expirationTtl: 86400 });                             // hash only, auto-deleted after 24h
      const r = v.review;
      await env.DB.prepare("INSERT INTO reviews (listing_id,easy_to_contact,responded,clear_explanation,comment,pii_removed,status,created_on) VALUES (?,?,?,?,?,?,'pending',date('now'))")
        .bind(r.listing_id, r.easy_to_contact, r.responded, r.clear_explanation, r.comment, JSON.stringify(r.piiRemoved)).run();
      return reply({ ok: true, message: "pending_moderation" }, 202);
    }
    if (req.method === "POST" && url.pathname === "/api/listings") {
      let body; try { body = await req.json(); } catch { return reply({ error: "json" }, 400); }
      const v = validateListing(body); if (!v.ok) return reply({ errors: v.errors }, 422);
      const key = await limiterKey(await dailySecret(env), req.headers.get("cf-connecting-ip") || "", "listing");
      if (await env.RL.get(key)) return reply({ error: "slow_down" }, 429);
      await env.RL.put(key, "1", { expirationTtl: 3600 });
      const l = v.listing, id = (l.firm + "-" + l.suburb).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) + "-" + l.abn.slice(-4);
      await env.DB.prepare("INSERT INTO listings (id,name,firm,cert_no,abn,areas,languages,suburb,postcode,phone,email,website,status,checks,created_on) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,date('now'))")
        .bind(id, l.name, l.firm, l.cert_no, l.abn, JSON.stringify(l.areas), JSON.stringify(l.languages), l.suburb, l.postcode, l.phone, l.email || null, l.website || null, "pending_checks", JSON.stringify(l.checks)).run();
      return reply({ ok: true, id, message: "pending_checks_and_moderation" }, 202);
    }
    return reply({ error: "not_found" }, 404);
  }
};
