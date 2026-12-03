/* Settings that differ between the website and an app wrapper (Capacitor / TWA).
   The data files are bundled in the app. statusUrl is the only thing fetched at run time. It holds no user data. */
window.NAV_CONFIG = { statusUrl: "data/status.json", reviewsApi: null /* set after the Worker exists, see docs/LAWYER-LISTING-AND-REVIEWS.md */ };
