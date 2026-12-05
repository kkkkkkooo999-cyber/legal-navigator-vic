# Verified official numbers, addresses and URLs

Checked on 3 December 2026 (Asia/Kuala_Lumpur). Only phone numbers and addresses that appeared on these official pages are shown in the tool. Service locations are street-level map points: each service address was geocoded once, ahead of time, with OpenStreetMap Nominatim (so a service pin is near its street address). The person’s own place is only the middle of their postcode or suburb, so every distance shown is a rough straight-line **estimate** and is rounded (for example “about 5 km”).

The dataset is static and can go stale. The results screen links to the official live finders and shows a last-verified date. Re-check weekly with:

```bash
python3 tools/legal-nav-verify.py        # also runs every night in GitHub Actions and writes data/status.json
```

## Official live finders (authoritative, up to date)

| Finder | URL |
|---|---|
| Victoria Legal Aid — Our offices | https://www.legalaid.vic.gov.au/our-offices (page updated 10 September 2026) |
| Federation of Community Legal Centres — Find a community legal centre | https://www.fclc.org.au/find_a_community_legal_centre |

## Statewide and emergency

| What | Number / URL | Official page | Fetched |
|---|---|---|---|
| Emergency | 000 | [vic.gov.au family violence statewide support services](https://www.vic.gov.au/family-violence-statewide-support-services) (updated 27 August 2026) | 3 Dec 2026 |
| Safe Steps | 1800 015 188 (24/7) | Same vic.gov.au page | 3 Dec 2026 |
| Victoria Legal Aid — Legal Help | 1300 792 387, 8am–6pm weekdays, closed public holidays; free interpreter when you call | [Speak to us](https://www.legalaid.vic.gov.au/speak-to-us) (updated 11 June 2026) | 3 Dec 2026 |
| TIS National (Translating and Interpreting Service) | 131 450; phone interpreting available 24 hours a day | [Phone interpreting](https://www.tisnational.gov.au/en/Our-services/Language-services/Phone-interpreting) | 3 Dec 2026 |
| LIV Find Your Lawyer | 03 9607 9550, 9am–12:30pm and 1:30pm–4pm business days | [liv.asn.au/referral](https://www.liv.asn.au/referral) | 3 Dec 2026 |

Do not use ATIS 1800 131 450 in this tool (that number is for registered agency clients). Do not use the LIV switchboard 03 9607 9311 as the referral line. No stable LIV URL that pre-filters by area of law was verified, so the tool links to the referral search and tells people they can search by location and area of law.

## Victoria Legal Aid offices

All from https://www.legalaid.vic.gov.au/our-offices (updated 10 September 2026). Wodonga is **excluded** (referrals only; no street address on that page). Phone mentioned there: (02) 6043 7099.

| Office | Address | Phone(s) |
|---|---|---|
| Melbourne | Level 9, 570 Bourke St, Melbourne VIC 3000 | 1300 792 387 |
| Broadmeadows | Level 1, Building 1, Broadmeadows Station Centre, 1100 Pascoe Vale Rd, Broadmeadows VIC 3047 | (03) 9302 8777 |
| Dandenong | Ground floor, 14 Mason Street, Dandenong VIC 3175 | (03) 9767 7111 |
| Frankston | 405 Nepean Highway, Frankston VIC 3199 | (03) 9784 5222 |
| Ringwood | 23 Ringwood St, Ringwood VIC 3134 | (03) 9259 5444 |
| Sunshine | Level 2, 12 Clarke St, Sunshine VIC 3020 | (03) 9300 5333 |
| Ballarat | 106 Market Street, Ballarat VIC 3350 | (03) 5329 6222; toll free 1800 081 719 |
| Bairnsdale | 87A Main St, Bairnsdale VIC 3875 | (03) 5153 6444 |
| Bendigo | 424 Hargreaves St, Bendigo VIC 3550 | (03) 5448 2333; toll free 1800 254 500 |
| Geelong | Level 2, 199 Moorabool St, Geelong VIC 3220 | (03) 5226 5666; toll free 1800 196 200 |
| Horsham | 29 Darlot St, Horsham VIC 3400 | (03) 5381 6000; toll free 1800 177 638 |
| Mildura | 125 Ninth St, Mildura VIC 3500 | (03) 5055 4001 |
| Morwell | 4 Chapel St, Morwell VIC 3840 | (03) 5126 6444 |
| Shepparton | 320–322 Wyndham St, Shepparton VIC 3630 | (03) 5823 6200 |
| Warrnambool | 185 Fairy St, Warrnambool VIC 3280 | (03) 5559 7222; toll free 1800 651 022 |

## Community legal centres and specialists in the dataset

Each record’s `sourceUrl` in `data/services.json` is the official page used to verify phone and address. Summary:

- Inner Melbourne Community Legal — (03) 9328 1885; 2/508 Queensberry Street, North Melbourne VIC 3051; 22 Bellair Street, Kensington VIC 3031. https://imcl.org.au/contact-us
- Fitzroy Legal Service — (03) 9419 3744; Level 4, Fitzroy Town Hall, 201 Napier Street, Fitzroy VIC 3065. https://www.fls.org.au/contact-us/
- Northern Community Legal Centre — (03) 9310 4376; Level 3, Building 2, 1100 Pascoe Vale Road, Broadmeadows VIC 3047; 42/80 Bentinck Street, Wallan VIC 3756. https://www.northernclc.org.au/contact
- Peninsula Community Legal Centre — (03) 9783 3600; 1800 064 784 (059 area only). Frankston, East Bentleigh, Cranbourne East, Rosebud addresses as listed on https://pclc.org.au/contact-us/
- South-East Monash Legal Service — Springvale (03) 9545 7400, 5 Osborne Avenue, Springvale VIC 3171; Narre Warren (03) 9038 8002, Suite 1, Level 2, 64 Victor Crescent, Narre Warren VIC 3805. https://www.smls.org.au/contact-us/
- Southside Justice — (03) 7037 3200; 118A Carlisle St, St Kilda VIC 3182. https://southsidejustice.org.au/contact/
- Barwon Community Legal Service — 1300 430 599; Level 1, 63 Thomson Street, Belmont VIC 3216. https://www.barwoncommunitylegal.org.au/contact
- Allied Justice — (03) 5331 5999 / 1800 466 488; 40 Camp Street, Ballarat VIC 3350 (current “in person” / 21 August 2026 move notice; an older 5 Chancery Lane listing remains on the same site); 91A Wilson Street, Horsham VIC 3400. https://www.alliedjustice.org.au/
- ARC Justice — Loddon Campaspe CLC, 171 Hargreaves St, Bendigo VIC 3550, (03) 5445 0909 / 1800 450 909; Goulburn Valley CLC, Suite 1/1 High St, Shepparton VIC 3630, (03) 5831 0900 / 1800 310 900; Housing Justice, 171 Hargreaves St, Bendigo, (03) 5445 0990 / 1800 450 990. https://arcjustice.org.au/contact/
- Gippsland Community Legal Service — 1800 004 402 / (03) 5135 9550; 190 Commercial Road, Morwell VIC 3840. https://www.gcls.org.au/
- Hume Riverina Community Legal Service — (02) 6055 8090; Level 1, 9 Stanley Street, Wodonga, official postcode VIC 3689. https://hrcls.org.au/contact/
- commUnity+ Legal — (03) 8312 2020 and 1800 266 675; Level 2, 90 Taylors Road, Keilor Downs VIC 3038. https://www.comm-unityplus.org.au/contact
- Moonee Valley Legal Service — (03) 9376 7929; 13A Wingate Ave, Ascot Vale VIC 3032. https://mvls.org.au/contact/
- Whittlesea Community Connections — (03) 9401 6666; Level 1, Tenancy 1B Pacific Epping, 571–583 High Street, Epping VIC 3076. https://www.whittleseacommunityconnections.org.au/
- Youthlaw — (03) 9113 9500; RMIT, Building 97, Level 2/106-108 Victoria St, Carlton VIC 3053. For people under 25. https://youthlaw.org.au/contact/
- Victorian Aboriginal Legal Service — 1800 064 865; 273 High St, Preston VIC 3072. https://www.vals.org.au/contact-us/ (1300 796 344 on that page is a VLSB+C complaints number, not used)
- Djirra — 1800 354 772; 292 Hoddle St, Abbotsford VIC 3067. https://djirra.org.au/
- Refugee Legal — advice (03) 9413 0100 (Wed & Fri 10am–2pm); general (03) 9413 0101; Level 5, 333 Exhibition Street, Melbourne VIC 3000. https://refugeelegal.org.au/
- Women’s Legal Service Victoria — 1800 133 302 / (03) 8622 0600 (no public street address; PO Box only). https://www.womenslegal.org.au/get-help/
- JobWatch — Melbourne metro (03) 9662 1933; regional VIC, QLD and TAS 1800 331 617; 9am–5pm weekdays. No street address on the contact page. https://jobwatch.org.au/contact/
- Social Security Rights Victoria — (03) 9481 0355. https://www.ssrv.org.au/contact/
- Seniors Rights Victoria — 1300 368 821. https://seniorsrights.org.au/
- Justice Connect — (03) 8636 4400; apply online; PO Box only. https://justiceconnect.org.au/help/ and https://justiceconnect.org.au/contact-us/

## Not displayed (unverified in this check)

Eastern Community Legal Centre (site could not be fetched); Mallee Family Care Community Legal Centre (HTTP 500); Tenants Victoria (no clearly labelled intake phone/address on fetched pages); inTouch (HTTP 520); Consumer Action Law Centre (no clearly labelled official intake page verified). FCLC administration (03) 9652 1501 is not a public legal helpline.

## What the 3 December 2026 audit found and fixed

Every service was re-read against its official pages (65 pages saved), and every street address was geocoded with OSM Nominatim (1 request a second). Errors found:

| Service | Error | Fix |
|---|---|---|
| commUnity+ Legal | The Keilor Downs entry was a **postal** address. The legal office is 30 East Esplanade, St Albans 3021, (03) 8592 9077. | Replaced (`communityplus-st-albans`). |
| Southside Justice | Shown as a walk-in / call service. The official page says **referral only**. | `noDirectCall`: the call button goes to VLA Legal Help 1300 792 387. |
| Women’s Legal Service Victoria | Official site: applications for legal help are **closed until 4 January 2027**. | Shown as closed with the date; reopens by itself after that date. |
| Djirra | Audience was “all Aboriginal people”. The official page says Aboriginal women, their children and gender-diverse people. | Audience corrected (`aboriginal_women`). |
| Hume Riverina CLS | Wrong postcode (3689, the PO box). Street address is in 3690. | Fixed. |
| Allied Justice (Ballarat) | The official site gives two different addresses (Chancery Lane and 40 Camp Street). | Flagged “call first”. |
| Seniors Rights Victoria | Scope and age were wrong. The service is about elder abuse, for people 60+ (45+ for Aboriginal and Torres Strait Islander people). | Corrected. |
| JobWatch | Shown as giving advice. The official page says it gives **information**, not advice. | Badge “Information, not advice”. |
| VLA and many CLCs | Category “all problems” for every service. | Each service now has only the problem types in its own official scope list. Unclear scope is `scopeUnverified` and shown as “maybe”. |
| All | Pins were suburb centroids, up to about 2.2 km off. | Every address geocoded with Nominatim (`coordQuality: street`). |

The old check script reported 43 of 47 services as failed. All 43 were false alarms from its own brittle address matching. The new script compares phone digits on the official pages and does not guess addresses.

## Postcode and suburb data (location accuracy)

- File: **GeoNames postal codes, Australia** (https://download.geonames.org/export/zip/AU.zip), licence **Creative Commons Attribution 4.0** (credit: GeoNames, www.geonames.org). Victorian rows only (`data-src/geonames-AU-vic.tsv`): 3,537 places in 749 postcodes, with coordinates and council area (LGA). This replaced the earlier Matthew Proctor file on 4 December 2026 because that file had **no published licence**, its precise coordinates came from the Google Maps API, and it contained a joke row (9999 NORTH POLE) that the site accepted as a real postcode.
- Only real Victorian postcodes (3000–3999, 8000–8999) are kept, with coordinates inside Victoria. Anything else (for example 9999, 2000, 0000, 3999) is refused with a message; the site never defaults to Melbourne CBD.
- GeoNames sometimes matches a place name to a same-named place elsewhere. 88 localities were more than 40 km from the median of their own postcode. Five were corrected with OpenStreetMap Nominatim results (© OpenStreetMap contributors, ODbL, `data-src/geonames-outlier-fixes.json`); the other 83 use the postcode centre. No other correction is applied.
- One postcode can have many suburbs. The tool asks the person to pick a suburb, or to type their suburb, or to keep using the postcode only (then it uses the middle of the postcode area and says distances can be off).
- “Use my location”: the accuracy is shown. If the accuracy is worse than 5 km, or the point is outside Victoria, it is **not used** and the person is asked for a postcode.
- Council area (LGA) is one value per suburb from GeoNames (the council now named Merri-bek is called that). Border suburbs can be wrong. Rules for services that only help people in an area (“must live, work or study in …”): the service is shown as a main result only if the place is in the area; if the place is within 12 km of the area but not in it, the service is moved to “Not sure these match” and is never first; farther away it is hidden. Moonee Valley Legal Service also uses the council’s official suburb list (https://www.vic.gov.au/know-your-council-moonee-valley-city-council).
- Train stations and landmarks for typed search: **GeoNames Australia gazetteer** (same AU dump, licence **CC BY 4.0**, credit GeoNames, www.geonames.org), filtered to Victoria (`data-src/geonames-AU-vic-landmarks.tsv`) and snapped to a bundled suburb/postcode. A short hand list of commonly used names in Chinese, Korean, Japanese, Vietnamese and Arabic for well-known suburbs is in `data-src/suburb-script-aliases.json`.
- All lookups run in the browser against `data/vic-postcodes.js`, `data/vic-landmarks.js` and `data/vic-name-aliases.js`. No geocoding service is called while the site is used. “Directions in Google Maps” is an ordinary link with only the service address (never the visitor’s origin).

## Language ranking (recent data, not only the 2021 Census)

Method: a language is offered if it ranks high in (a) the 2021 Census (everyone living in Victoria; older and settled communities), or (b) recent arrivals to Victoria, or (c) it is the main language of a large recent visa group. Recent evidence, all saved on the box under `/workspace/legal-nav-audit/ha/`:

1. **Settlement of new arrivals in Victoria, financial year 2025-26 (Department of Social Services settlement data).** Settlers by main language, all streams. Source: DSS Settlement Reports, https://www.dss.gov.au/settlement-services-programs-and-policy/settlement-reports (landing page; the workbook is `dss-fy2526.xlsx`).
2. **Home Affairs, Student visa and Working Holiday Maker program reports to 31 December 2025.** National: top student-visa grant countries were China 37,500, India 34,512, Nepal 23,072, Bangladesh 10,502, Philippines 6,993. Working Holiday / Work and Holiday arrangements include Japan, Korea, Taiwan, Hong Kong, Germany, France, Italy, Thailand, Indonesia, Vietnam, Brazil. Source: https://www.homeaffairs.gov.au/research-and-statistics/statistics/visa-statistics/study and .../work/working-holiday-maker. These reports give national figures, not Victoria-only figures.
3. **Home Affairs Migration Program Report 2025-26** (permanent migration by citizenship): India 37,948; China 10,525; Nepal 9,648; Philippines 8,071; Vietnam 2,541; Brazil 2,195. Source: https://www.homeaffairs.gov.au/research-and-statistics/statistics/visa-statistics/live/migration-program.
4. **Victorian Refugee Health Network, Data Bulletin Q3 2025:** humanitarian arrivals in Victoria by language (Arabic, Dari, Pashto, Hazaragi, Tamil, Burmese, Karen, Farsi, Urdu, Swahili, Tigrinya). Source: https://refugeehealthnetwork.org.au.
5. **2021 Census** (ABS GCP_2.xlsx, table G13c), as before, for long-settled communities.

Ranking of the languages offered, by DSS FY2025-26 Victorian settlers whose main language it is (Census-only languages are marked “Census”):

| Rank | Language | DSS 2025-26 VIC settlers | Why it is offered |
|---|---|---|---|
| 1 | zh-Hans / zh-Hant (Mandarin, Cantonese…) | 11,027 | Recent arrivals and Census |
| 2 | Punjabi | 8,398 | Recent arrivals and Census |
| 3 | Hindi | 6,536 | Recent arrivals and Census |
| 4 | Sinhala | 4,112 | Recent arrivals and Census |
| 5 | Urdu | 3,985 | Recent arrivals and Census |
| 6 | Filipino | 3,342 | Recent arrivals and Census |
| 7 | Dari (incl. Hazaragi speakers) | 3,279 | Recent arrivals and Census |
| 8 | Nepali | 3,207 | Student visas #3 (23,072 grants), Migration Program, settlement |
| 9 | Vietnamese | 3,188 | Recent arrivals and Census |
| 10 | Gujarati | 3,023 | Recent arrivals and Census |
| 11 | Arabic | 2,969 | Recent arrivals and Census |
| 12 | Tamil | 2,221 | Recent arrivals and Census |
| 13 | Telugu | 1,987 | Recent arrivals and Census |
| 14 | Persian (Farsi) | 1,944 | Recent arrivals and Census |
| 15 | Malayalam | 1,872 | Recent arrivals and Census |
| 16 | Spanish | 1,833 | Recent arrivals and Census |
| 17 | Pashto | 1,525 | Humanitarian arrivals |
| 18 | Indonesian | 1,464 | Work and Holiday, students, Census |
| 19 | Thai | 1,178 | Work and Holiday, Census |
| 20 | Bengali | 1,026 | Recent arrivals and Census |
| 21 | Marathi | 606 | Recent arrivals and Census |
| 22 | Khmer | 590 | Recent arrivals and Census |
| 23 | Korean | 564 | Census + Working Holiday + students; the owner asked for it |
| 24 | Burmese | 465 | Humanitarian arrivals (Burmese) |
| 25 | Portuguese | 461 | Brazil: Migration Program and Work and Holiday |
| 26 | Swahili | 450 | Humanitarian arrivals and student visas (Kenya) |
| 27 | Turkish | 351 | Census + humanitarian |
| 28 | Japanese | 265 | Census + Working Holiday; the owner asked for it |
| 29 | French | 260 | Census + Working Holiday |
| 30 | Russian | 251 | Census |
| 31 | Italian | 238 | Census (older community) |
| 32 | German | 141 | Census + Working Holiday |
| 33 | Somali | 139 | Humanitarian arrivals; the owner asked |
| 34 | Greek | 74 | Census (older community) |
| 35 | Macedonian | 66 | Census |
| 36 | Serbian | 29 | Census |
| 37 | Croatian | 12 | Census |

Not offered, and why: **Karen** (529 settlers), **Hazaragi** (no standard written form; Dari is offered), **Tigrinya** (203), **Amharic** (144), **Rohingya** and the Chin languages (very low MT quality). For these, and any other language, the tool shows the free **TIS National 131 450** interpreter line and Victoria Legal Aid’s own translated pages. English is always the original; every other language shows a machine-translation note.

Total languages in the picker = those with a complete (95% or more) machine-translated pack in `data-src/i18n-coverage.json`. Packs are drafted by a machine-translation model (no person reviews them), validated by script (same `{placeholders}`, right script, no markup), and cached by the hash of the English text, so only changed strings are re-translated (`python3 tools/build_i18n.py translate`).


## Westjustice (added 3 December 2026, Asia/Kuala_Lumpur)

Previously excluded because the website returned a JavaScript shell with no phone or address in the HTML. Rechecked the official public site (not `/api/`, which robots.txt disallows): contact details are published on https://www.westjustice.org.au/contact-us and in the public site bundle, and program areas on https://www.westjustice.org.au/get-help (lastmod 24 November 2026 on the sitemap).

- Sunshine office — Level 7, 12 Clarke Street, Sunshine VIC 3020. Same street address as the VLA Sunshine building (Nominatim: −37.78618, 144.83337).
- Werribee office — Shop 1/8 Watton St, Werribee VIC 3030 (Nominatim: −37.90031, 144.66254).
- Phone (03) 9749 7720. Office hours Monday–Friday 9:00am–1:00pm and 2:00pm–5:00pm; phone hours 9:30am–1:00pm and 2:00pm–4:30pm. Advice by appointment only.
- Official get-help programs used for categories (not invented): Workers’ Rights (work); Economic & Housing Rights — “tenancy, consumer, civil and financial counselling” and “rent, housing or debts” (housing, money); family violence; motor vehicle accidents (injury). Catchment: people in the western suburbs of Melbourne who live, work or study there.
- ABN was not matched in this check, so no ABN status is recorded yet.

## Moonee Valley Legal Service and ARC Justice — official scope (rechecked 3 December 2026)

- MVLS “We can help with” list on https://mvls.org.au/legal-advice/: citizenship; consumer issues; crime (minor offences); debt; discrimination; employment; family law (separation and children); family violence / intervention orders; fines and infringements; guardianship; motor vehicle accidents; personal safety intervention orders; power of attorney (advice only); tenancy (tenants only, including a public-housing clinic); victims of crime compensation; wills and probate (advice only); free migration service (subject to approval). Categories in the app follow this list. The earlier `scopeUnverified` flag was removed because the official list is clear.
- ARC Justice / Loddon Campaspe and Goulburn Valley CLCs, https://arcjustice.org.au/legal-help/: “family violence, child protection, family law and general civil law matters”; the intake form lists criminal law, family law, child protection and other matters; the home page also refers to housing, credit and debt as civil matters often linked to family violence. Money and crime are therefore mapped as official categories; housing stays a “maybe” because Housing Justice is the dedicated tenancy program (https://arcjustice.org.au/get-help/housing-help/).

## Private lawyers (what the tool does and does not do)

- **No individual lawyer or firm is copied, listed, ranked or rated.** The Law Institute of Victoria’s `robots.txt` disallows `/api/` and no licence to copy its directory is published, so the tool links out. It shows the words to search for (suburb and area of law), the official **LIV Find Your Lawyer** search (https://www.liv.asn.au/referral: filters for language, after hours, no win no fee, free or pro bono, and Accredited Specialist; up to three referrals, each a free consultation of up to 30 minutes with no advice given; phone 03 9607 9550, 9am-12:30pm and 1:30pm-4pm on business days), the **LIV Accredited Specialist directory** (https://www.liv.asn.au/asdirectory), and the **VLSB+C Register of Lawyers** (https://lsbc.vic.gov.au/register-of-lawyers), plus the VLSB+C disciplinary information page (https://lsbc.vic.gov.au/consumers/registers-lawyers/information-about-lawyer-disciplinary-action).
- Counts: 0 individual lawyers listed (0 at tier T1, T2, T3 or T4). Organisation-level services listed: 47, all with ABN Lookup and website/phone checks (below).
- Tips shown (generic, not advice): ask how fees are charged (fixed, hourly, no win no fee); say the other party’s name early so conflicts can be checked; ask if they take legal aid.

## Closure and liveness checks (`tools/legal-nav-verify.py`, run nightly by GitHub Actions)

- **Website loads** (retry; bot-challenge pages count as “unknown”, never as a failure).
- **Phone listed appears** on the service’s official pages (digits compared).
- **ABN Lookup status “Active”** via https://abr.business.gov.au/ABN/View (ABNs in `tools/abns.json`; 22 organisations matched by exact entity name, 2 organisations (Seniors Rights Victoria, Social Security Rights Victoria) have no separate ABN found and are not ABN-checked). Cancelled means excluded.
- **Outbound links** written in the app (LIV, VLSB+C, Fair Work, VLA pages…) are fetched; dead ones are listed in `data/status.json` → `deadLinks`.
- A service is hidden (`hide: true`) only after the same failure on **2 nights in a row**, and comes back when the check passes. Open GitHub issues labelled `wrong-info` are counted and shown to the reviewer; they never hide anything alone.
- **Not automated (cannot or must not be):** the VLSB+C practising-certificate and disciplinary registers (a protected, anti-bot form; they list individual lawyers, not our organisations); LIV directories (link-out only); AustLII (not used; no judgment counts are shown).

## Time limits and federal routing

- Unfair dismissal: an application must be lodged with the Fair Work Commission within **21 days** after the dismissal takes effect. https://www.fwc.gov.au/timeframe-lodgment (checked 3 December 2026). Shown only for work problems, as a generic reminder.
- Fair Work Infoline **13 13 94**, 8am to 5:30pm Monday to Friday except public holidays: https://www.fairwork.gov.au/about-us/contact-us/call-us.
- Legal Aid NSW LawAccess **1300 888 529** for New South Wales matters (border towns). Family law is national: Federal Circuit and Family Court of Australia, https://www.fcfcoa.gov.au/.
- Not verified: no sourced rule is shown for a person “held by police”. The screen only says to call Legal Help (VLA says a worker or support person can phone for you).

## Other sources used for the interface

- VLA, preparing to see a lawyer: https://www.legalaid.vic.gov.au/where-you-can-get-free-legal-advice (documents, a list of questions, health care card, proof of income).
- VLA Legal Help hours and “call early”, “a worker can phone for you”: https://www.legalaid.vic.gov.au/how-we-can-help-english-translation and https://www.legalaid.vic.gov.au/speak-to-us.
- Safe Steps 1800 015 188 (24 hours) and 000 for emergencies; tenant advice lines (03) 9416 2577 and 1800 068 860 as listed on the Fitzroy Legal Service page.

## Affiliate disclosure

One link to **LawDepot** (https://www.lawdepot.com/?pid=pg-W2JD6V5YUA-generaltextlink, affiliate id pg-W2JD6V5YUA) is shown near the bottom of the results under “Legal documents (not advice)”, labelled that we may earn a commission, with `rel="sponsored"`. It never changes the order of any list. No Lawpath link yet (application pending).

## Privacy

The postcode or suburb, the problem chosen, and (if used) the device location are handled in the browser only. They are not stored or sent: no cookies, no localStorage, no analytics, no third-party scripts, a strict Content-Security-Policy (`connect-src 'self'`), and no geocoding service is called while the site is used. A headless-browser test records every network request in a full session and fails if any leaves the site’s own origin or carries a typed value (`test/browser.test.mjs`). The only thing fetched is the site’s own `data/status.json`. “Something wrong?” opens a pre-filled GitHub issue form that holds only the service id and the topic; the person must not write a story there, and GitHub is a separate company (stated in the privacy notice on the page).

## Languages shipped in this build
English plus 37 machine-translated interfaces (308 UI keys, ship threshold 95% coverage). Shipped: zh-Hans, zh-Hant, vi, el, pa, it, ar, hi, si, es, ur, tr, ta, mk, fil, ko, ja, ne, gu, te, ml, id, th, fa, prs, ps, bn, mr, km, my, so, pt, fr, ru, hr, de, sw. Serbian (sr) is not shipped yet (about 77% coverage); the picker lists it under “more languages are coming”, and the page falls back to English plus TIS National 131 450. Machine-translation note is shown on every non-English language.


## Added and corrected on 4 December 2026 (owner desktop test)

- **Allied Justice (Ballarat)**: official address is 5 Chancery Lane, Ballarat VIC 3350 (not 40 Camp Street). Phone (03) 5331 5999 and 1800 466 488, Monday to Friday 9am–5pm, serving the Central Highlands and Wimmera. Its “What we do” page lists family violence, family law and renting/tenancy; its “What we don’t do” page lists crime, debt and employment, so only family and housing are mapped. Source: https://www.alliedjustice.org.au/what-we-do
- **Westjustice**: eligibility is for people in the western suburbs; we read this as the councils Maribyrnong, Brimbank, Wyndham, Hobsons Bay and Melton (**our reading; unconfirmed**). Hours Monday–Friday 9am–1pm and 2pm–5pm (closed 1–2pm); the phone is answered 9:30am–1pm and 2pm–4:30pm. Housing and money are mapped; work and family are “maybe”. The phone number is not on the public page the automatic check can read (the page is built by script), so the check flags it.
- **Tenants Victoria** added (it had been left out earlier). Renter Support Line (03) 9416 2577 and Social Housing and Rooming House Priority Line 1800 068 860, weekdays 9:30am–12:30pm and 2:30pm–4:30pm, Tuesdays until 6:30pm. Source: https://tenantsvic.org.au/contact-us/ and https://tenantsvic.org.au/eligibility/
- **Gippsland CLS** now only helps people in Gippsland (its site: “all areas of Gippsland”); it was ranking for Melbourne.
- **Hume Riverina CLS**: street address Level 1, 9 Stanley Street, Wodonga **3690**; the earlier note that said 3689 was removed.
- **commUnity+ Legal (St Albans)**: (03) 8592 9077 and 1800 266 675; the (03) 8312 2020 number in an old note was removed. https://www.comm-unityplus.org.au/home/legal-services/contact-legal/
- **Help Before Court** needs a court date 14 days or more away: confirmed on https://www.legalaid.vic.gov.au/help-before-court-criminal-charges and /speak-to-us.
- **LIV referral service**: up to 3 referral letters; each gives a free consultation of up to 30 minutes in which no legal advice is offered; any advice or work after that is at standard fees; show the letter. Phone (03) 9607 9550, 9am–12:30pm and 1:30pm–4pm on business days. https://www.liv.asn.au/referral
- **Police custody** panel: two phone calls (lawyer and friend/relative) with a private space, a qualified interpreter paid by police, police must tell VALS (24-hour custody service). https://www.legalaid.vic.gov.au/being-arrested and https://www.vals.org.au/community-justice-programs/custody-notification-officers/
- **Fair Work** link used on the site: https://www.fwc.gov.au/timeframe-lodgment (21 days for a dismissal dispute). It opens in a browser; the Fair Work Commission blocks command-line fetches with HTTP 403.
