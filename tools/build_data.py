#!/usr/bin/env python3
"""Build data/services.json, data/vic-postcodes.json and JS wrappers from verified records."""
from __future__ import annotations

import csv
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CSV_CANDIDATES = [
    Path("/tmp/legal-nav-research/au_postcodes.csv"),
    ROOT / "data" / "_au_postcodes.csv",
]
VERIFIED = "2026-12-03"
GENERAL = ["family", "crime", "work", "housing", "money", "injury", "immigration", "wills", "gov", "unsure"]
VLA = "https://www.legalaid.vic.gov.au/our-offices"
VLA_NOTE = (
    "Call before you visit. Victoria Legal Aid says it is best to make an appointment. "
    "You can also call Legal Help on 1300 792 387 (8am–6pm, Monday to Friday, closed on public holidays)."
)


def load_postcodes():
    csv_path = next((p for p in CSV_CANDIDATES if p.exists()), None)
    if not csv_path:
        raise SystemExit("Missing au_postcodes.csv")
    localities = []
    by_pc = defaultdict(list)
    with csv_path.open(newline="") as f:
        for row in csv.DictReader(f):
            if (row.get("state_code") or "").upper() != "VIC":
                continue
            try:
                pc = str(row["postcode"]).zfill(4)
                lat = float(row["latitude"])
                lng = float(row["longitude"])
            except (ValueError, TypeError, KeyError):
                continue
            suburb = (row.get("place_name") or "").strip()
            if not suburb or len(pc) != 4:
                continue
            rec = {"postcode": pc, "suburb": suburb, "lat": round(lat, 5), "lng": round(lng, 5)}
            localities.append(rec)
            by_pc[pc].append(rec)
    return localities, by_pc


def lookup(by_pc, suburb, postcode):
    postcode = str(postcode).zfill(4)
    want = (suburb or "").strip().lower()
    cands = by_pc.get(postcode, [])
    for r in cands:
        if r["suburb"].lower() == want:
            return r["lat"], r["lng"], "suburb-postcode centroid (Australian postcode gazetteer, filtered to VIC)"
    for r in cands:
        if want in r["suburb"].lower() or r["suburb"].lower() in want:
            return r["lat"], r["lng"], "suburb-postcode centroid (Australian postcode gazetteer, filtered to VIC)"
    if cands:
        lat = sum(r["lat"] for r in cands) / len(cands)
        lng = sum(r["lng"] for r in cands) / len(cands)
        return round(lat, 5), round(lng, 5), "postcode centroid (Australian postcode gazetteer, filtered to VIC)"
    raise KeyError(f"no coords for {suburb} {postcode}")


def tel_digits(num):
    d = re.sub(r"\D", "", num)
    if d.startswith("61") and len(d) >= 10:
        d = "0" + d[2:]
    return d


def phones(*pairs):
    out = []
    for label, number in pairs:
        out.append({"label": label, "number": number, "tel": tel_digits(number)})
    return out


def compact_places(localities):
    seen = set()
    compact = []
    for r in localities:
        k = (r["postcode"], r["suburb"].lower())
        if k in seen:
            continue
        seen.add(k)
        compact.append([r["postcode"], r["suburb"], r["lat"], r["lng"]])
    compact.sort(key=lambda x: (x[0], x[1].lower()))
    return compact


