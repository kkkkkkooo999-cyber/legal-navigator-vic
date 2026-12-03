# Verified official numbers, addresses and URLs

Checked on 3 December 2026 (Asia/Kuala_Lumpur). Only phone numbers and addresses that appeared on these official pages are shown in the tool. Coordinates are suburb or postcode centroids used only to sort “nearby” results; they are not surveyed door positions.

The dataset is static and can go stale. The results screen links to the official live finders and shows a last-verified date. Re-check weekly with:

```bash
python3 /workspace/scripts/legal-nav-verify.py
```

Optional: `--services /workspace/products/legal-navigator-vic/data/services.json --out /tmp/legal-nav-verify-report.md`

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

Eastern Community Legal Centre (site could not be fetched); WEstjustice (shell page, no phone/address extracted); Mallee Family Care Community Legal Centre (HTTP 500); Tenants Victoria (no clearly labelled intake phone/address on fetched pages); inTouch (HTTP 520); Consumer Action Law Centre (no clearly labelled official intake page verified). FCLC administration (03) 9652 1501 is not a public legal helpline.

## Languages

Top languages used at home in Victoria, other than English, from the **2021 Census** ABS General Community Profile for Victoria (state/territory code 2), table G13c (persons), file [GCP_2.xlsx](https://www.abs.gov.au/census/find-census-data/community-profiles/2021/2/download/GCP_2.xlsx), also linked from https://www.abs.gov.au/census/find-census-data/community-profiles/2021/2. The 2021 Census is the latest published language ranking used here (the 2026 Census language tables were not used).

Persons (column Total): Mandarin 221,798; Vietnamese 118,801; Greek 107,158; Punjabi 104,949; Italian 92,320; Arabic 91,441; Cantonese 82,432; Hindi 66,930; Sinhalese 49,501; Spanish 43,181; Urdu 38,084; Turkish 34,864; Tamil 34,123; Macedonian 29,356; Tagalog 29,044. Simplified Chinese is included as a written form for Mandarin. Filipino / Tagalog is offered as one written option. Non-English UI text is machine-translated in plain language and marked as such. Full string packs in data/i18n.json are present for all 16 picker languages (en, zh-Hans, zh-Hant, vi, el, pa, it, ar, hi, si, es, ur, tr, ta, mk, fil). Arabic and Urdu are marked RTL. Draft machine translation via the local gem wrapper was not used for this pass because the Gemini free-tier quota returned HTTP 429; packs were written in plain language and are still labelled machine-translated.

## Privacy

The postcode/suburb, optional description, and (if used) device location are handled in the browser only. They are not stored or sent. “Use my location” uses the browser Geolocation API on this page; this site does not transmit the coordinates.
