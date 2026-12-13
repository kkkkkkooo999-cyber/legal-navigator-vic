#!/usr/bin/env python3
"""Build data/vic-landmarks.{json,js} from the GeoNames Australia gazetteer.

Source: GeoNames AU dump (https://download.geonames.org/export/dump/AU.zip), licence CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), credit: GeoNames, www.geonames.org.
Victoria only (admin1 code 07). Used for stations and well-known landmarks so a typed
search can stay on the page. Each point is snapped to the nearest bundled suburb/postcode.

Optional input: a local copy of AU.txt (path via GEONAMES_AU or /tmp/geonames-au/AU.txt).
A filtered snapshot is written to data-src/geonames-AU-vic-landmarks.tsv so later builds
do not need the full dump.
"""
import json, math, os, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VIC = (-39.3, -33.9, 140.9, 150.1)
# Feature codes we keep (see https://www.geonames.org/export/codes.html)
CODES = {
    "RSTN": "station", "RSTP": "station", "MTRO": "station", "BUSTN": "station",
    "AIRP": "airport",
    "UNIV": "university",
    "STDM": "stadium",
    "MALL": "mall",
    "MUS": "museum",
    "CTHSE": "court",
    "AMUS": "landmark",
    "ZOOR": "landmark", "ZOO": "landmark",
    "PRN": "landmark", "PRNJ": "landmark",
    "RECR": "landmark",
}
SKIP_NAME = re.compile(r"\b(abandoned|goods|siding|cattle siding|junction|aws|airstrip|landing strip|airfield|phoschek)\b", re.I)
CJK = re.compile(r"[^\x00-\x7f]+")


def ok(lat, lng):
    return VIC[0] <= lat <= VIC[1] and VIC[2] <= lng <= VIC[3]


def hav(a, b, c, d):
    R = 6371
    x = math.radians(c - a)
    y = math.radians(d - b)
    h = math.sin(x / 2) ** 2 + math.cos(math.radians(a)) * math.cos(math.radians(c)) * math.sin(y / 2) ** 2
    return 2 * R * math.asin(math.sqrt(min(1, h)))


def norm(s):
    s = re.sub(r"[^a-z0-9\u0080-\uffff ]+", " ", (s or "").lower())
    return re.sub(r"\s+", " ", s).strip()


def aliases_for(name, kind, alts):
    out, seen = [], set()

    def add(x):
        x = (x or "").strip()
        if not x:
            return
        k = norm(x)
        if not k or k in seen or k == norm(name):
            return
        seen.add(k)
        out.append(x)

    add(name)
    out.clear(); seen.clear()  # name is stored separately; keep only extras
    seen.add(norm(name))
    if kind == "station":
        short = re.sub(r"\s+(railway\s+)?(station|stop|halt|platform)s?\s*$", "", name, flags=re.I).strip()
        if short and short.lower() != name.lower():
            add(short)
            add(short + " Station")
            add(short + " Railway Station")
            add(short + " Stn")
        add(name.replace("Street", "St"))
        add(re.sub(r"\bStreet\b", "St", name) + "" if "Street" in name else "")
        if re.search(r"\bSt(reet)?\b", name):
            add(re.sub(r"\bStreet\b", "St", name))
            add(re.sub(r"\bSt\b", "Street", name))
    if kind == "airport":
        short = re.sub(r"\s+airport\s*$", "", name, flags=re.I).strip()
        add(short)
        add(short + " Airport")
        if re.search(r"melbourne airport", name, re.I):
            add("Tullamarine")
            add("Tullamarine Airport")
            add("MEL Airport")
    if kind == "stadium" and name.lower() == "melbourne cricket ground":
        add("MCG")
        add("the MCG")
    if kind == "stadium" and re.search(r"docklands stadium", name, re.I):
        add("Marvel Stadium")
        add("Etihad Stadium")
    scored = []
    for a in (alts or "").split(","):
        a = a.strip()
        if not a:
            continue
        # Prefer the languages our users type (CJK, Arabic, Vietnamese, Thai, Korean, Indic)
        if re.search(r"[一-鿿]", a): pri = 0
        elif re.search(r"[぀-ヿ가-힯]", a): pri = 1
        elif re.search(r"[؀-ۿ฀-๿ऀ-ൿ]", a): pri = 2
        elif CJK.search(a): pri = 3
        elif kind == "station" and "station" in a.lower(): pri = 4
        else: continue
        scored.append((pri, a))
    for _, a in sorted(scored, key=lambda x: (x[0], len(x[1]))):
        add(a)
    return [x for x in out if norm(x) != norm(name)][:16]


