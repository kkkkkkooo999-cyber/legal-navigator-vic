#!/usr/bin/env python3
"""Hand-verification helper for the 20 user scenarios: for each (service, keyword) pair, pull the sentence from the saved official page
(the page the service's data was audited against) that supports the expectation. Output: data-src/scenario-evidence.json."""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = '/workspace/legal-nav-audit/pages/'
S = {s['id']: s for s in json.load(open(os.path.join(ROOT, 'data/services.json')))['services']}
def page(url):
    n = re.sub(r'[^a-z0-9]+', '_', url.lower())[:90]
    p = PAGES + n + '.txt'
    return open(p).read() if os.path.exists(p) else ''
# scenario no -> list of (service id, regex that must appear on the service's official scope/source page)
CHECKS = {
 1: [('vla-melbourne', r'rent|tenan|housing|evict')], 2: [('vla-broadmeadows', r'family violence|family'), ('nclc-broadmeadows', r'family violence')],
 3: [('vla-dandenong', r'criminal|crim|charge')], 4: [('pclc-frankston', r'fine|debt|credit|money')], 5: [('vla-ballarat', r'family|child')],
 6: [('vla-mildura', r'criminal|charge|crim')], 7: [('hrcls-wodonga', r'Wodonga|Hume|Riverina|New South Wales|NSW')], 8: [('vla-bendigo', r'criminal|crim|charge')],
 9: [('vla-warrnambool', r'rent|tenan|housing|evict')], 10: [('djirra-abbotsford', r'Aboriginal')], 11: [('jobwatch-statewide', r'work|employ')],
 12: [('vla-geelong', r'rent|tenan|housing|evict')], 13: [('vals-preston', r'criminal|Aboriginal')], 14: [('refugee-legal-melbourne', r'visa|refugee|asylum')],
 15: [('youthlaw-carlton', r'fine|young|under 25|25')], 16: [('wlsv-statewide', r'4 January|closed|new')], 17: [('seniors-rights-statewide', r'elder|60|older')],
 18: [('vla-bendigo', r'wills|estate')],
}
out = {}
for n, items in CHECKS.items():
    ev = []
    for sid, rx in items:
        s = S[sid]; found = None
        for u in dict.fromkeys([s.get('scopeUrl'), s.get('sourceUrl'), s.get('url')]):
            if not u: continue
            t = re.sub(r'\s+', ' ', page(u))
            m = re.search(r'[^.]{0,120}(' + rx + r')[^.]{0,140}', t, re.I)
            if m: found = {'service': sid, 'page': u, 'snippet': m.group(0).strip()[:260]}; break
        ev.append(found or {'service': sid, 'page': s.get('scopeUrl') or s.get('sourceUrl'), 'snippet': None})
    out[n] = ev
json.dump(out, open(os.path.join(ROOT, 'data-src/scenario-evidence.json'), 'w'), indent=1, ensure_ascii=False)
print({n: [bool(e['snippet']) for e in v] for n, v in out.items()})
