#!/usr/bin/env python3
"""Re-check official phone numbers and addresses for the Victoria legal navigator.

Refetches each service's official source page (no browser) and reports whether
the published phone numbers and address fragments still appear.

Usage:
  python3 /workspace/scripts/legal-nav-verify.py
  python3 /workspace/scripts/legal-nav-verify.py --services /path/to/services.json --out /tmp/legal-nav-verify-report.md

Exit codes: 0 if every displayed service still matches; 1 if any check failed;
2 if the dataset could not be read.
"""
from __future__ import annotations

import argparse
import json
import re
import ssl
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

DEFAULT_SERVICES = Path("/workspace/products/legal-navigator-vic/data/services.json")
UA = (
    "legal-nav-verify/1.0 (+https://kkkkkkooo999-cyber.github.io/legal-navigator-vic/; "
    "weekly official-page re-check)"
)


def digits(s: str) -> str:
    d = re.sub(r"\D", "", s or "")
    if d.startswith("61") and len(d) >= 10:
        d = "0" + d[2:]
    return d


def address_fragments(address: str, suburb: str | None, postcode: str | None) -> list[str]:
    frags = []
    if address:
        # Use the street-number + street-name portion when possible.
        compact = re.sub(r"\s+", " ", address).strip()
        # Drop leading level / suite noise for a second, stricter token.
        m = re.search(
            r"(\d+[A-Z]?[\/\-]?\d*\s+[^,]+?(?:Street|St|Road|Rd|Highway|Hwy|Avenue|Ave|Drive|Dr|Lane|Parade|Pde|Place|Pl|Boulevard|Blvd|Terrace|Tce|Way|Court|Ct|Crescent|Cres|Square|Sq|Centre|Center)\b)",
            compact,
            re.I,
        )
        if m:
            frags.append(m.group(1))
        else:
            frags.append(compact)
    if suburb:
        frags.append(suburb)
    if postcode:
        frags.append(str(postcode))
    # unique, keep order
    out, seen = [], set()
    for f in frags:
        k = f.lower()
        if k not in seen:
            seen.add(k)
            out.append(f)
    return out


def normalize_html(raw: bytes) -> str:
    text = raw.decode("utf-8", "replace")
    text = re.sub(r"(?is)<script[^>]*>.*?</script>", " ", text)
    text = re.sub(r"(?is)<style[^>]*>.*?</style>", " ", text)
    text = re.sub(r"(?s)<[^>]+>", " ", text)
    text = re.sub(r"&nbsp;|&#160;", " ", text)
    text = re.sub(r"&#(?:x?[0-9a-fA-F]+);", " ", text)
    return re.sub(r"\s+", " ", text)


def phone_in_page(number: str, text: str, raw_text: str) -> bool:
    want = digits(number)
    if not want:
        return False
    hay_digits = digits(text)
    if want in hay_digits:
        return True
    # spaced official formats
    raw_digits = digits(raw_text)
    return want in raw_digits


def fragment_in_page(frag: str, text: str) -> bool:
    # Case-insensitive, collapse whitespace and allow St / Street variants already chosen.
    pattern = re.sub(r"\s+", r"\\s+", re.escape(frag))
    return re.search(pattern, text, re.I) is not None