def load_places():
    meta = json.loads((ROOT / "data" / "vic-postcodes.json").read_text())
    return [r for r in meta["places"] if r[4] == 0]


def nearest(places, lat, lng):
    best, bd = None, 1e9
    for r in places:
        d = hav(lat, lng, r[2], r[3])
        if d < bd:
            bd, best = d, r
    return best, bd


def find_au_txt():
    for p in [os.environ.get("GEONAMES_AU"), "/tmp/geonames-au/AU.txt", str(ROOT / "data-src" / "AU.txt")]:
        if p and Path(p).is_file():
            return Path(p)
    return None


def rows_from_dump(path):
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 12:
                continue
            if p[8] != "AU" or p[10] != "07":
                continue
            code = p[7]
            if code not in CODES:
                continue
            try:
                lat, lng = float(p[4]), float(p[5])
            except ValueError:
                continue
            if not ok(lat, lng):
                continue
            name = p[1].strip()
            if not name or SKIP_NAME.search(name):
                continue
            if code in ("RSTN", "RSTP") and re.search(r"\b(homestead|station stay)\b", name, re.I):
                continue
            out.append((name, p[3], code, lat, lng, p[0]))
    return out


def main():
    snap = ROOT / "data-src" / "geonames-AU-vic-landmarks.tsv"
    au = find_au_txt()
    if au:
        raw = rows_from_dump(au)
        with open(snap, "w", encoding="utf-8") as f:
            f.write("# GeoNames AU dump, Victoria subset, CC BY 4.0, credit GeoNames www.geonames.org\n")
            f.write("# name\talternatenames\tfeature_code\tlat\tlng\tgeonameid\n")
            for name, alts, code, lat, lng, gid in raw:
                f.write(f"{name}\t{alts}\t{code}\t{lat}\t{lng}\t{gid}\n")
        print("wrote snapshot", snap, "rows", len(raw), "from", au)
    elif snap.is_file():
        raw = []
        for line in snap.read_text(encoding="utf-8").splitlines():
            if not line or line.startswith("#"):
                continue
            name, alts, code, lat, lng, gid = line.split("\t")
            raw.append((name, alts, code, float(lat), float(lng), gid))
        print("read snapshot", len(raw))
    else:
        raise SystemExit("Need GeoNames AU.txt (set GEONAMES_AU) or data-src/geonames-AU-vic-landmarks.tsv")

    places = load_places()
    items, seen = [], set()
    for name, alts, code, lat, lng, gid in raw:
        kind = CODES[code]
        sub, dist = nearest(places, lat, lng)
        if not sub or dist > 20:
            continue
        key = (kind, norm(name), sub[0])
        if key in seen:
            continue
        seen.add(key)
        items.append({
            "name": name,
            "aliases": aliases_for(name, kind, alts),
            "kind": kind,
            "postcode": sub[0],
            "suburb": sub[1],
            "lat": round(lat, 5),
            "lng": round(lng, 5),
            "lga": sub[5],
        })
    # Extra aliases for stations GeoNames names differently (people still say "Spencer Street").
    EXTRA_ALIASES = {"Southern Cross": ["Spencer Street Station", "Spencer St Station", "Spencer Street Railway Station", "Spencer Street", "Spencer St"]}
    for it in items:
        for a in EXTRA_ALIASES.get(it["name"], []):
            if a not in it["aliases"]:
                it["aliases"].append(a)
    # Hand-picked well-known places that GeoNames lacks. Coordinates are approximate (about 200 m), used only to sort services by distance.
    CURATED = [
        ("Queen Victoria Market", ["Queen Vic Market", "Vic Market", "QVM"], "landmark", -37.8076, 144.9568),
        ("Federation Square", ["Fed Square"], "landmark", -37.8180, 144.9691),
        ("Highpoint Shopping Centre", ["Highpoint", "Highpoint Maribyrnong"], "mall", -37.7746, 144.8908),
        ("Melbourne Magistrates' Court", ["Melbourne Magistrates Court", "Magistrates Court Melbourne"], "court", -37.8132, 144.9556),
        ("County Court of Victoria", ["County Court Melbourne", "County Court"], "court", -37.8128, 144.9558),
        ("Supreme Court of Victoria", ["Supreme Court Melbourne", "Supreme Court"], "court", -37.8139, 144.9575),
        ("VCAT", ["Victorian Civil and Administrative Tribunal"], "landmark", -37.8165, 144.9563),
    ]
    for name, aliases, kind, lat, lng in CURATED:
        sub, dist = nearest(places, lat, lng)
        items.append({"name": name, "aliases": aliases, "kind": kind, "postcode": sub[0], "suburb": sub[1], "lat": lat, "lng": lng, "lga": sub[5]})
    items.sort(key=lambda x: (x["kind"], x["name"].lower(), x["postcode"]))
    meta = {
        "source": "GeoNames Australia gazetteer (geonames.org), CC BY 4.0. Victoria stations and landmarks, snapped to bundled GeoNames postal-code suburbs.",
        "items": items,
    }
    (ROOT / "data" / "vic-landmarks.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
    compact = [[x["name"], x["aliases"], x["kind"], x["postcode"], x["suburb"], x["lat"], x["lng"], x["lga"]] for x in items]
    (ROOT / "data" / "vic-landmarks.js").write_text("window.NAV_LANDMARKS=" + json.dumps(compact, ensure_ascii=False, separators=(",", ":")) + ";\n")
    kinds = {}
    for x in items:
        kinds[x["kind"]] = kinds.get(x["kind"], 0) + 1
    print(len(items), "landmarks", kinds, "bytes", (ROOT / "data" / "vic-landmarks.js").stat().st_size)
    # suburb foreign-name aliases from the same dump (for non-English typed input)
    if au:
        suburb_names = {}
        for r in places:
            suburb_names.setdefault(norm(r[1]), []).append(r)
        aliases = []
        with open(au, encoding="utf-8") as f:
            for line in f:
                p = line.rstrip("\n").split("\t")
                if len(p) < 12 or p[8] != "AU" or p[10] != "07":
                    continue
                if p[6] not in ("P",) and p[7] not in ("PPL", "PPLA", "PPLA2", "PPLX"):
                    continue
                alts_raw = [a.strip() for a in (p[3] or "").split(",") if CJK.search(a)]
                def apri(a):
                    if re.search(r"[一-鿿]", a): return 0
                    if re.search(r"[぀-ヿ가-힯]", a): return 1
                    if re.search(r"[؀-ۿ฀-๿ऀ-ൿ]", a): return 2
                    return 3
                alts = sorted(alts_raw, key=lambda a: (apri(a), len(a)))
                if not alts:
                    continue
                key = norm(p[1])
                if key not in suburb_names:
                    continue
                r = suburb_names[key][0]
                aliases.append({"name": p[1], "aliases": alts[:16], "postcode": r[0], "suburb": r[1], "lat": r[2], "lng": r[3], "lga": r[5]})
        (ROOT / "data-src" / "geonames-AU-vic-name-aliases.json").write_text(json.dumps(aliases, ensure_ascii=False, indent=1))
        print("suburb foreign aliases", len(aliases))
        # merge into landmarks as kind=suburb alias rows? Keep a tiny js list instead
        compact_a = [[x["suburb"], x["aliases"], x["postcode"], x["lat"], x["lng"], x["lga"]] for x in aliases]
        (ROOT / "data" / "vic-name-aliases.js").write_text("window.NAV_NAME_ALIASES=" + json.dumps(compact_a, ensure_ascii=False, separators=(",", ":")) + ";\n")
        print("alias file bytes", (ROOT / "data" / "vic-name-aliases.js").stat().st_size)



def merge_curated_aliases():
    """Add the small hand list of zh/ko/ja/vi/ar names for well-known suburbs."""
    cur_path = ROOT / "data-src" / "suburb-script-aliases.json"
    js_path = ROOT / "data" / "vic-name-aliases.js"
    if not cur_path.is_file():
        return
    cur = json.loads(cur_path.read_text())
    existing = []
    if js_path.is_file():
        raw = js_path.read_text()
        if raw.startswith("window.NAV_NAME_ALIASES="):
            existing = json.loads(raw[len("window.NAV_NAME_ALIASES="):].rstrip().rstrip(";"))
    places = load_places()
    idx = {(row[0], row[2]): row for row in existing}
    def find(suburb, postcode):
        hits = [r for r in places if r[0] == postcode and r[1].lower() == suburb.lower()]
        return hits[0] if hits else None
    for item in cur.get("aliases") or []:
        r = find(item["suburb"], item["postcode"])
        if not r:
            continue
        key = (r[1], r[0])
        if key in idx:
            alts = idx[key][1]
            for n in item["names"]:
                if n not in alts:
                    alts.append(n)
        else:
            row = [r[1], list(item["names"]), r[0], r[2], r[3], r[5]]
            idx[key] = row
            existing.append(row)
    js_path.write_text("window.NAV_NAME_ALIASES=" + json.dumps(existing, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("merged curated script aliases; rows", len(existing))

if __name__ == "__main__":
    main()
    merge_curated_aliases()
