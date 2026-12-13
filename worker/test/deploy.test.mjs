import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const WORKER_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (env) => spawnSync("bash", [join(WORKER_DIR, "deploy.sh")], { env: { PATH: process.env.PATH, ...env }, encoding: "utf8" });

test("DRY_RUN prints the plan and touches nothing (no token needed)", () => {
  const r = run({ DRY_RUN: "1" });
  assert.equal(r.status, 0); assert.match(r.stdout, /DRY_RUN/);
});
test("without CLOUDFLARE_API_TOKEN it stops with a clear message", () => {
  const r = run({ WRANGLER: "/bin/false" });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /CLOUDFLARE_API_TOKEN/);
});
test("with a fake wrangler: creates D1 + KV once, writes real ids, applies schema, deploys, creates the salt secret", () => {
  const dir = mkdtempSync(join(tmpdir(), "lnw-"));
  const state = join(dir, "state"), calls = join(dir, "calls.log"), fake = join(dir, "wrangler");
  writeFileSync(fake, [
    "#!/usr/bin/env bash",
    'echo "$*" >> "' + calls + '"',
    'S="' + state + '"; mkdir -p "$S"',
    'case "$1 $2" in',
    '  "d1 list") if [ -f "$S/d1" ]; then echo \'[{"uuid":"d1-uuid-1234","name":"legal-nav"}]\'; else echo "[]"; fi;;',
    '  "d1 create") touch "$S/d1";;',
    '  "kv namespace") case "$3" in list) if [ -f "$S/kv" ]; then echo \'[{"id":"kv-id-5678","title":"legal-nav-RL"}]\'; else echo "[]"; fi;; create) touch "$S/kv";; esac;;',
    '  "d1 execute") :;;',
    '  "secret list") if [ -f "$S/salt" ]; then echo \'[{"name":"LIMITER_SALT","type":"secret_text"}]\'; else echo "[]"; fi;;',
    '  "secret put") cat > "$S/salt";;',
    'esac',
    'if [ "$1" = "deploy" ]; then echo "Deployed legal-nav-api https://legal-nav-api.example.workers.dev"; fi',
  ].join("\n") + "\n");
  chmodSync(fake, 0o755);
  try {
    const env = { WRANGLER: fake, CLOUDFLARE_API_TOKEN: "fake" };
    const r1 = run(env); assert.equal(r1.status, 0, r1.stderr + r1.stdout);
    const gen = readFileSync(join(WORKER_DIR, "wrangler.generated.toml"), "utf8");
    assert.match(gen, /database_id = "d1-uuid-1234"/); assert.match(gen, /id = "kv-id-5678"/); assert.doesNotMatch(gen, /REPLACE_/);
    assert.match(r1.stdout, /Worker URL: https:\/\/legal-nav-api\.example\.workers\.dev/);
    const salt = readFileSync(join(state, "salt"), "utf8").trim(); assert.match(salt, /^[0-9a-f]{64}$/); assert.doesNotMatch(r1.stdout + r1.stderr, new RegExp(salt));
    // second run: nothing is created again, salt is kept
    const before = readFileSync(calls, "utf8");
    const r2 = run(env); assert.equal(r2.status, 0, r2.stderr);
    const second = readFileSync(calls, "utf8").slice(before.length);
    assert.doesNotMatch(second, /d1 create|kv namespace create|secret put/);
    assert.match(second, /deploy -c wrangler\.generated\.toml/);
    assert.equal(readFileSync(join(state, "salt"), "utf8").trim(), salt);
  } finally {
    rmSync(dir, { recursive: true, force: true }); const g = join(WORKER_DIR, "wrangler.generated.toml"); if (existsSync(g)) rmSync(g);
  }
});
test("wrangler.toml ships placeholders only (no real ids committed) and the allowed origin has no path", () => {
  const t = readFileSync(join(WORKER_DIR, "wrangler.toml"), "utf8");
  assert.match(t, /REPLACE_D1_ID/); assert.match(t, /REPLACE_KV_ID/);
  assert.match(t, /ALLOWED_ORIGIN = "https:\/\/kkkkkkooo999-cyber\.github\.io"/);
  assert.match(t, /binding = "DB"/); assert.match(t, /binding = "RL"/);
});
