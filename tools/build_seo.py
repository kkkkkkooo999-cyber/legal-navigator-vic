#!/usr/bin/env python3
"""Write sitemap.xml and robots.txt for the GitHub Pages project site.
lastmod = date of the last git commit that touched the page (or today when the file has uncommitted changes).
Run after tools/build_pages.py:  python3 tools/build_seo.py
Note: search engines only read robots.txt at the host root (https://kkkkkkooo999-cyber.github.io/robots.txt, another repo).
The file here is a courtesy copy that also names the sitemap; submit the sitemap in Google Search Console."""
import subprocess, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/"
# page -> files whose change makes the page change
PAGES = {
    "": ["index.html", "app.js", "data/services.js", "data/i18n.js", "style.css"],
    "about.html": ["about.html"],
    "privacy.html": ["privacy.html"],
    "sources.html": ["sources.html"],
}
def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True).stdout.strip()
def lastmod(files):
    days = []
    for f in files:
        if not (ROOT / f).exists(): continue
        if git("status", "--porcelain", "--", f): days.append(datetime.date.today().isoformat())
        else:
            d = git("log", "-1", "--format=%cs", "--", f)
            if d: days.append(d)
    return max(days) if days else datetime.date.today().isoformat()

rows = []
for slug, files in PAGES.items():
    rows.append(f"  <url>\n    <loc>{BASE}{slug}</loc>\n    <lastmod>{lastmod(files)}</lastmod>\n  </url>")
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n")
(ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n")
print("wrote sitemap.xml and robots.txt")