def fetch(url: str, timeout: int, ctx: ssl.SSLContext) -> tuple[int | None, bytes, str | None]:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml"})
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            return resp.status, resp.read(), resp.geturl()
    except urllib.error.HTTPError as e:
        body = b""
        try:
            body = e.read()
        except Exception:
            pass
        return e.code, body, None
    except Exception as e:
        return None, b"", f"{type(e).__name__}: {e}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Re-check official phones and addresses.")
    parser.add_argument("--services", type=Path, default=DEFAULT_SERVICES)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument("--timeout", type=int, default=25)
    args = parser.parse_args()
    if not args.services.exists():
        print(f"ERROR: cannot read {args.services}", file=sys.stderr)
        return 2
    data = json.loads(args.services.read_text(encoding="utf-8"))
    services = data.get("services") or []
    tz = ZoneInfo("Asia/Kuala_Lumpur")
    now = datetime.now(tz)
    stamp = now.strftime("%Y-%m-%d %H:%M MYT (Asia/Kuala_Lumpur)")

    ctx = ssl.create_default_context()
    results = []
    failures = []
    cache: dict[str, tuple[int | None, bytes, str | None]] = {}

    for svc in services:
        url = svc.get("sourceUrl") or svc.get("url")
        row = {
            "id": svc.get("id"),
            "name": svc.get("name"),
            "url": url,
            "status": None,
            "phones_ok": [],
            "phones_fail": [],
            "address_ok": [],
            "address_fail": [],
            "error": None,
        }
        if not url:
            row["error"] = "No sourceUrl"
            failures.append(row)
            results.append(row)
            continue
        if url not in cache:
            cache[url] = fetch(url, args.timeout, ctx)
        status, body, err = cache[url]
        row["status"] = status
        if err and not body:
            row["error"] = err
            failures.append(row)
            results.append(row)
            continue
        if status != 200 or not body:
            row["error"] = err or f"HTTP {status}"
            failures.append(row)
            results.append(row)
            continue
        raw_text = body.decode("utf-8", "replace")
        text = normalize_html(body)
        for ph in svc.get("phones") or []:
            number = ph.get("number") or ""
            if phone_in_page(number, text, raw_text):
                row["phones_ok"].append(number)
            else:
                row["phones_fail"].append(number)
        if svc.get("address"):
            for frag in address_fragments(svc.get("address"), svc.get("suburb"), svc.get("postcode")):
                if fragment_in_page(frag, text) or fragment_in_page(frag, raw_text):
                    row["address_ok"].append(frag)
                else:
                    row["address_fail"].append(frag)
        if row["phones_fail"] or row["address_fail"] or row["error"]:
            failures.append(row)
        results.append(row)

    lines = [
        f"# Victoria legal navigator — official page re-check",
        "",
        f"Checked: {stamp}",
        f"Dataset: `{args.services}` (dataset verifiedOn: {data.get('verifiedOn', 'unknown')})",
        f"Services checked: {len(results)}",
        f"Failures: {len(failures)}",
        f"Unique official URLs fetched: {len(cache)}",
        "",
    ]
    if failures:
        lines.append("## Failures")
        lines.append("")
        for row in failures:
            lines.append(f"- **{row['name']}** (`{row['id']}`)")
            lines.append(f"  - URL: {row['url']} (HTTP {row['status']})")
            if row["error"]:
                lines.append(f"  - Error: {row['error']}")
            if row["phones_fail"]:
                lines.append(f"  - Missing phones: {', '.join(row['phones_fail'])}")
            if row["address_fail"]:
                lines.append(f"  - Missing address fragments: {', '.join(row['address_fail'])}")
        lines.append("")
    lines.append("## All services")
    lines.append("")
    lines.append("| Service | HTTP | Phones | Address | Result |")
    lines.append("|---|---|---|---|---|")
    for row in results:
        if row["error"] and not row["phones_ok"] and not row["address_ok"]:
            result = "FAIL"
        elif row["phones_fail"] or row["address_fail"] or row["error"]:
            result = "FAIL"
        else:
            result = "OK"
        ph = f"{len(row['phones_ok'])} ok" + (f", missing {', '.join(row['phones_fail'])}" if row["phones_fail"] else "")
        ad = "n/a" if not (row["address_ok"] or row["address_fail"] or (data and False)) else (
            f"{len(row['address_ok'])} ok" + (f", missing {', '.join(row['address_fail'])}" if row["address_fail"] else "")
        )
        if not row["address_ok"] and not row["address_fail"]:
            ad = "n/a (no street address in dataset)"
        lines.append(f"| {row['name']} | {row['status'] or '—'} | {ph} | {ad} | {result} |")

    report = "\n".join(lines) + "\n"
    if args.out is None:
        out = Path("/tmp/legal-nav-verify-report.md")
    else:
        out = args.out
    out.write_text(report, encoding="utf-8")
    fail_path = out.with_name(out.stem + "-failures.json")
    fail_path.write_text(json.dumps({"checked": stamp, "failures": failures}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(report)
    print(f"Wrote {out}")
    print(f"Wrote {fail_path}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
