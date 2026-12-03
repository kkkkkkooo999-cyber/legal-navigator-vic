#!/usr/bin/env python3
"""Build data/vic-postcodes.{json,js} from data-src/geonames-AU-vic.tsv.
Source: GeoNames postal codes for Australia (https://download.geonames.org/export/zip/AU.zip), licence CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), credit: GeoNames, www.geonames.org. VIC rows only.
Columns used: postcode, place name, latitude, longitude, admin name 2 (local government area).
Row = [postcode, Locality, lat, lng, kind, LGA]  kind: 0 delivery area (3xxx), 1 PO box / large-volume only (8xxx).
Quality rules (GeoNames sometimes matches a place name to a same-named place elsewhere):
  - only real Victorian postcodes 3000-3999 and 8000-8999; coordinates must be inside Victoria;
  - a locality more than 40 km from the median of its own postcode is replaced by an OpenStreetMap Nominatim result
    within 40 km (data-src/geonames-outlier-fixes.json, (c) OpenStreetMap contributors, ODbL) or, if none, by the postcode centre.
"""
import json,math,re,statistics
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
LGA_RENAME={'Merri-bek':'Merri-bek'}
def d(a,b): return 111*math.hypot(a[0]-b[0],(a[1]-b[1])*math.cos(math.radians(a[0])))
VIC=(-39.3,-33.9,140.9,150.1)
def ok(lat,lng): return VIC[0]<=lat<=VIC[1] and VIC[2]<=lng<=VIC[3]
fixes=json.load(open(ROOT/'data-src/geonames-outlier-fixes.json'))
raw=[l.rstrip('\n').split('\t') for l in open(ROOT/'data-src/geonames-AU-vic.tsv') if l.strip()]
skipped=[];by={}
for r in raw:
    pc,name,lga=r[1].strip(),r[2].strip(),r[5].strip()
    if not re.fullmatch(r'[38]\d{3}',pc) or name.upper()=='NORTH POLE': skipped.append(pc+' '+name);continue
    try: la,lo=float(r[9]),float(r[10])
    except ValueError: skipped.append(pc+' '+name);continue
    if not ok(la,lo): skipped.append(pc+' '+name);continue
    by.setdefault(pc,[]).append([pc,name,la,lo,0 if pc[0]=='3' else 1,lga])
out=[];replaced=[]
for pc,rs in by.items():
    c=(statistics.median(x[2] for x in rs),statistics.median(x[3] for x in rs))
    peer=min(rs,key=lambda x:d((x[2],x[3]),c))
    for x in rs:
        if d((x[2],x[3]),c)>40:
            f=(fixes.get(pc+'|'+x[1]) or {}).get('osm')
            if f: x[2],x[3]=f[0],f[1]; replaced.append(pc+' '+x[1]+' -> OSM')
            else: x[2],x[3],x[5]=c[0],c[1],peer[5]; replaced.append(pc+' '+x[1]+' -> postcode centre')
        out.append([x[0],x[1],round(x[2],5),round(x[3],5),x[4],LGA_RENAME.get(x[5],x[5])])
seen=set();final=[]
for x in sorted(out,key=lambda x:(x[0],x[1])):
    k=(x[0],x[1].lower())
    if k in seen: continue
    seen.add(k);final.append(x)
meta={"state":"VIC","source":"GeoNames postal codes (geonames.org), CC BY 4.0; a few outlier places corrected with OpenStreetMap Nominatim (ODbL).","places":final}
(ROOT/'data/vic-postcodes.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
(ROOT/'data/vic-postcodes.js').write_text('window.NAV_POSTCODES='+json.dumps(final,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(final),'places;',len(set(x[0] for x in final)),'postcodes; skipped',skipped,'; corrected',len(replaced))
