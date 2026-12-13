/* Service worker: static files only (no user data). Network first so data stays fresh; cache is the offline fallback. */
const CACHE = "legal-nav-v11";
const FILES = ["./", "index.html", "about.html", "privacy.html", "sources.html", "404.html", "style.css", "config.js", "app.js", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "manifest.webmanifest", "icon.svg", "data/services.js", "data/vic-postcodes.js", "data/vic-landmarks.js", "data/vic-name-aliases.js", "data/i18n.js", "data/status.json"];
function isNavigate(req) {
  if (req.mode === "navigate") return true;
  const accept = req.headers.get("accept") || "";
  return req.destination === "document" || accept.includes("text/html");
}
function appHome() {
  return caches.match("index.html").then((m) => m || caches.match("./") || caches.match("404.html"));
}
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // never touch other sites
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;
  const nav = isNavigate(req);
  e.respondWith(
    fetch(req, { cache: "no-store" })
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }
        // A 404 navigation (old link, typo, or extra text glued to the URL) goes to the app home.
        // Redirect so relative scripts and styles resolve from the real site root, not the missing path.
        if (nav && res && res.status === 404) {
          return Response.redirect(self.registration.scope, 302);
        }
        return res;
      })
      .catch(() => caches.match(req).then((m) => (m ? m : nav ? appHome() : Promise.resolve(undefined))))
  );
});
