# legal-nav-api (Cloudflare Worker)

Lawyer self-listing and review endpoints. **Not deployed.** The site works without it (`config.js` has `reviewsApi: null`, so no review or listing UI is shown). Design and rules: `../docs/LAWYER-LISTING-AND-REVIEWS.md`.

## Deploy (one command, free tier, no card)
1. Create a free Cloudflare account (needs a browser and an email address).
2. Create an API token (My Profile > API Tokens > Create Token > Custom) with: Account / Workers Scripts / Edit, Account / D1 / Edit, Account / Workers KV Storage / Edit, Account / Account Settings / Read.
3. `export CLOUDFLARE_API_TOKEN=<token>; ./deploy.sh`

`deploy.sh` finds or creates the D1 database `legal-nav` and the KV namespace `legal-nav-RL`, writes the real ids into `wrangler.generated.toml` (git-ignored), applies `schema.sql`, deploys, and creates the `LIMITER_SALT` secret (random, not printed) if it is missing. Run it again any time: each step checks first. `DRY_RUN=1 ./deploy.sh` shows the plan only.

## After deploying
Put the Worker URL in `../config.js` as `reviewsApi`, add it to `connect-src` in the CSP in `../index.html`, bump the service worker cache, push. The review and listing forms are not built yet (see the design doc).

## Safety rules enforced in code (all tested)
- Origin must equal `ALLOWED_ORIGIN`; POST needs an `Origin` header. Body must be JSON, at most 8 KB, with only the fixed fields.
- The Worker refuses to run (HTTP 500 `not_configured`) when `LIMITER_SALT` is missing, so all visitors can never share one rate-limit key.
- Rate limit: salted SHA-256 of (daily secret, IP, listing) kept in KV for 24 h (listings: 1 h). No IP address is stored anywhere.
- Reviews and listings are stored as `pending`; only moderator-approved listings with a `verified_on` date are returned. No average is shown below 5 approved reviews.
- Errors never echo request data.

## Tests
`node --test worker/test/*.test.mjs` (rules, handler with fake D1/KV, deploy script with a fake wrangler). No Cloudflare account is needed.
