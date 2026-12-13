#!/usr/bin/env bash
# One-command deploy of the legal-nav API Worker (Cloudflare free tier). Safe to run again: every step checks first.
#   export CLOUDFLARE_API_TOKEN=...   (token scopes: Workers Scripts:Edit, D1:Edit, Workers KV Storage:Edit, Account Settings:Read)
#   export CLOUDFLARE_ACCOUNT_ID=...  (only needed when the token can see more than one account)
#   ./deploy.sh
# WRANGLER can be set to another command (the tests use a fake one). DRY_RUN=1 prints the plan and changes nothing.
set -euo pipefail
cd "$(dirname "$0")"
WRANGLER="${WRANGLER:-npx --yes wrangler@4}"
DB_NAME="legal-nav"; KV_TITLE="legal-nav-RL"; GEN="wrangler.generated.toml"
if [ "${DRY_RUN:-0}" = "1" ]; then echo "DRY_RUN: would find or create D1 '$DB_NAME' and KV '$KV_TITLE', write $GEN, apply schema.sql, deploy, set LIMITER_SALT if missing"; exit 0; fi
: "${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN first (see the comments at the top of this file)}"

# pick <name fragment> <id key> <alt id key>: read a JSON list on stdin, print the id of the first item whose name/title contains the fragment
pick() { python3 -c "import json,sys; want=sys.argv[1]; d=json.load(sys.stdin); print(next((x.get(sys.argv[2]) or x.get(sys.argv[3]) or '' for x in d if want in (x.get('name') or x.get('title') or '')), ''))" "$@"; }

DB_ID="$($WRANGLER d1 list --json | pick "$DB_NAME" uuid id)"
if [ -z "$DB_ID" ]; then $WRANGLER d1 create "$DB_NAME" >/dev/null; DB_ID="$($WRANGLER d1 list --json | pick "$DB_NAME" uuid id)"; fi
[ -n "$DB_ID" ] || { echo "Could not find or create D1 database $DB_NAME" >&2; exit 1; }

KV_ID="$($WRANGLER kv namespace list | pick "$KV_TITLE" id id)"
if [ -z "$KV_ID" ]; then $WRANGLER kv namespace create "$KV_TITLE" >/dev/null; KV_ID="$($WRANGLER kv namespace list | pick "$KV_TITLE" id id)"; fi
[ -n "$KV_ID" ] || { echo "Could not find or create KV namespace $KV_TITLE" >&2; exit 1; }

sed -e "s/REPLACE_D1_ID/$DB_ID/" -e "s/REPLACE_KV_ID/$KV_ID/" wrangler.toml > "$GEN"
$WRANGLER d1 execute "$DB_NAME" --remote --file=schema.sql -c "$GEN"          # CREATE TABLE IF NOT EXISTS: safe to repeat
OUT="$($WRANGLER deploy -c "$GEN" 2>&1)"; echo "$OUT"
if ! $WRANGLER secret list -c "$GEN" 2>/dev/null | grep -q '"LIMITER_SALT"'; then
  python3 -c "import secrets; print(secrets.token_hex(32))" | $WRANGLER secret put LIMITER_SALT -c "$GEN"   # random, never printed, never stored in git
fi
URL="$(echo "$OUT" | grep -o 'https://[A-Za-z0-9.-]*workers.dev' | head -1 || true)"
echo
echo "Deployed. Worker URL: ${URL:-see the output above}"
echo "Next: put that URL in config.js as reviewsApi, add it to connect-src in the CSP of index.html, bump the service worker cache, push."
[ -z "$URL" ] || echo "Smoke test: curl -s $URL/api/listings   (expect {\"listings\":[]})"
