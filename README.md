# Find free legal help in Victoria

A free, browser-only guide that sends people in Victoria, Australia to official legal-help and family-violence services. Plain words, big buttons, a "Call now" button, and a short "what happens next" line on every result.

**Live:** https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/ (installable as an app: PWA)

This is **not legal advice**. The site is not a law practice and does not choose a lawyer for you.

## What it does
1. **Emergency first** (danger now / court in 7 days / eviction letter / held by police): shows 000, Safe Steps, VLA Legal Help or the tenant lines at once.
2. **What is the problem?** 11 big icon buttons.
3. **Where are you?** Type a postcode, suburb, station, landmark or street address first (the main option). A full address such as a street with a suburb or postcode is read on the page (no network call). Multi-suburb postcodes ask for the suburb. “Use my location” is secondary: a fix accurate to 1.5 km or better is used; a coarser fix (common on desktops) is only a suggestion you confirm. A point outside Victoria is not used. The location stays in the browser. Results with an address have a “Directions in Google Maps” link (service address only, never your origin).
4. **Results (2-3 options + the VLA phone line):** why it was chosen (problem match, distance in km, area), who can use it, cost, how to get help, what happens next, hours with open-now, official links, last-checked date, "Something wrong?" report. Plain badges link to the official page (free, interpreter, Aboriginal service, referral only…). No ratings, no success rates.
5. **Before you call** checklist (VLA's list), a **what to say** script (English plus your language), generic **time-limit reminders** (Fair Work 21 days), federal and NSW-border routing, a scam warning, and a link-out to **LIV Find Your Lawyer**, the **LIV Accredited Specialist directory** and the **VLSB+C register**. No individual private lawyer is copied or rated.
6. **Listen** button (browser speech), **Quick exit** button (also double-Escape), 39 languages (see `data-src/i18n-coverage.json`; Arabic, Urdu, Persian, Dari and Pashto are right-to-left).

## Privacy
Nothing the visitor chooses leaves the browser: no cookies, no storage, no analytics, no third-party scripts, strict CSP (`connect-src 'self'`), postcode data bundled (no geocoder is called). A headless-Chrome test records every network request in a full session. The only fetch is the site's own `data/status.json`.

## Live data
`.github/workflows/nightly-verify.yml` runs `tools/legal-nav-verify.py` every night (website loads, phone on the official page, ABN Active in ABN Lookup, outbound links not dead) and commits `data/status.json`. The page reads it at load and hides a service after 2 failed nights. The PWA caches the last copy for offline use.

## Files
- `index.html`, `style.css`, `app.js`, `config.js`: the app. `sw.js`, `manifest.webmanifest`, `icons/`: PWA.
- `data/`: generated data (`services`, `vic-postcodes`, `i18n`, `status.json`). `data-src/`: inputs and audit evidence. `tools/`: builders and the verify script. `worker/`: lawyer listing and reviews server code (written and tested, not deployed; see `docs/LAWYER-LISTING-AND-REVIEWS.md`). `docs/`: app-wrap guide, 20-scenario results.
- `sources.md`: every official source, what the audit fixed, the language ranking, the closure checks.

## Develop
```bash
python3 -m http.server 8000
python3 tools/build_places.py        # data/vic-postcodes.* from data-src/geonames-AU-vic.tsv (GeoNames, CC BY 4.0)
python3 tools/build_landmarks.py     # data/vic-landmarks.* + name aliases from the GeoNames AU gazetteer (CC BY 4.0)
python3 tools/build_services.py      # data/services.* from tools/services-base.json + audited facts
python3 tools/build_pages.py         # sources.html, about.html, privacy.html from data/services.json
python3 tools/build_i18n.py translate [lang…]   # draft translations (machine; free tier is slow), then build
python3 tools/legal-nav-verify.py    # live checks, writes data/status.json
NODE_PATH=<jsdom dir> node --test test/navigator.test.mjs test/scenarios.test.mjs worker/test/rules.test.mjs
node --test --test-timeout=60000 test/browser.test.mjs   # needs Google Chrome
```
Data licence note: postcode, suburb, station and landmark data is GeoNames (CC BY 4.0, credit GeoNames, geonames.org); a few postcode outliers were corrected with OpenStreetMap (ODbL). See `sources.md` and the in-site Sources page.
