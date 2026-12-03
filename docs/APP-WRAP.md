# Using the site as an app

## Today: installable PWA (free, no store account)
- `manifest.webmanifest` (name, standalone, theme, icons 192/512, maskable 512, Apple touch icon), `sw.js` (network first, offline fallback, precaches every file), install button (Chrome/Edge/Android), iPhone/iPad "Add to Home Screen" steps (translated), update banner when a new version is ready.
- Tests that cover it: `test/browser.test.mjs` (headless Chrome: no installability errors, service worker installs, the whole flow works offline, install prompt, iOS steps).

## Later: Google Play (Trusted Web Activity) or iOS/Android (Capacitor)
The app is plain static files with relative paths and one settings file (`config.js`). Nothing needs to be rewritten.
- **Capacitor:** `sh tools/make_www.sh` copies the site into `www/`. `capacitor.config.json` already points at it. Then `npx cap add android` / `ios` (needs Android Studio / Xcode). Set `statusUrl` in `config.js` to the live `https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/data/status.json` and add that origin to `connect-src` in the CSP, so the nightly checks still reach the app.
- **TWA (Play Store):** use Bubblewrap with the live URL and this manifest. It needs a Digital Asset Links file (`.well-known/assetlinks.json`) on the host. GitHub Pages cannot serve `/.well-known` for a project site, so use a custom domain first.
- **Costs (not paid now):** Google Play one-time US$25, Apple Developer US$99 a year. Not needed for the PWA.
- Keep: no analytics SDKs in the wrapper, no push, no storage plugins. The privacy test fails the build if the web code starts using storage or a third party.
