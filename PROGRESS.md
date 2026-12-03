# Progress log — Victoria legal navigator overhaul (3 Dec 2026, MYT)

## Phase 1 (ship first)
- [x] Location: bundled postcode/suburb data (3,538 places, 749 postcodes), multi-suburb pick, geolocation accuracy rule (>5 km → postcode), km shown, statewide shown separately. Nominatim sample check: 60 suburbs, median 1.3 km, p90 4.1 km, max 10.1 km (data-src/crosscheck-nominatim.json).
- [x] Clarity: urgent screen, 3 steps, big buttons, Call now, "what happens next", before-you-call checklist, say-this script, read-aloud, quick exit.
- [x] Why chosen / eligibility / cost / expect / hours / official link on each card; no ratings.
- [x] Error audit: sources.md table.
- [x] Privacy by design + automated network test (test/browser.test.mjs).
- [x] PWA (manifest, icons, service worker, install button, iOS/Android help).
- [x] LawDepot affiliate link with disclosure; no Lawpath.
- [x] Nightly verify workflow (.github/workflows/nightly-verify.yml).
- [ ] Translations: building 39 languages with the Gemini API (free daily quota ran out on gemini-3.5-flash-lite; now rotating models). Only languages with >=95% coverage are shipped.
## Phase 2
- [x] Worker code for lawyer self-listing + moderated reviews (worker/, tests 5/5) and design (docs/LAWYER-LISTING-AND-REVIEWS.md).
- [ ] Not live: Cloudflare signup needs a browser.
