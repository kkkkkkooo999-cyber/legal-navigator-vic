#!/usr/bin/env python3
"""Nightly / weekly live check of every service in data/services.json. Writes data/status.json.

Checks per service (all from official public pages, no logins):
  web    official website loads (HTTP < 400). Bot-challenge pages (403/429/503 or "One moment") count as "unknown", never as a failure.
  phone  every listed phone number appears on the official source page (digits compared). Only checked if the page loaded and was not a bot-challenge.
  abn    ABN Lookup (abr.business.gov.au) shows the entity as Active (not Cancelled). ABNs come from tools/abns.json (run --discover to fill it).
  stale  closedUntil date (intake closed) is read from services.json.

Not automated (no machine access allowed or possible):
  * VLSB+C practising-certificate register: a protected form (anti-bot, POST). It lists individual lawyers, not our organisations.
    The site links out to it. Any future individual-lawyer listing must be checked by a person (or by the lawyer's own link).
  * VLSB+C / VCAT disciplinary register: same.
  * LIV Find Your Lawyer / Accredited Specialist: the LIV robots.txt disallows /api/ and no licence to copy is published. Link-out only.

A service gets hide=true only on a *confirmed* failure: ABN Cancelled, site down (HTTP 404/410/DNS) or phone missing on a page that loaded,
on 2 nights in a row (blips never hide a service). Hidden services come back by themselves when the check passes again.
Open GitHub issues labelled wrong-info are counted and reported for the reviewer. They never hide anything by themselves.

Usage:
  python3 tools/legal-nav-verify.py                 # check and write data/status.json
  python3 tools/legal-nav-verify.py --discover      # find ABNs by exact entity name and write tools/abns.json (then review by hand)
  python3 tools/legal-nav-verify.py --only vla-melbourne --no-write
Exit code: 0 always when it ran (the workflow commits the result); 2 if the dataset could not be read.
"""
from __future__ import annotations
import argparse, html, json, re, socket, ssl, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
SERVICES = ROOT / "data" / "services.json"
STATUS = ROOT / "data" / "status.json"
ABNS = ROOT / "tools" / "abns.json"
REPO = "kkkkkkooo999-cyber/legal-navigator-vic"
UA = "legal-nav-verify/2.0 (+https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/; nightly official-page check; contact via GitHub issues)"
HIDE_AFTER = 2  # consecutive failed nights
BOT_MARKERS = ("one moment, please", "checking your browser", "attention required", "enable javascript and cookies", "access denied", "request rejected", "just a moment")


