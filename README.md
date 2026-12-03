# Find legal help in Victoria

A free, browser-only guide that routes people in Victoria, Australia, to official legal-help and family-violence services, including nearby centres when a postcode or suburb is given.

**Live:** https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/

This is **not legal advice**. Uo Automation Lab is not a law practice and does not choose a lawyer for you.

- Page: `index.html` (HTML, CSS and JS). Data files in `data/` are static and also load with the page.
- Nothing is stored or sent: no backend, no analytics, no cookies, no `localStorage`. The optional description and your postcode or location stay in the browser.
- Official numbers, addresses and links are listed in `sources.md` (checked 3 December 2026). The results screen also links to the official live VLA and FCLC finders, because a static list can go out of date.
- Languages: the picker lists English plus the top languages used at home in Victoria (2021 ABS Census), with Simplified and Traditional Chinese (16 options). Full UI packs are shipped for English, Simplified Chinese, Traditional Chinese, Vietnamese, Spanish and Arabic (Arabic uses a right-to-left layout). Other listed languages currently fall back to English. Every non-English view shows a machine-translation note and the free TIS National 131 450 interpreter number. New languages are added in data/i18n.json (then rebuilt into data/i18n.js).

```bash
python3 -m http.server 8000 --directory /workspace/products/legal-navigator-vic
NODE_PATH=/workspace/sites/_qa-jsdom/node_modules node --test test/navigator.test.mjs
python3 /workspace/scripts/legal-nav-verify.py
python3 tools/build_data.py   # rebuild data/*.js from services list + postcode gazetteer
```