def build_services(by_pc):
    def svc(**kw):
        has_pin = kw.pop("has_pin", True)
        suburb = kw.get("suburb")
        postcode = kw.get("postcode")
        if has_pin:
            lat, lng, src = lookup(by_pc, suburb, postcode)
        else:
            lat, lng, src = None, None, None
        return {
            "id": kw["id"],
            "name": kw["name"],
            "org": kw["org"],
            "kind": kw.get("kind", "clc"),
            "statewide": kw.get("statewide", False),
            "address": kw.get("address"),
            "suburb": suburb,
            "postcode": str(postcode).zfill(4) if postcode else None,
            "state": "VIC",
            "lat": lat,
            "lng": lng,
            "coordSource": src,
            "phones": kw["phones"],
            "url": kw["url"],
            "sourceUrl": kw["sourceUrl"],
            "categories": kw.get("categories", GENERAL),
            "catchmentPostcodes": kw.get("catchmentPostcodes"),
            "audience": kw.get("audience"),
            "notes": kw.get("notes"),
            "hours": kw.get("hours"),
            "verified": True,
            "verifiedOn": VERIFIED,
        }

    services = []
    vla_offices = [
        ("vla-melbourne", "Victoria Legal Aid — Melbourne office", "Level 9, 570 Bourke St", "Melbourne", "3000",
         phones(("Legal Help", "1300 792 387")), "8am–6pm, Monday to Friday; closed on public holidays"),
        ("vla-broadmeadows", "Victoria Legal Aid — Broadmeadows office",
         "Level 1, Building 1, Broadmeadows Station Centre, 1100 Pascoe Vale Rd", "Broadmeadows", "3047",
         phones(("Office", "(03) 9302 8777")), None),
        ("vla-dandenong", "Victoria Legal Aid — Dandenong office", "Ground floor, 14 Mason Street", "Dandenong", "3175",
         phones(("Office", "(03) 9767 7111")), None),
        ("vla-frankston", "Victoria Legal Aid — Frankston office", "405 Nepean Highway", "Frankston", "3199",
         phones(("Office", "(03) 9784 5222")), None),
        ("vla-ringwood", "Victoria Legal Aid — Ringwood office", "23 Ringwood St", "Ringwood", "3134",
         phones(("Office", "(03) 9259 5444")), None),
        ("vla-sunshine", "Victoria Legal Aid — Sunshine office", "Level 2, 12 Clarke St", "Sunshine", "3020",
         phones(("Office", "(03) 9300 5333")), None),
        ("vla-ballarat", "Victoria Legal Aid — Ballarat office", "106 Market Street", "Ballarat", "3350",
         phones(("Office", "(03) 5329 6222"), ("Toll free", "1800 081 719")), None),
        ("vla-bairnsdale", "Victoria Legal Aid — Bairnsdale office", "87A Main St", "Bairnsdale", "3875",
         phones(("Office", "(03) 5153 6444")), None),
        ("vla-bendigo", "Victoria Legal Aid — Bendigo office", "424 Hargreaves St", "Bendigo", "3550",
         phones(("Office", "(03) 5448 2333"), ("Toll free", "1800 254 500")), None),
        ("vla-geelong", "Victoria Legal Aid — Geelong office", "Level 2, 199 Moorabool St", "Geelong", "3220",
         phones(("Office", "(03) 5226 5666"), ("Toll free", "1800 196 200")), None),
        ("vla-horsham", "Victoria Legal Aid — Horsham office", "29 Darlot St", "Horsham", "3400",
         phones(("Office", "(03) 5381 6000"), ("Toll free", "1800 177 638")), None),
        ("vla-mildura", "Victoria Legal Aid — Mildura office", "125 Ninth St", "Mildura", "3500",
         phones(("Office", "(03) 5055 4001")), None),
        ("vla-morwell", "Victoria Legal Aid — Morwell office", "4 Chapel St", "Morwell", "3840",
         phones(("Office", "(03) 5126 6444")), None),
        ("vla-shepparton", "Victoria Legal Aid — Shepparton office", "320–322 Wyndham St", "Shepparton", "3630",
         phones(("Office", "(03) 5823 6200")), None),
        ("vla-warrnambool", "Victoria Legal Aid — Warrnambool office", "185 Fairy St", "Warrnambool", "3280",
         phones(("Office", "(03) 5559 7222"), ("Toll free", "1800 651 022")), None),
    ]
    for id_, name, addr, suburb, pc, ph, hours in vla_offices:
        services.append(svc(
            id=id_, name=name, org="Victoria Legal Aid", kind="vla",
            address=addr, suburb=suburb, postcode=pc, phones=ph, url=VLA, sourceUrl=VLA,
            notes=VLA_NOTE, hours=hours or "Make an appointment before visiting.",
        ))

    clcs = [
        dict(id="imcl-north-melbourne", name="Inner Melbourne Community Legal — North Melbourne",
             org="Inner Melbourne Community Legal", address="2/508 Queensberry Street",
             suburb="North Melbourne", postcode="3051", phones=phones(("Office", "(03) 9328 1885")),
             url="https://imcl.org.au/contact-us", sourceUrl="https://imcl.org.au/contact-us",
             hours="9am–5pm, Monday to Friday; closed 1–1.30pm for lunch. Appointment only — call before attending.",
             notes="The centre will ask a few questions to see if you are eligible. It cannot give legal advice by email or social media."),
        dict(id="imcl-kensington", name="Inner Melbourne Community Legal — Kensington",
             org="Inner Melbourne Community Legal", address="22 Bellair Street",
             suburb="Kensington", postcode="3031", phones=phones(("Office", "(03) 9328 1885")),
             url="https://imcl.org.au/contact-us", sourceUrl="https://imcl.org.au/contact-us",
             hours="9am–5pm, Monday to Friday; closed 1–1.30pm for lunch. Appointment only — call before attending.",
             notes="The centre will ask a few questions to see if you are eligible. It cannot give legal advice by email or social media."),
        dict(id="fls-fitzroy", name="Fitzroy Legal Service", org="Fitzroy Legal Service",
             address="Level 4, Fitzroy Town Hall, 201 Napier Street (access via the laneway at 126 Moor Street)",
             suburb="Fitzroy", postcode="3065", phones=phones(("Office", "(03) 9419 3744")),
             url="https://www.fls.org.au/contact-us/", sourceUrl="https://www.fls.org.au/contact-us/",
             hours="The office closes between 1pm and 2pm for lunch.",
             notes="The official page says staff cannot give legal advice over the phone, but they can assess whether they can help and arrange an appointment."),
        dict(id="nclc-broadmeadows", name="Northern Community Legal Centre — Broadmeadows",
             org="Northern Community Legal Centre",
             address="Level 3, Building 2, 1100 Pascoe Vale Road", suburb="Broadmeadows", postcode="3047",
             phones=phones(("Office", "(03) 9310 4376")),
             url="https://www.northernclc.org.au/contact", sourceUrl="https://www.northernclc.org.au/contact"),
        dict(id="nclc-wallan", name="Northern Community Legal Centre — Wallan",
             org="Northern Community Legal Centre", address="42/80 Bentinck Street",
             suburb="Wallan", postcode="3756", phones=phones(("Office", "(03) 9310 4376")),
             url="https://www.northernclc.org.au/contact", sourceUrl="https://www.northernclc.org.au/contact"),
        dict(id="pclc-frankston", name="Peninsula Community Legal Centre — Frankston (head office)",
             org="Peninsula Community Legal Centre", address="441 Nepean Highway",
             suburb="Frankston", postcode="3199",
             phones=phones(("Office", "(03) 9783 3600"), ("From 059 area", "1800 064 784")),
             url="https://pclc.org.au/contact-us/", sourceUrl="https://pclc.org.au/contact-us/",
             hours="Monday to Friday, 9am to 5pm.",
             notes="The official page says the centre does not give legal advice by email. The 1800 number is listed for the 059 area only."),
        dict(id="pclc-bentleigh", name="Peninsula Community Legal Centre — Bentleigh",
             org="Peninsula Community Legal Centre", address="751 Centre Road",
             suburb="East Bentleigh", postcode="3165",
             phones=phones(("Office", "(03) 9783 3600"), ("From 059 area", "1800 064 784")),
             url="https://pclc.org.au/contact-us/", sourceUrl="https://pclc.org.au/contact-us/",
             hours="Monday to Thursday, 9.30am to 4.30pm."),
        dict(id="pclc-cranbourne", name="Peninsula Community Legal Centre — Cranbourne",
             org="Peninsula Community Legal Centre", address="65 Berwick-Cranbourne Road",
             suburb="Cranbourne East", postcode="3977",
             phones=phones(("Office", "(03) 9783 3600"), ("From 059 area", "1800 064 784")),
             url="https://pclc.org.au/contact-us/", sourceUrl="https://pclc.org.au/contact-us/",
             hours="Monday to Friday, 9am to 5pm."),
        dict(id="pclc-rosebud", name="Peninsula Community Legal Centre — Rosebud",
             org="Peninsula Community Legal Centre", address="Suite 1, 16 Ninth Avenue",
             suburb="Rosebud", postcode="3939",
             phones=phones(("Office", "(03) 9783 3600"), ("From 059 area", "1800 064 784")),
             url="https://pclc.org.au/contact-us/", sourceUrl="https://pclc.org.au/contact-us/"),
        dict(id="smls-springvale", name="South-East Monash Legal Service — Springvale",
             org="South-East Monash Legal Service", address="5 Osborne Avenue",
             suburb="Springvale", postcode="3171", phones=phones(("Springvale branch", "(03) 9545 7400")),
             url="https://www.smls.org.au/contact-us/", sourceUrl="https://www.smls.org.au/contact-us/",
             notes="The official page says the service does not have geographical boundaries, but encourages people from the Greater City of Dandenong, City of Casey and Shire of Cardinia to seek its assistance."),
        dict(id="smls-narre-warren", name="South-East Monash Legal Service — Narre Warren",
             org="South-East Monash Legal Service", address="Suite 1, Level 2, 64 Victor Crescent",
             suburb="Narre Warren", postcode="3805", phones=phones(("Narre Warren branch", "(03) 9038 8002")),
             url="https://www.smls.org.au/contact-us/", sourceUrl="https://www.smls.org.au/contact-us/",
             notes="The official page says the service does not have geographical boundaries, but encourages people from the Greater City of Dandenong, City of Casey and Shire of Cardinia to seek its assistance."),
        dict(id="southside-stkilda", name="Southside Justice", org="Southside Justice",
             address="118A Carlisle St", suburb="St Kilda", postcode="3182",
             phones=phones(("Office", "(03) 7037 3200")),
             url="https://southsidejustice.org.au/contact/", sourceUrl="https://southsidejustice.org.au/contact/",
             notes="The official page also says you can call TIS National on 131 450 and ask to speak to Southside Justice on (03) 7037 3200."),
        dict(id="barwon-belmont", name="Barwon Community Legal Service", org="Barwon Community Legal Service",
             address="Level 1, 63 Thomson Street", suburb="Belmont", postcode="3216",
             phones=phones(("Office", "1300 430 599")),
             url="https://www.barwoncommunitylegal.org.au/contact",
             sourceUrl="https://www.barwoncommunitylegal.org.au/contact",
             notes="This office is in Belmont, near Geelong. Call before visiting."),
        dict(id="allied-ballarat", name="Allied Justice — Ballarat",
             org="Allied Justice (Ballarat & Grampians Community Legal Service)",
             address="40 Camp Street", suburb="Ballarat", postcode="3350",
             phones=phones(("Office", "(03) 5331 5999"), ("Toll free", "1800 466 488")),
             url="https://www.alliedjustice.org.au/", sourceUrl="https://www.alliedjustice.org.au/",
             notes="The official site’s ‘In person’ directions and a 21 August 2026 ‘We have moved’ notice list 40 Camp Street, Ballarat. An older 5 Chancery Lane listing still appears on the same site; use Camp Street and confirm when you call."),
        dict(id="allied-horsham", name="Allied Justice — Horsham",
             org="Allied Justice (Ballarat & Grampians Community Legal Service)",
             address="91A Wilson Street", suburb="Horsham", postcode="3400",
             phones=phones(("Office", "(03) 5331 5999"), ("Toll free", "1800 466 488")),
             url="https://www.alliedjustice.org.au/", sourceUrl="https://www.alliedjustice.org.au/",
             notes="Horsham office hours may vary. Call before visiting."),
        dict(id="lcclc-bendigo", name="Loddon Campaspe Community Legal Centre (ARC Justice) — Bendigo",
             org="ARC Justice", address="171 Hargreaves St", suburb="Bendigo", postcode="3550",
             phones=phones(("Office", "(03) 5445 0909"), ("Freecall", "1800 450 909")),
             url="https://arcjustice.org.au/contact/", sourceUrl="https://arcjustice.org.au/contact/"),
        dict(id="gvclc-shepparton", name="Goulburn Valley Community Legal Centre (ARC Justice) — Shepparton",
             org="ARC Justice", address="Suite 1/1 High St", suburb="Shepparton", postcode="3630",
             phones=phones(("Office", "(03) 5831 0900"), ("Freecall", "1800 310 900")),
             url="https://arcjustice.org.au/contact/", sourceUrl="https://arcjustice.org.au/contact/"),
        dict(id="housing-justice-bendigo", name="Housing Justice (ARC Justice) — Bendigo",
             org="ARC Justice", address="171 Hargreaves St", suburb="Bendigo", postcode="3550",
             phones=phones(("Office", "(03) 5445 0990"), ("Freecall", "1800 450 990")),
             url="https://arcjustice.org.au/contact/", sourceUrl="https://arcjustice.org.au/contact/",
             categories=["housing", "unsure"],
             notes="This ARC Justice program is listed for housing legal help."),
        dict(id="gcls-morwell", name="Gippsland Community Legal Service — Morwell",
             org="Gippsland Community Legal Service", address="190 Commercial Road",
             suburb="Morwell", postcode="3840",
             phones=phones(("Advice line", "1800 004 402"), ("Office", "(03) 5135 9550")),
             url="https://www.gcls.org.au/", sourceUrl="https://www.gcls.org.au/",
             notes="The official page describes a telephone advice line, usually the same day."),
        dict(id="hrcls-wodonga", name="Hume Riverina Community Legal Service — Wodonga",
             org="Hume Riverina Community Legal Service",
             address="Level 1, 9 Stanley Street", suburb="Wodonga", postcode="3689",
             phones=phones(("Office", "(02) 6055 8090")),
             url="https://hrcls.org.au/contact/", sourceUrl="https://hrcls.org.au/contact/",
             notes="A generalist, place-based, cross-border community legal centre for north-east Victoria and the southern Riverina of New South Wales. The official page uses Wodonga, Vic 3689 as the published postcode."),
        dict(id="communityplus-keilor", name="commUnity+ Legal — Keilor Downs", org="commUnity+",
             address="Level 2, 90 Taylors Road", suburb="Keilor Downs", postcode="3038",
             phones=phones(("Legal line", "(03) 8312 2020"), ("commUnity+", "1800 266 675")),
             url="https://www.comm-unityplus.org.au/contact", sourceUrl="https://www.comm-unityplus.org.au/contact",
             notes="The official contact page lists (03) 8312 2020 for commUnity+ Legal and 1800 266 675 as the organisation’s main number. Opening hours vary — call first."),
        dict(id="mvls-ascot-vale", name="Moonee Valley Legal Service", org="Moonee Valley Legal Service",
             address="13A Wingate Ave", suburb="Ascot Vale", postcode="3032",
             phones=phones(("Reception", "(03) 9376 7929")),
             url="https://mvls.org.au/contact/", sourceUrl="https://mvls.org.au/contact/",
             notes="Call reception to book an appointment."),
        dict(id="wcc-epping", name="Whittlesea Community Connections — Epping",
             org="Whittlesea Community Connections",
             address="Level 1, Tenancy 1B Pacific Epping, 571–583 High Street",
             suburb="Epping", postcode="3076", phones=phones(("Office", "(03) 9401 6666")),
             url="https://www.whittleseacommunityconnections.org.au/",
             sourceUrl="https://www.whittleseacommunityconnections.org.au/",
             hours="Monday to Friday, 9am to 5pm.",
             notes="Ask for the legal service when you call. This is the organisation’s published main number and address."),
        dict(id="youthlaw-carlton", name="Youthlaw", org="Youthlaw",
             address="RMIT, Building 97, Level 2/106-108 Victoria St", suburb="Carlton", postcode="3053",
             phones=phones(("Helpline", "(03) 9113 9500")),
             url="https://youthlaw.org.au/contact/", sourceUrl="https://youthlaw.org.au/contact/",
             hours="Monday to Friday, 9am–4:30pm.",
             audience="People in Victoria aged under 25",
             categories=["crime", "family", "housing", "money", "work", "gov", "unsure"],
             notes="Legal help for young people in Victoria aged under 25."),
        dict(id="vals-preston", name="Victorian Aboriginal Legal Service",
             org="Victorian Aboriginal Legal Service", kind="specialist", statewide=True,
             address="273 High St", suburb="Preston", postcode="3072",
             phones=phones(("Urgent advice / main line", "1800 064 865")),
             url="https://www.vals.org.au/contact-us/", sourceUrl="https://www.vals.org.au/contact-us/",
             audience="Aboriginal and Torres Strait Islander people",
             categories=["family", "crime", "housing", "gov", "money", "unsure"],
             notes="For Aboriginal and Torres Strait Islander people. The official page says: if you need urgent advice, call 1800 064 865."),
        dict(id="djirra-abbotsford", name="Djirra", org="Djirra", kind="specialist", statewide=True,
             address="292 Hoddle St", suburb="Abbotsford", postcode="3067",
             phones=phones(("Djirra", "1800 354 772")),
             url="https://djirra.org.au/", sourceUrl="https://djirra.org.au/",
             audience="Aboriginal and Torres Strait Islander people, including people experiencing family violence",
             categories=["family", "crime", "unsure"],
             notes="Djirra provides legal and family-violence support for Aboriginal and Torres Strait Islander people. Confirm current intake when you call."),
        dict(id="refugee-legal-melbourne", name="Refugee Legal", org="Refugee Legal",
             kind="specialist", statewide=True,
             address="Level 5, 333 Exhibition Street", suburb="Melbourne", postcode="3000",
             phones=phones(
                 ("Telephone advice (Wed & Fri, 10am–2pm)", "(03) 9413 0100"),
                 ("General telephone", "(03) 9413 0101"),
             ),
             url="https://refugeelegal.org.au/", sourceUrl="https://refugeelegal.org.au/",
             categories=["immigration", "unsure"],
             notes="The official page lists a telephone advice line on (03) 9413 0100, Wednesday and Friday, 10am to 2pm, and a general number (03) 9413 0101."),
    ]
    for row in clcs:
        services.append(svc(**row))

    specialists = [
        dict(id="wlsv-statewide", name="Women’s Legal Service Victoria",
             org="Women’s Legal Service Victoria",
             phones=phones(("Legal help", "1800 133 302"), ("Office", "(03) 8622 0600")),
             url="https://www.womenslegal.org.au/get-help/", sourceUrl="https://www.womenslegal.org.au/get-help/",
             categories=["family", "unsure"], audience="Women and non-binary people",
             notes="No public street address was published on the official get-help page (a PO Box only). You can call 1800 133 302, or call TIS National on 131 450 and ask to speak to Women’s Legal Service Victoria on 1800 133 302."),
        dict(id="jobwatch-statewide", name="JobWatch", org="JobWatch",
             phones=phones(("Melbourne metro", "(03) 9662 1933"), ("Regional VIC, QLD and TAS", "1800 331 617")),
             url="https://jobwatch.org.au/contact/", sourceUrl="https://jobwatch.org.au/contact/",
             categories=["work", "unsure"], hours="9am–5pm, Monday to Friday.",
             notes="A free telephone information service for workers. The official page says JobWatch cannot give advice by email. No public street address was published on the contact page."),
        dict(id="ssrv-statewide", name="Social Security Rights Victoria", org="Social Security Rights Victoria",
             phones=phones(("SSRV", "(03) 9481 0355")),
             url="https://www.ssrv.org.au/contact/", sourceUrl="https://www.ssrv.org.au/contact/",
             categories=["gov", "money", "unsure"],
             notes="For social security and Centrelink-related legal issues. The official contact page also mentions ASSIST (03 9481 0655 / 1800 094 164) as a worker helpline; the public SSRV number used here is (03) 9481 0355. You can call TIS National on 131 450 and ask them to call SSRV. No public street address was published on the contact page."),
        dict(id="seniors-rights-statewide", name="Seniors Rights Victoria", org="Seniors Rights Victoria",
             phones=phones(("Elder abuse helpline", "1300 368 821")),
             url="https://seniorsrights.org.au/", sourceUrl="https://seniorsrights.org.au/",
             categories=["family", "housing", "money", "gov", "unsure"],
             audience="Older people, including people experiencing elder abuse",
             notes="The official homepage says: if you are in Victoria and experiencing elder abuse, call the confidential helpline on 1300 368 821. No public main-office street address was verified on that page."),
        dict(id="justice-connect-statewide", name="Justice Connect", org="Justice Connect",
             phones=phones(("Melbourne office", "(03) 8636 4400")),
             url="https://justiceconnect.org.au/help/", sourceUrl="https://justiceconnect.org.au/contact-us/",
             categories=["work", "housing", "money", "gov", "unsure"],
             notes="The official contact page asks people to apply for legal help online and says requests by email are not accepted. Only a PO Box (Melbourne VIC 8007) was published, not a street address for visits."),
    ]
    for row in specialists:
        row.update(kind="specialist", statewide=True, has_pin=False)
        services.append(svc(**row))
    return services


