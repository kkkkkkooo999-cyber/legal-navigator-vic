#!/usr/bin/env python3
"""Build the plain, public pages: sources.html, about.html, privacy.html (English).
sources.html lists every service with the official page we read, from data/services.json."""
import json, html
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
D = json.load(open(ROOT / 'data/services.json'))
S = D['services'] if isinstance(D, dict) else D
E = html.escape
EMAIL = 'hsgk0nry@mail.grokbot.com'
CSP = "default-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"
BASE = "https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/"
SITE = "Victoria Legal Navigator"
def seo(title, desc, slug):
    """Canonical, Open Graph, Twitter Card and honest JSON-LD (WebPage + BreadcrumbList; no ratings, no legal-advice claim)."""
    url = BASE + slug
    full = f"{title} — {SITE}"
    img = BASE + "assets/og-share.png"
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": title, "description": desc, "inLanguage": "en-AU",
         "isPartOf": {"@type": "WebSite", "name": SITE, "url": BASE}, "publisher": {"@type": "Organization", "name": "Uo Automation Lab"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": SITE, "item": BASE},
            {"@type": "ListItem", "position": 2, "name": title, "item": url}]}]}
    return f'''<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{SITE}">
<meta property="og:locale" content="en_AU">
<meta property="og:title" content="{E(full)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{SITE}: free and low-cost legal help in Victoria, 39 languages, private">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{E(full)}">
<meta name="twitter:description" content="{E(desc)}">
<meta name="twitter:image" content="{img}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'''
def page(title, body, desc, slug):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="no-referrer">
<meta name="description" content="{E(desc)}">
<meta name="theme-color" content="#1d4b4a">
<title>{E(title)}</title>
<link rel="icon" href="icon.svg" type="image/svg+xml">
{seo(title, desc, slug)}
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="wrap static-page">
<p><a class="btn secondary" href="./">← Back to the finder</a></p>
<h1>{E(title)}</h1>
{body}
<hr>
<p class="small muted">An independent project by Uo Automation Lab. Not a law firm. Not a government service. These pages are in English. <a href="about.html">About us and contact</a> · <a href="privacy.html">Privacy policy</a> · <a href="sources.html">Sources</a></p>
</div>
</body>
</html>
'''
def a(url, text=None): return f'<a href="{E(url)}" rel="noopener" target="_blank">{E(text or url)}</a>'

# ---------- about
about = f'''
<p><strong>Find free legal help in Victoria</strong> is an independent project by <strong>Uo Automation Lab</strong>.
We are <strong>not a law firm</strong>. We are <strong>not a government service</strong> and we are not part of Victoria Legal Aid or any service we list.</p>
<h2>What it does</h2>
<p>You answer a few short questions. The site shows free legal services in Victoria that may help, with a phone number and opening hours. It does not give legal advice. It does not know your case.</p>
<h2>Cost and money</h2>
<p>The site is free. Nobody pays to be listed. We list free community legal centres and other free services, and we do not list single lawyers. Some links, to LawDepot (document templates), are affiliate links: we may earn a commission if you buy. They never change the order of the list.</p>
<h2>How the list is sorted</h2>
<p>First by how well the service matches your problem, then by distance. Distances are a straight-line estimate from the middle of your postcode or suburb. They are not a driving distance. Some services only help people who live, work or study in a certain area. If we cannot confirm a service covers your area, we do not show it as a main result. It may still appear further down the page with a note saying to check first. A service is hidden completely only if a live check found a problem with it.</p>
<h2>Translations</h2>
<p>All languages other than English are <strong>machine translations</strong>. A computer made them. <strong>No person has checked them</strong>, so they may contain mistakes. The English text is the original. If you need a spoken interpreter, call TIS National on 131 450.</p>
<h2>Contact and reporting a mistake</h2>
<p>Email: <a href="mailto:{EMAIL}">{EMAIL}</a></p>
<p>Please write only about a service or the site (for example, a wrong phone number or hours). Do <strong>not</strong> write about your own legal problem or give personal details. We cannot give legal advice by email. In an emergency call 000.</p>
<p>The “Something wrong?” links on the site open a ready email with only the service ID. You can also report a mistake in a public GitHub issue: {a('https://github.com/kkkkkkooo999-cyber/legal-navigator-vic/issues/new?labels=wrong-info&title=Site+mistake', 'open a GitHub issue')}. GitHub is run by another company and the issue is public.</p>
<h2>Where the facts come from</h2>
<p>See the <a href="sources.html">sources page</a>.</p>
'''
# ---------- privacy
privacy = f'''
<p class="muted">Last updated: 5 December 2026</p>
<h2>The short version</h2>
<ul>
<li>We do not collect your personal information. The page runs in your browser.</li>
<li>Your postcode, suburb, choices, language and location are <strong>never sent to us or to anyone else</strong>.</li>
<li>No accounts. No cookies. No analytics. No advertising or tracking tools. No third-party scripts, fonts or maps are loaded.</li>
<li>We do not store what you type or choose, not even in your browser (the language you pick is not saved either).</li>
</ul>
<h2>Place search and “Use my location”</h2>
<p>You can type a postcode, a suburb, a train station, a landmark, or a street address (for example a street name with a suburb or postcode). This search uses a list that is part of the page. Nothing you type is sent to us or to anyone else. If you tap “Use my location”, your browser asks you first. The position is used on your device to find the nearest postcode area and is never sent anywhere.</p>
<h2>The page, hosting and your device</h2>
<p>The site is hosted on GitHub Pages. When you open the site, GitHub’s servers receive your request in the normal way, as for any web page, and may keep technical logs (for example your IP address). We do not receive those logs and we cannot see who visits. See GitHub’s privacy statement for details.</p>
<p>If you install the site or open it more than once, your browser may keep a copy of the site files on your device (a “service worker” cache) so that it loads faster and may open with no internet. It contains the public lists only, not your choices. You can clear it in your browser settings.</p>
<h2>Reporting a mistake</h2>
<p>If you tap “Something wrong?” or “Report a mistake”, your email app opens with a message that has only the service ID (for example “Service ID: fls-fitzroy”). Nothing is sent until you press send. Your email address will be visible to us if you send it. Please do not write your story. We use reports only to fix the list. The GitHub option creates a public page, so do not write anything private there.</p>
<h2>Links to other sites</h2>
<p>Phone numbers and website links go to the service’s own site, or to TIS National, the Law Institute of Victoria, the Fair Work Commission, OpenStreetMap, Google Maps (if you tap Directions; the link contains only the service address, never your location) or LawDepot. Those sites have their own privacy rules. Once you leave this page, we do not control them.</p>
<h2>Children and sensitive situations</h2>
<p>The “Quick exit” button opens a weather website in a new tab and clears the answers on this page. It cannot clear your browser history: close the tab or use a private window if you need to hide that you visited.</p>
<h2>Contact</h2>
<p>Questions about privacy: <a href="mailto:{EMAIL}">{EMAIL}</a></p>
'''
# ---------- sources
rows = []
for s in sorted(S, key=lambda x: x['name']):
    src = s.get('sourceUrl') or s.get('url')
    scope = s.get('scopeUrl')
    extra = f' · {a(scope, "what they help with")}' if scope and scope != src else ''
    rows.append(f'<li><strong>{E(s["name"])}</strong> — {a(src, "official page")}{extra} · checked {E(s.get("verifiedOn") or D.get("verifiedOn", ""))}</li>')
sources = f'''
<p>This page says where the facts on the finder come from. Every service below was checked on the service’s own website. If something here is wrong, <a href="about.html">tell us</a>.</p>
<h2>How we choose services</h2>
<p>We list free legal services in Victoria: Victoria Legal Aid, community legal centres, and some free specialist services. We read each service’s own contact and “what we help with” pages for the phone number, address, hours and who they help. We do not list single lawyers and we do not rate services. If a service’s own site does not make something clear, we say so on its card (for example “not clear on their page”) instead of guessing.</p>
<p>The automatic check: a computer also visits each website and phone number on a schedule. It can find a dead link or a closed service. It cannot see every change, such as new opening hours. Please call to confirm.</p>
<h2>Services ({len(S)})</h2>
<ul>
{chr(10).join(rows)}
</ul>
<h2>Other sources used</h2>
<ul>
<li>Victoria Legal Aid: {a('https://www.legalaid.vic.gov.au/speak-to-us', 'Legal Help phone line')} (1300 792 387, 8am to 6pm weekdays), {a('https://www.legalaid.vic.gov.au/help-before-court-criminal-charges', 'Help Before Court')} (court date 14 days or more away), {a('https://www.legalaid.vic.gov.au/being-arrested', 'Being arrested')} (two phone calls, interpreter, VALS), {a('https://www.legalaid.vic.gov.au/where-you-can-get-free-legal-advice', 'where you can get free legal advice')}.</li>
<li>Law Institute of Victoria: {a('https://www.liv.asn.au/referral', 'Find Your Lawyer referral service')} (up to 3 referral letters; each gives a free consultation of up to 30 minutes in which no legal advice is given; fees apply after that) and {a('https://www.liv.asn.au/asdirectory', 'Accredited Specialists')}.</li>
<li>Victorian Aboriginal Legal Service: {a('https://www.vals.org.au/community-justice-programs/custody-notification-officers/', 'Custody Notification Service')} (24 hours, 7 days).</li>
<li>Tenants Victoria: {a('https://tenantsvic.org.au/contact-us/', 'contact page')} and {a('https://tenantsvic.org.au/eligibility/', 'who is eligible')}.</li>
<li>Fair Work Commission: {a('https://www.fwc.gov.au/timeframe-lodgment', 'timeframe for lodgment')} (21 days for a dismissal dispute).</li>
<li>Moonee Valley area: {a('https://www.vic.gov.au/know-your-council-moonee-valley-city-council', 'Know Your Council, Moonee Valley')} (list of suburbs).</li>
<li>TIS National (interpreters): {a('https://www.tisnational.gov.au/', 'tisnational.gov.au')}, phone 131 450.</li>
<li>Safe Steps: {a('https://safesteps.org.au/', 'safesteps.org.au')}, 1800 015 188 (24 hours).</li>
<li>Document templates: <a href="https://www.lawdepot.com/?pid=pg-W2JD6V5YUA-generaltextlink" rel="sponsored noopener noreferrer" target="_blank">LawDepot</a> (affiliate links: the document link shown for housing, work, family and wills problems goes to the matching LawDepot Australia template page, other problems to the LawDepot home page; a template is not legal advice).</li>
</ul>
<h2>Postcodes, suburbs and distances</h2>
<ul>
<li>Postcode, suburb and council data: {a('https://www.geonames.org/', 'GeoNames')} postal code data for Australia, licence {a('https://creativecommons.org/licenses/by/4.0/', 'Creative Commons Attribution 4.0')}. A small number of places that GeoNames put in the wrong part of the state were corrected with {a('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors')} data (licence ODbL).</li>
<li>Train stations and landmarks used in place search: GeoNames Australia gazetteer (same licence, CC BY 4.0; credit GeoNames, www.geonames.org). Each point is matched to a bundled suburb and postcode. A short list of common names in other languages for well-known suburbs is included so a typed search can stay on the page.</li>
<li>Service addresses were turned into map points using OpenStreetMap Nominatim, once, ahead of time. Nothing about you is looked up when you use the site. “Directions in Google Maps” is a link only (no map is loaded on this page, and your location is not put in the link).</li>
<li>A distance is a straight line from the middle of your postcode or suburb to the service. It is an estimate (“about 5 km”). It is not a travel distance, and it can be off by several kilometres for large postcodes.</li>
<li>Which council area a place is in comes from the GeoNames file. A few services help only people in certain council areas or suburbs. If we cannot be sure you are in the area, the service moves to “Not sure these match” and is never shown first.</li>
</ul>
<h2>Translations</h2>
<p>Languages other than English are machine translations (a computer made them) and no person has checked them. The English is the original.</p>
<h2>What we are not sure about</h2>
<ul>
<li>Services marked “not clear on their page” do not say clearly which problems they help with. We show them lower.</li>
<li>Westjustice helps people in the western suburbs; we read this as the councils of Maribyrnong, Brimbank, Wyndham, Hobsons Bay and Melton. Call to check.</li>
<li>Opening hours change. Public holidays are not included.</li>
</ul>
'''
(ROOT / 'about.html').write_text(page('About us and contact', about, 'Who runs the Victoria free legal help finder, and how to contact us.', 'about.html'))
(ROOT / 'privacy.html').write_text(page('Privacy policy', privacy, 'Privacy policy for the Victoria free legal help finder.', 'privacy.html'))
(ROOT / 'sources.html').write_text(page('Sources: where the facts come from', sources, 'Official sources used by the Victoria free legal help finder.', 'sources.html'))
print('pages built;', len(S), 'services listed')