def fetch(url: str, timeout: int = 25, tries: int = 2):
    """Return (status, text, kind) where kind in ok|blocked|down|error."""
    last = (0, "", "error")
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,*/*;q=0.8", "Accept-Language": "en-AU,en;q=0.8"})
            with urllib.request.urlopen(req, timeout=timeout, context=ssl.create_default_context()) as r:
                raw = r.read(2_500_000)
                text = raw.decode(r.headers.get_content_charset() or "utf-8", "replace")
                low = text[:4000].lower()
                if any(m in low for m in BOT_MARKERS) and len(text) < 20000:
                    return r.status, text, "blocked"
                return r.status, text, "ok"
        except urllib.error.HTTPError as e:
            if e.code in (404, 410): last = (e.code, "", "down")
            elif e.code in (401, 403, 429, 503, 999): last = (e.code, "", "blocked")
            else: last = (e.code, "", "error")
        except (socket.gaierror,) as e:
            last = (0, "", "down")
        except Exception as e:
            last = (0, str(e)[:80], "error")
        time.sleep(2 + 2 * i)
    return last


def page_digits(text: str) -> str:
    t = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style).*?</\1>", " ", text)))
    t = t.replace("+61 ", "0").replace("+61", "0")
    return re.sub(r"\D", "", t)


def phone_in_text(text: str, tel: str) -> bool:
    """True if the phone number appears in raw text (e.g. a JS bundle), allowing spaces/dots/dashes/brackets between digits and +61 / 0 prefixes."""
    d = re.sub(r"\D", "", tel)
    if len(d) < 8: return False
    local = d[1:] if d.startswith("0") else d
    sep = r"[^0-9A-Za-z]{0,3}"
    body = sep.join(re.escape(c) for c in local)
    prefix = r"(?:0|\+?\s?61)" + sep + r"(?:\(?0\)?" + sep + r")?" if d.startswith("0") else ""  # 1300 / 1800 numbers have no 0 or +61 prefix
    return re.search(r"(?<![0-9])" + prefix + body + r"(?![0-9])", text) is not None


def same_origin_scripts(url: str, page: str, limit: int = 6):
    """Same-origin <script src> URLs of an HTML page (for single-page sites whose HTML is only a shell)."""
    host = urllib.parse.urlparse(url).netloc
    out = []
    for m in re.finditer(r'''(?is)<script[^>]+src=["']([^"']+)["']''', page):
        u = urllib.parse.urljoin(url, html.unescape(m.group(1)))
        if urllib.parse.urlparse(u).netloc == host and u not in out: out.append(u)
    return out[:limit]


def abn_status(abn: str):
    digits = re.sub(r"\D", "", abn)
    status, text, kind = fetch(f"https://abr.business.gov.au/ABN/View?abn={digits}")
    if kind != "ok": return "unknown", None
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text)))
    m = re.search(r"ABN status:?\s*(Active|Cancelled)", t, re.I)
    name = re.search(r"Entity name:?\s*(.+?)\s+ABN status", t)
    return (m.group(1).title() if m else "unknown"), (name.group(1).strip() if name else None)


def discover(services):
    existing = json.loads(ABNS.read_text()) if ABNS.exists() else {}
    orgs = sorted({s["org"] for s in services})
    for org in orgs:
        if org in existing: continue
        q = urllib.parse.quote_plus(org)
        status, text, kind = fetch(f"https://abr.business.gov.au/Search/ResultsActive?SearchText={q}")
        time.sleep(1.5)
        if kind != "ok": print("??", org, kind); continue
        t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text)))
        hits = re.findall(r"(\d{2} \d{3} \d{3} \d{3}) Active (.+?) (Entity Name|Business Name|Trading Name) (\d{4}) (\w{2,3})", t)
        def nm(x): return re.sub(r"\b(inc|incorporated|ltd|pty)\b\.?", "", re.sub(r"[^a-z0-9 ]", " ", x.lower().replace("&", " and "))).split()
        want = nm(org)
        exact = [h for h in hits if h[4] == "VIC" and nm(h[1]) == want]
        abns_found = sorted({h[0] for h in exact})
        if len(abns_found) == 1: existing[org] = {"abn": abns_found[0], "name": exact[0][1], "note": "normalised exact entity-name match, VIC (check by hand)"}
        else: print("no unique exact match:", org, [(h[0], h[1], h[4]) for h in hits[:4]])
    ABNS.write_text(json.dumps(existing, indent=1, ensure_ascii=False) + "\n")
    print("wrote", ABNS, len(existing), "of", len(orgs), "orgs have an ABN")


def open_wrong_info_issues():
    try:
        status, text, kind = fetch(f"https://api.github.com/repos/{REPO}/issues?labels=wrong-info&state=open&per_page=100")
        if kind != "ok": return {}
        counts = {}
        for it in json.loads(text):
            m = re.match(r"Wrong info: ([\w\-]+) \((\w+)\)", it.get("title", ""))
            if m: counts.setdefault(m.group(1), []).append(m.group(2))
        return counts
    except Exception:
        return {}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--discover", action="store_true"); ap.add_argument("--only"); ap.add_argument("--no-write", action="store_true")
    ap.add_argument("--services", default=str(SERVICES)); ap.add_argument("--out", default=str(STATUS))
    a = ap.parse_args()
    try: services = json.loads(Path(a.services).read_text())["services"]
    except Exception as e: print("cannot read dataset:", e); sys.exit(2)
    if a.discover: return discover(services)
    abns = json.loads(ABNS.read_text()) if ABNS.exists() else {}
    prev = {}
    try: prev = json.loads(Path(a.out).read_text()).get("services", {})
    except Exception: pass
    issues = open_wrong_info_issues()
    today = datetime.now(ZoneInfo("Australia/Melbourne")).strftime("%Y-%m-%d")
    out, abn_cache = {}, {}
    for s in services:
        if a.only and s["id"] != a.only: continue
        p = prev.get(s["id"], {})
        res = {"web": "unknown", "phone": "unknown", "abn": "n/a", "reasons": []}
        urls = [u for u in dict.fromkeys([s.get("sourceUrl"), s.get("scopeUrl"), s.get("url")]) if u]
        texts, pages = [], []
        for u in urls:
            status, text, kind = fetch(u)
            time.sleep(1)
            if kind == "ok": texts.append(text); pages.append((u, text)); res["web"] = "ok"
            elif kind == "down" and res["web"] != "ok": res["web"] = "down"
            elif kind == "error" and res["web"] == "unknown": res["web"] = "error"
        if texts:
            digits = " ".join(page_digits(t) for t in texts)  # a phone may be on any of the service's official pages
            missing = [ph for ph in s.get("phones", []) if re.sub(r"\D", "", ph["tel"]) not in digits]
            if missing:
                # Single-page sites (e.g. westjustice.org.au) ship an empty HTML shell; the phone is in their own JS bundle.
                # Only same-origin scripts are read, and only for phones the HTML did not contain. A number that is truly gone stays "missing".
                bundles = []
                for u, pg in pages:
                    for su in same_origin_scripts(u, pg):
                        if su in [b[0] for b in bundles]: continue
                        st2, js, kd2 = fetch(su, tries=1); time.sleep(1)
                        if kd2 == "ok": bundles.append((su, js))
                still = [ph for ph in missing if not any(phone_in_text(js, ph["tel"]) for _, js in bundles)]
                if len(still) < len(missing): res["phoneVia"] = "script"
                missing = still
            missing = [ph["number"] for ph in missing]
            res["phone"] = "ok" if not missing else "missing"
            if missing: res["phoneMissing"] = missing
        info = abns.get(s["org"])
        if info:
            if info["abn"] not in abn_cache: abn_cache[info["abn"]] = abn_status(info["abn"]); time.sleep(1)
            st, nm = abn_cache[info["abn"]]
            res["abn"] = st.lower(); res["abnNumber"] = info["abn"]
        fail = []
        if res["web"] == "down" and not texts: fail.append("website_down")
        if res["phone"] == "missing": fail.append("phone_not_on_official_page")
        if res["abn"] == "cancelled": fail.append("abn_cancelled")
        streak = 0 if not fail else (p.get("failStreak", 0) if p.get("checkedOn") == today and p.get("failStreak") else p.get("failStreak", 0) + 1)  # same-day re-runs never add a night
        res.update({"checkedOn": today, "fail": fail, "failStreak": streak, "hide": bool(fail) and streak >= HIDE_AFTER,
                    "lastOk": today if not fail and res["web"] == "ok" else p.get("lastOk")})
        if fail: res["reasons"] = fail
        if issues.get(s["id"]): res["openReports"] = sorted(set(issues[s["id"]]))
        out[s["id"]] = res
        print(f'{s["id"]:34} web={res["web"]:8} phone={res["phone"]:8} abn={res["abn"]:10} {"HIDE" if res["hide"] else ("flag:" + ",".join(fail) if fail else "")}')
    # outbound links written in app.js (LIV, VLSB+C, Fair Work, TIS, VLA pages...) must not be dead
    links = {}
    appjs = (ROOT / "app.js").read_text()
    for u in sorted(set(re.findall(r"https://[A-Za-z0-9./_\-]+(?:\?[A-Za-z0-9=&_\-]+)?", appjs))):
        if any(x in u for x in ("github.com", "openstreetmap.org", "bom.gov.au", "lawdepot.com")) or a.only: continue
        st, tx, kd = fetch(u, tries=1); time.sleep(1)
        links[u] = "ok" if kd == "ok" else ("down" if kd == "down" else "unknown")
    status = {"checkedOn": today, "links": links, "deadLinks": [u for u, v in links.items() if v == "down"], "checkedAt": datetime.now(ZoneInfo("Australia/Melbourne")).isoformat(timespec="minutes"),
              "method": "tools/legal-nav-verify.py (official pages, ABN Lookup). VLSB+C and disciplinary registers are link-out only.",
              "hiddenCount": sum(1 for v in out.values() if v["hide"]), "services": out}
    if not a.no_write:
        Path(a.out).write_text(json.dumps(status, indent=1, ensure_ascii=False) + "\n")
        print("wrote", a.out)
    print(f'checked {len(out)}; hidden {status["hiddenCount"]}; flagged {sum(1 for v in out.values() if v["fail"])}')


if __name__ == "__main__":
    main()