def main():
    DATA.mkdir(exist_ok=True)
    localities, by_pc = load_postcodes()
    compact = compact_places(localities)
    services = build_services(by_pc)
    meta = {
        "verifiedOn": VERIFIED,
        "verifiedOnLabel": "3 December 2026",
        "finders": {
            "vla": {
                "name": "Victoria Legal Aid — Our offices",
                "url": VLA,
                "label": "Official, up-to-date Victoria Legal Aid office list",
            },
            "fclc": {
                "name": "Federation of Community Legal Centres — Find a legal centre",
                "url": "https://www.fclc.org.au/find_a_community_legal_centre",
                "label": "Official, up-to-date community legal centre finder",
            },
        },
        "excluded": [
            {"name": "Victoria Legal Aid — Wodonga",
             "reason": "The official offices page (updated 10 September 2026) says Wodonga is currently taking referrals only and does not publish a street address.",
             "sourceUrl": VLA, "phoneMentioned": "(02) 6043 7099"},
            {"name": "Eastern Community Legal Centre",
             "reason": "The official website could not be fetched in this check (connection closed / no HTTP response), so address and phone were not verified and are not displayed."},
            {"name": "WEstjustice",
             "reason": "The official website returned a shell page without a verifiable address or phone in this check, so it is not displayed."},
            {"name": "Mallee Family Care Community Legal Centre",
             "reason": "The official website returned HTTP 500 in this check, so address and phone were not verified and are not displayed."},
            {"name": "Tenants Victoria",
             "reason": "A clear public intake phone and street address could not be verified on the official pages fetched in this check, so it is not displayed."},
            {"name": "inTouch Women’s Legal Centre",
             "reason": "The official website returned HTTP 520 in this check, so it is not displayed."},
            {"name": "Consumer Action Law Centre",
             "reason": "A dedicated official contact/get-help page with a clearly labelled intake number was not verified in this check, so it is not displayed."},
        ],
        "coordNote": "Latitude and longitude are suburb or postcode centroids from a public Australian postcode gazetteer, used only to sort nearby services in the browser. They are not surveyed door coordinates.",
        "services": services,
    }
    (DATA / "services.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    pc_obj = {
        "state": "VIC",
        "source": "Public Australian postcode gazetteer (place name, postcode, latitude, longitude), filtered to state_code=VIC. Used only in the browser to match a suburb or postcode to a point.",
        "places": compact,
    }
    (DATA / "vic-postcodes.json").write_text(json.dumps(pc_obj, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    (DATA / "services.js").write_text(
        "window.NAV_SERVICES = " + json.dumps(meta, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    (DATA / "vic-postcodes.js").write_text(
        "window.NAV_POSTCODES = " + json.dumps(compact, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print("services", len(services), "with pins", sum(1 for s in services if s["lat"] is not None), "places", len(compact))


if __name__ == "__main__":
    main()
