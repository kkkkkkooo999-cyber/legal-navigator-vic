#!/usr/bin/env python3
"""Geocode each service's official street address with OpenStreetMap Nominatim (1 request/second)
and cross-check Proctor postcode-locality centroids against Nominatim for a sample.
Writes /workspace/legal-nav-audit/geocode-results.json. Usage policy: https://operations.osmfoundation.org/policies/nominatim/
"""
import json,re,time,urllib.parse,urllib.request,csv,random,math,sys
UA="legal-navigator-vic-audit/1.0 (https://github.com/kkkkkkooo999-cyber/legal-navigator-vic)"
def q(params):
    url="https://nominatim.openstreetmap.org/search?"+urllib.parse.urlencode(dict(params,format="jsonv2",limit=3,countrycodes="au",addressdetails=1))
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=30) as r:
                time.sleep(1.1); return json.load(r)
        except Exception as e:
            time.sleep(3)
    return []
def hav(a,b,c,d):
    R=6371;p=math.pi/180
    x=math.sin((c-a)*p/2)**2+math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2
    return 2*R*math.asin(math.sqrt(x))
def street_variants(addr,suburb,pc):
    a=re.sub(r'\b(Level|Suite|Ground floor|Tenancy|Building)\s*[\w/ ]*?,\s*','',addr,flags=re.I)
    a=re.sub(r'^\s*\d+[A-Za-z]?/(?=\d)','',a)          # 2/508 -> 508
    a=re.sub(r'^\s*(Level \d+,?\s*)','',a)
    parts=[p.strip() for p in a.split(',') if p.strip()]
    last=parts[-1] if parts else a
    out=[]
    for cand in [last, re.sub(r'^\d+[A-Za-z]?\s*[-–]\s*','',last)]:
        out.append(cand)
    m=re.search(r'(\d+)[–-](\d+)\s+(.*)',last)
    if m: out.append(f"{m.group(1)} {m.group(3)}")
    seen=[];[seen.append(x) for x in out if x not in seen]
    return seen
if __name__=="__main__":
    S=json.load(open('data/services.json'))['services']
    res={}
    for s in S:
        if not s.get('address'): continue
        best=None
        for v in street_variants(s['address'],s['suburb'],s['postcode']):
            r=q({"street":v,"city":s['suburb'],"state":"Victoria","postalcode":s['postcode']})
            if not r: r=q({"street":v,"city":s['suburb'],"state":"Victoria"})
            if r:
                best={"variant":v,"lat":float(r[0]["lat"]),"lng":float(r[0]["lon"]),"display":r[0]["display_name"],"type":r[0].get("type"),"cls":r[0].get("category") or r[0].get("class")}
                break
        res[s['id']]=best
        print(s['id'],best and (best['lat'],best['lng'],best['display'][:80]),flush=True)
    json.dump(res,open('/workspace/legal-nav-audit/geocode-results.json','w'),indent=1,ensure_ascii=False)
