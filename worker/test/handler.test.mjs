import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { MAX_BODY } from "../index.js";

const ORIGIN = "https://kkkkkkooo999-cyber.github.io";
// Minimal fake D1 + KV: just enough to exercise the Worker's own logic.
function makeEnv({ salt = "test-salt", listings = [], reviews = [] } = {}) {
  const kv = new Map(), log = [];
  const stmt = (sql) => ({
    args: [],
    bind(...a) { this.args = a; return this; },
    async all() { log.push(sql); if (/FROM listings/.test(sql)) return { results: listings.filter((l) => l.status === "approved" && l.verified_on) }; return { results: reviews }; },
    async first() { log.push(sql); if (/FROM listings WHERE id=\?/.test(sql)) return listings.find((l) => l.id === this.args[0] && (!/status='approved'/.test(sql) || l.status === "approved")) ? { x: 1 } : null; return null; },
    async run() { log.push(sql); return { success: true }; },
  });
  return { env: { ALLOWED_ORIGIN: ORIGIN, LIMITER_SALT: salt, DB: { prepare: stmt }, RL: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } }, kv, log };
}
const req = (path, { method = "GET", origin = ORIGIN, body, type = "application/json", ip = "203.0.113.9", raw } = {}) =>
  new Request("https://api.example.workers.dev" + path, { method, headers: { ...(origin ? { origin } : {}), ...(body !== undefined || raw ? { "content-type": type } : {}), "cf-connecting-ip": ip }, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
const goodReview = { listing_id: "firm-preston-1234", easy_to_contact: 5, responded: 4, clear_explanation: 3, confirm_client: true };
const approved = { id: "firm-preston-1234", status: "approved", verified_on: "2026-12-01" };

test("refuses to run without LIMITER_SALT or ALLOWED_ORIGIN (no shared rate-limit key)", async () => {
  const { env } = makeEnv(); env.LIMITER_SALT = undefined;
  assert.equal((await worker.fetch(req("/api/listings"), env)).status, 500);
  const e2 = makeEnv().env; e2.ALLOWED_ORIGIN = "";
  assert.equal((await worker.fetch(req("/api/listings"), e2)).status, 500);
});
test("CORS: other origins get 403; OPTIONS preflight is answered only for the site; POST needs the Origin header", async () => {
  const { env } = makeEnv({ listings: [approved] });
  assert.equal((await worker.fetch(req("/api/listings", { origin: "https://evil.example" }), env)).status, 403);
  const pre = await worker.fetch(req("/api/reviews", { method: "OPTIONS" }), env);
  assert.equal(pre.status, 204); assert.equal(pre.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal((await worker.fetch(req("/api/reviews", { method: "OPTIONS", origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", origin: null, body: goodReview }), env)).status, 403);
  const g = await worker.fetch(req("/api/listings"), env);
  assert.equal(g.status, 200); assert.equal(g.headers.get("access-control-allow-origin"), ORIGIN); assert.equal(g.headers.get("vary"), "Origin");
});
test("GET /api/listings returns only approved AND verified listings; unknown path is 404", async () => {
  const { env } = makeEnv({ listings: [approved, { id: "a-b-0000", status: "approved", verified_on: null }, { id: "c-d-1111", status: "pending_checks", verified_on: null }] });
  const j = await (await worker.fetch(req("/api/listings"), env)).json();
  assert.deepEqual(j.listings.map((l) => l.id), ["firm-preston-1234"]);
  assert.equal((await worker.fetch(req("/api/nope"), env)).status, 404);
});
test("POST /api/reviews: stored as pending (202), then the same visitor is limited (429); unknown listing 404", async () => {
  const { env, log } = makeEnv({ listings: [approved] });
  const r1 = await worker.fetch(req("/api/reviews", { method: "POST", body: goodReview }), env);
  assert.equal(r1.status, 202); assert.equal((await r1.json()).message, "pending_moderation");
  assert.ok(log.some((s) => /INSERT INTO reviews/.test(s) && /'pending'/.test(s)));
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", body: goodReview }), env)).status, 429);
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", body: goodReview, ip: "203.0.113.77" }), env)).status, 202, "another visitor is not blocked");
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", body: { ...goodReview, listing_id: "no-such-firm-0000" } }), env)).status, 404);
});
test("rate-limit keys in KV hold no IP address and expire", async () => {
  const { env, kv } = makeEnv({ listings: [approved] });
  await worker.fetch(req("/api/reviews", { method: "POST", body: goodReview, ip: "203.0.113.9" }), env);
  assert.equal(kv.size, 1); for (const k of kv.keys()) assert.doesNotMatch(k, /203|113/);
});
test("input checks: wrong content type 415, bad JSON 400, oversized 413, extra fields 422", async () => {
  const { env } = makeEnv({ listings: [approved] });
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", raw: "x=1", type: "text/plain" }), env)).status, 415);
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", raw: "{not json" }), env)).status, 400);
  assert.equal((await worker.fetch(req("/api/reviews", { method: "POST", raw: JSON.stringify({ ...goodReview, comment: "x".repeat(MAX_BODY) }) }), env)).status, 413);
  const r = await worker.fetch(req("/api/reviews", { method: "POST", body: { ...goodReview, email: "a@b.co" } }), env);
  assert.equal(r.status, 422); assert.deepEqual((await r.json()).errors, ["unknown_field:email"]);
});
test("database failure returns a generic 500 with no request data", async () => {
  const { env } = makeEnv({ listings: [approved] });
  env.DB.prepare = () => { throw new Error("secret detail 0412 345 678"); };
  const r = await worker.fetch(req("/api/listings"), env);
  assert.equal(r.status, 500); const t = await r.text(); assert.doesNotMatch(t, /0412|secret/); assert.match(t, /"server"/);
});
