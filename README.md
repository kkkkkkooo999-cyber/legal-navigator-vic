# Find legal help in Victoria

A free, browser-only guide that routes people in Victoria, Australia, to official legal-help and family-violence services.

**Live (once Pages is on):** https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/

This is **not legal advice**. Uo Automation Lab is not a law practice and does not choose a lawyer for you.

- Single file: `index.html` (HTML, CSS and JS only).
- Nothing is stored or sent: no backend, no analytics, no cookies, no `localStorage`. The optional description never leaves the browser.
- Official numbers and links are listed in `sources.md` (re-checked 3 December 2026).

```bash
python3 -m http.server 8000 --directory /workspace/products/legal-navigator-vic
node --test test/navigator.test.mjs
```
