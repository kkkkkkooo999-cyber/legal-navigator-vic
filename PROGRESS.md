# Progress log — Victoria legal navigator overhaul (3 Dec 2026, Asia/Kuala_Lumpur)

## Phase 1 — SHIPPED (this pass)
- [x] Location: bundled postcode/suburb data (3,538 places, 749 postcodes), multi-suburb pick, geolocation accuracy rule (>5 km → postcode), km shown, statewide shown separately. Nominatim sample (60 suburbs, 3 Dec 2026): median 1.3 km, p90 4.1 km, max 10.1 km. Two rural names over 5 km (Harston 3616 5.7 km; Bornes Hill 3379 10.1 km).
- [x] Clarity: urgent screen, 3 steps, big buttons, Call now, “what happens next”, before-you-call checklist, say-this script, read-aloud, quick exit.
- [x] Why chosen / eligibility / cost / expect / hours / official link on each card; no ratings or success rates.
- [x] Error audit: sources.md table. Invented outbound URLs replaced with verified ones. Nightly dead-link check.
- [x] Privacy by design + automated network test (`test/browser.test.mjs`): no off-origin request, no POST, no cookies, no storage, no typed value in any URL, strict CSP. 8/8 browser tests PASS.
- [x] PWA: manifest, icons 192/512/maskable, service worker offline, install button, iOS/Android Add to Home Screen help. Install/offline tests PASS.
- [x] LawDepot affiliate link with commission disclosure; Lawpath not present.
- [x] Nightly verify workflow `.github/workflows/nightly-verify.yml` + tests.yml.
- [x] Languages: 38 shipped (en + 37 translations at ≥95% coverage, including zh-Hans, zh-Hant, ko, ja, vi, ar). Serbian (sr) not shipped (~77%); listed as “more languages coming”; fallback English + TIS 131 450. Machine-translation note kept.
- [x] 20-scenario self test: 20/20 PASS (docs/scenarios.md).
- [x] Unit tests: navigator 54/54 PASS; worker rules 5/5 PASS.
- [x] Closure checks: 47 services verified, 0 hidden, 0 dead outbound links. VLSB+C / discipline are link-out only.
- [x] Private lawyers: LIV referral + directory + VLSB+C register links only; 0 individual lawyers listed (evidence tiers T1–T4 all 0).

## Phase 2 — not live (no Cloudflare signup this pass)
- [x] Design + Worker code for lawyer self-listing and moderated reviews (`worker/`, `docs/LAWYER-LISTING-AND-REVIEWS.md`). Unit tests 5/5.
- [ ] Not deployed: Cloudflare account signup needs a browser. Bot email if later: hsgk0nry@mail.grokbot.com (no card, no phone).

## Live confirmation (3 Dec 2026, 19:56 Asia/Kuala_Lumpur)
- Pushed commits c559afa (ship) and 7251ebc (tests.yml YAML fix).
- Live URL https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/ HTTP 200. app.js, sw.js, manifest, icons 192/512, i18n.js, status.json all 200. CSP present. LawDepot pid pg-W2JD6V5YUA and commission disclosure present. last-modified 2026-12-03 11:56:39 UTC = 19:56 MYT.
- Actions workflow files present: tests.yml, nightly-verify.yml (both active). First tests.yml run failed in 0s because of an unquoted colon in a step name; fixed in 7251ebc.
- Cloudflare Worker not signed up (needs a browser). Do not sign up from this pass.

## Live-test bugfix (3 Dec 2026, ~21:50 Asia/Kuala_Lumpur)
- Ranking: local generalist CLCs (official category or general legal help) outrank 100 km+ metro offices. family@3032: MVLS 3.5 km now first (was demoted). debt@3550: LCCLC 0.9 km first (was IMCL Kensington 127.7 km).
- Categories re-read from official pages (not invented): MVLS legal-advice list; ARC Justice legal-help (crime + money yes).
- Westjustice Sunshine + Werribee added (official contact-us + get-help). work@Footscray: Westjustice Sunshine 5.5 km appears; Fitzroy no longer first.
- 3032 Find help searches immediately, pre-selects Maribyrnong, suburb chips on the results page.
- Mapped-category cards no longer also say “scope is not clear”.
- Korean wait “2주 미리”; Arabic km unit “كم” everywhere; language dropdown dir=ltr (native — English).
- Tests: navigator 62, scenarios 20/20, browser 8/8, worker 5/5.
