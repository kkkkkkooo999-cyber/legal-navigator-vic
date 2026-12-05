#!/bin/sh
# Copy the static site into www/ for Capacitor / Bubblewrap. www/ is a build folder (not committed).
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www/data www/icons
cp index.html about.html privacy.html sources.html 404.html app.js config.js style.css sw.js manifest.webmanifest icon.svg www/
cp data/services.js data/vic-postcodes.js data/vic-landmarks.js data/vic-name-aliases.js data/i18n.js data/status.json www/data/
cp icons/*.png www/icons/
echo "www/ ready"
