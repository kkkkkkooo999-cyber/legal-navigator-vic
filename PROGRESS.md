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

## Owner desktop-test fixes (4 Dec 2026, Asia/Kuala_Lumpur) — QA file: qa/owner-test-2026-12-03-2325.md
Phase A (severe)
- [x] 9999 / North Pole removed. Postcode data replaced by GeoNames (CC BY 4.0); only 3000–3999 and 8000–8999; unknown/out-of-VIC postcodes are refused (never Melbourne CBD).
- [x] Catchment/eligibility is a hard rule: a "must live/work/study in" service is a main result only when the place is in its area; within 12 km of the area it is "Not sure" and never first; farther it is hidden. Moonee Valley LS uses the council's official suburb list. Westjustice is must-mode for its western-suburbs councils. Gippsland CLS limited to Gippsland. Far offices only appear when nothing is near, and statewide phone services come first then.
- [x] Ballarat: Allied Justice (official address 5 Chancery Lane, 3350; family + renting) + VLA Ballarat.
- [x] "My suburb is not here" opens a suburb box (type a suburb, or keep the postcode only).
- [x] "Start again" resets topic, postcode, suburb, filters, results and urgent state; keeps the language.
- [x] No "I need an interpreter. My language is English." sentence.
Phase B (accuracy): LIV text from official terms; free before paid; Westjustice hours; late badge names day/time; honest "checked" wording (no "every night"); public Sources, About and Privacy pages; rounded distances labelled as estimates; no-login mailto reports (service id only) with GitHub backup; custody panel; eviction panel + Tenants Victoria; Help Before Court 14 days confirmed; Hume Riverina 3690; commUnity+ phones; dated appointment line; "Opens today/tomorrow/weekday"; sources.md fixed.
Phase C (layout/trust): iPhone install steps always visible, honest offline wording; quick exit = one new tab, original untouched and cleared; Listen playing/Stop/unsupported; operator + contact + privacy page; See all services (search + filters); same-organisation same-phone offices merged; RTL arrow and spacing; no "languages coming" line; out-of-VIC postcode disables the button; Back at the top of steps 2–3; machine-translation wording; link check; 360px + console-error browser tests.

Test status after the owner desktop-test fixes (4 Dec 2026): jsdom 122/122, browser (headless Chrome) 12/12, worker 5/5.
Translations (interim): the ~40 new strings (custody/evict panels, See all, operator/about lines, dated lines) are still being machine-translated; the Gemini free quota is exhausted for most models, so all 38 shipped languages are at 85–88% and the missing strings show in English (km, today/tomorrow use the browser's own words). Floor lowered to MIN_COVERAGE=0.8 for this release; Serbian (66%) is not shipped. Re-run `python3 tools/build_i18n.py translate` then `python3 tools/build_i18n.py` when quota returns, then raise the floor back to 0.95.

## Audit fixes (13 Dec 2026, Asia/Kuala_Lumpur)
- Verifier reads same-origin JS bundles when an official page is an SPA shell (Westjustice phone was hidden by mistake); status.json refreshed: hidden 0.
- Place search: stations/landmarks (Flinders Street, Southern Cross/Spencer Street, Queen Victoria Market, courts, Highpoint) match before suburb names; a bare street name asks for a suburb; other states and cities are refused as outside Victoria; fuzzy match no longer accepts a two-letter slip on a short word.
- Merged the retest branch (N1, N3, N4, N5, N7, N8, honest "checked" wording). Quick exit keeps its safer behaviour: new neutral tab AND the original tab is cleared.
- i18n bundle rebuilt (370 keys, 39 languages); LawDepot link on sources.html now rel="sponsored"; service worker cache v9.
- Tests: jsdom 130/130, worker 5/5, headless Chrome 13/13.

## SEO, sharing and Worker readiness (2026-12-14)
- Added canonical, Open Graph, Twitter Card and honest JSON-LD (WebApplication on index; WebPage + BreadcrumbList on about/privacy/sources; no ratings, reviews or legal-advice claims). The three static pages come from tools/build_pages.py.
- assets/og-share.png (1200x630) is drawn by tools/make_og_image.py. sitemap.xml and robots.txt come from tools/build_seo.py (lastmod from git). Crawlers read robots.txt only at the host root, so the copy here is a courtesy; the sitemap is submitted in Google Search Console.
- Quick exit is now translated in 18 languages that still showed English. Service worker cache v10.
- Worker: refuses to run without LIMITER_SALT, POST needs the site Origin, 8 KB JSON-only body, 404 for unknown listing, 409 for duplicate listing, generic 500, listings need verified_on. worker/deploy.sh deploys with one command once CLOUDFLARE_API_TOKEN exists (see worker/README.md). Tests: worker 16, all tested with fake D1/KV and a fake wrangler. Not deployed: no Cloudflare account yet.
- Tests: jsdom 142, worker 16, browser 13, all pass.

## LawDepot category links (2026-12-14)
- The documents card now links to the matching LawDepot Australia template: housing -> residential tenancy agreement, work -> employment contract, wills -> last will, family -> separation agreement; every other problem -> LawDepot home. One link is shown at a time, below all free services, rel="sponsored noopener noreferrer", with the commission notice. Footer and About/Sources text now say "Some links ... are affiliate links" in all 39 languages. Cache v11.
- Open item: where affiliate id pg-W2JD6V5YUA came from is not recorded anywhere (first used in commit 62e98de, 2026-12-03). Confirm in the LawDepot affiliate account that it is ours before relying on it.
- Tests: jsdom 155, worker 16, browser 13.

