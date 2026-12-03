#!/usr/bin/env python3
"""Cross-check a seeded random sample of postcode-file localities against OSM Nominatim (1 request/second, with a User-Agent).
Reports the distance between our point and OSM's centre for the same 'Suburb, postcode, Victoria'. Used once for the audit, not at run time."""
import json, random, math, time, urllib.parse, urllib.request, statistics, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = json.load(open(os.path.join(ROOT, 'data/vic-postcodes.json')))
rows = rows['places'] if isinstance(rows, dict) and 'places' in rows else rows
rows = [r for r in rows if r[4] == 0]
random.seed(20261203); sample = random.sample(rows, int(sys.argv[1]) if len(sys.argv) > 1 else 60)
def hav(a, b, c, d):
    R = 6371; x = math.radians(c - a); y = math.radians(d - b)
    return 2 * R * math.asin(math.sqrt(math.sin(x/2)**2 + math.cos(math.radians(a))*math.cos(math.radians(c))*math.sin(y/2)**2))
res = []
for pc, name, lat, lng, kind, lga in sample:
    q = urllib.parse.urlencode({'q': f'{name} {pc}, Victoria, Australia', 'countrycodes': 'au', 'format': 'jsonv2', 'limit': 1})
    url = 'https://nominatim.openstreetmap.org/search?' + q
    req = urllib.request.Request(url, headers={'User-Agent': 'legal-navigator-vic-audit/1.0 (one-off cross-check)'})
    try:
        j = json.load(urllib.request.urlopen(req, timeout=30))
    except Exception as e:
        j = []
    if j:
        d = hav(lat, lng, float(j[0]['lat']), float(j[0]['lon'])); res.append({'postcode': pc, 'name': name, 'km': round(d, 2)})
    else: res.append({'postcode': pc, 'name': name, 'km': None})
    time.sleep(1.1)
ok = sorted(r['km'] for r in res if r['km'] is not None)
if not ok: print('no results'); sys.exit(1)
out = {'sample': len(sample), 'found': len(ok), 'median_km': round(statistics.median(ok), 2), 'p90_km': round(ok[int(len(ok)*0.9)-1], 2), 'max_km': ok[-1],
       'over_5km': [r for r in res if r['km'] is not None and r['km'] > 5], 'not_found': [r for r in res if r['km'] is None][:20]}
json.dump(out, open(os.path.join(ROOT, 'data-src/crosscheck-nominatim.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
