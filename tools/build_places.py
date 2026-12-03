#!/usr/bin/env python3
"""Build data/vic-postcodes.{json,js} from data-src/proctor-vic.csv.
Source: Matthew Proctor, Australian Postcodes (https://github.com/matthewproctor/australianpostcodes),
community dataset that includes ABS ASGS 2021 fields; we use Lat_precise/Long_precise per locality and the LGA (lgaregion).
Row = [postcode, Locality, lat, lng, kind, LGA]  kind: 0 delivery area, 1 PO box / large-volume only.
"""
import csv,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def title(s):
    s=s.strip().title()
    s=re.sub(r"\bMc([a-z])",lambda m:"Mc"+m.group(1).upper(),s)
    s=re.sub(r"'S\b","'s",s)
    s=re.sub(r"\b(Vic|Nsw)\b",lambda m:m.group(1).upper(),s)
    s=re.sub(r"\bSt\b","St",s)
    return s
VIC=(-39.3,-33.9,140.9,150.1)
def ok(lat,lng): return VIC[0]<=lat<=VIC[1] and VIC[2]<=lng<=VIC[3]
rows=[];skipped=[]
for r in csv.DictReader(open(ROOT/'data-src/proctor-vic.csv')):
    lat=lng=None
    for a,b in (('Lat_precise','Long_precise'),('lat','long')):
        try:
            la,lo=float(r[a]),float(r[b])
        except: continue
        if ok(la,lo): lat,lng=la,lo;break
    if lat is None: skipped.append(r['postcode']+' '+r['locality']);continue
    kind=0 if r['type'] in ('Delivery Area','') else 1
    rows.append([r['postcode'].zfill(4),title(r['locality']),round(lat,5),round(lng,5),kind,r['lgaregion'].strip()])
seen=set();out=[]
for x in sorted(rows,key=lambda x:(x[0],x[1])):
    k=(x[0],x[1].lower())
    if k in seen: continue
    seen.add(k);out.append(x)
meta={"state":"VIC","source":"Matthew Proctor, Australian Postcodes (github.com/matthewproctor/australianpostcodes), VIC rows, Lat_precise/Long_precise per locality; LGA from the same file. Cross-checked against OpenStreetMap Nominatim (see sources.md).","places":out}
(ROOT/'data/vic-postcodes.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
(ROOT/'data/vic-postcodes.js').write_text('window.NAV_POSTCODES='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(out),'places;',len(set(x[0] for x in out)),'postcodes; skipped',skipped)
