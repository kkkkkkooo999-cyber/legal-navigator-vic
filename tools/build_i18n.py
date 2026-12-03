#!/usr/bin/env python3
"""Build data/i18n.json + data/i18n.js.
English (tools/en_strings.py) is the source. Other languages are machine-translated drafts made with the Gemini CLI
(`gem`), cached in data-src/i18n/<code>.json, validated (JSON, every key, same {placeholders}, right script) and
stored with the hash of the English text they came from, so only changed strings are re-translated."""
import json, re, subprocess, sys, hashlib, os, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from en_strings import EN
CACHE = os.path.join(ROOT, 'data-src', 'i18n'); os.makedirs(CACHE, exist_ok=True)
# code, English label, native name, rtl, script regex (None = Latin/any)
LANGS = [
 ('en','English','English',0,None),
 ('zh-Hans','Chinese (Simplified)','简体中文',0,r'[\u4e00-\u9fff]'),
 ('zh-Hant','Chinese (Traditional)','繁體中文',0,r'[\u4e00-\u9fff]'),
 ('vi','Vietnamese','Tiếng Việt',0,None),
 ('el','Greek','Ελληνικά',0,r'[\u0370-\u03ff]'),
 ('pa','Punjabi','ਪੰਜਾਬੀ',0,r'[\u0a00-\u0a7f]'),
 ('it','Italian','Italiano',0,None),
 ('ar','Arabic','العربية',1,r'[\u0600-\u06ff]'),
 ('hi','Hindi','हिन्दी',0,r'[\u0900-\u097f]'),
 ('si','Sinhala','සිංහල',0,r'[\u0d80-\u0dff]'),
 ('es','Spanish','Español',0,None),
 ('ur','Urdu','اردو',1,r'[\u0600-\u06ff]'),
 ('tr','Turkish','Türkçe',0,None),
 ('ta','Tamil','தமிழ்',0,r'[\u0b80-\u0bff]'),
 ('mk','Macedonian','Македонски',0,r'[\u0400-\u04ff]'),
 ('fil','Filipino','Filipino',0,None),
 ('ko','Korean','한국어',0,r'[\uac00-\ud7af]'),
 ('ja','Japanese','日本語',0,r'[\u3040-\u30ff\u4e00-\u9fff]'),
 ('ne','Nepali','नेपाली',0,r'[\u0900-\u097f]'),
 ('gu','Gujarati','ગુજરાતી',0,r'[\u0a80-\u0aff]'),
 ('te','Telugu','తెలుగు',0,r'[\u0c00-\u0c7f]'),
 ('ml','Malayalam','മലയാളം',0,r'[\u0d00-\u0d7f]'),
 ('id','Indonesian','Bahasa Indonesia',0,None),
 ('th','Thai','ไทย',0,r'[\u0e00-\u0e7f]'),
 ('fa','Persian (Farsi)','فارسی',1,r'[\u0600-\u06ff]'),
 ('prs','Dari (Afghanistan)','دری',1,r'[\u0600-\u06ff]'),
 ('ps','Pashto','پښتو',1,r'[\u0600-\u06ff]'),
 ('bn','Bengali','বাংলা',0,r'[\u0980-\u09ff]'),
 ('mr','Marathi','मराठी',0,r'[\u0900-\u097f]'),
 ('km','Khmer','ខ្មែរ',0,r'[\u1780-\u17ff]'),
 ('my','Burmese','မြန်မာ',0,r'[\u1000-\u109f]'),
 ('so','Somali','Soomaali',0,None),
 ('pt','Portuguese','Português',0,None),
 ('fr','French','Français',0,None),
 ('ru','Russian','Русский',0,r'[\u0400-\u04ff]'),
 ('hr','Croatian','Hrvatski',0,None),
 ('sr','Serbian (Cyrillic)','Српски',0,r'[\u0400-\u04ff]'),
 ('de','German','Deutsch',0,None),
 ('sw','Swahili','Kiswahili',0,None),
]
NOTES = {'prs':'Use Dari as spoken in Afghanistan (Persian, Afghan usage, not Iranian slang).','sr':'Use Serbian Cyrillic script.','zh-Hans':'Simplified Chinese (Mainland usage).','zh-Hant':'Traditional Chinese (Taiwan/Hong Kong usage).','fil':'Filipino (Tagalog-based), everyday words.','pt':'Brazilian Portuguese.','es':'Neutral Latin American Spanish.'}
PH = re.compile(r'\{(\w+)\}')
def h(s): return hashlib.sha1(s.encode()).hexdigest()[:10]
import time
import urllib.request, urllib.error, threading as _th
_RL = _th.Lock(); _LAST = [0.0]
MODELS = ['gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemma-4-26b-a4b-it', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite']
_DEAD = {}   # model -> time until which it is skipped (daily quota hit)
def gem(prompt, timeout=240):
    """Gemini API (key from env GEMINI_API_KEY, never printed). Global ~10 requests/min; falls through to the next
    model when a model's free daily quota is used up."""
    key = os.environ['GEMINI_API_KEY']
    for i in range(40):
        live = [m for m in MODELS if _DEAD.get(m, 0) < time.time()]
        if not live: time.sleep(60); continue
        model = live[(i + _th.get_ident()) % len(live)]
        cfg = {"temperature": 0.2}
        if not model.startswith('gemma'): cfg["responseMimeType"] = "application/json"
        body = json.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": cfg}).encode()
        with _RL:
            wait = _LAST[0] + 6 - time.time()
            if wait > 0: time.sleep(wait)
            _LAST[0] = time.time()
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            data=body, headers={"content-type": "application/json", "x-goog-api-key": key})
        try:
            r = json.load(urllib.request.urlopen(req, timeout=timeout))
            parts = [p['text'] for p in r['candidates'][0]['content']['parts'] if 'text' in p and not p.get('thought')]
            return parts[-1]
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf8', 'ignore')
            if e.code == 429 and 'PerDay' in msg: _DEAD[model] = time.time() + 3600
            elif e.code in (429, 500, 503): time.sleep(3 + (10 if e.code == 429 else 0))
            elif e.code == 404: _DEAD[model] = time.time() + 86400
            else: time.sleep(5)
        except Exception:
            time.sleep(10)
    raise RuntimeError('quota')
def parse(out):
    out = re.sub(r'^YOLO mode.*$', '', out, flags=re.M).strip()
    out = re.sub(r'^```(?:json)?|```$', '', out, flags=re.M).strip()
    i = out.find('{\n') if '{\n' in out else out.find('{"')
    j = out.rfind('}')
    return json.loads(out[i:j+1])
UNCHANGED_OK = {'legal_help_label'}   # proper names only
def valid(code, rx, en_k, v):
    if not isinstance(v, str) or not v.strip(): return False
    if set(PH.findall(v)) != set(PH.findall(EN[en_k])): return False
    if '\ufffd' in v or '```' in v: return False
    if en_k in UNCHANGED_OK: return True
    if rx and len(EN[en_k]) > 12 and not re.search(rx, v) and not re.search(r'[^\x00-\x7f]', v): return False
    return True
def translate_chunk(code, label, rx, keys):
    items = {k: EN[k] for k in keys}
    prompt = (f"You translate user-interface text for a website that helps people in Victoria, Australia find free legal help. "
      f"Translate the JSON values from English into {label} ({code}). Keep every key unchanged. Use very simple everyday words and short sentences (about grade 5 reading level). "
      f"Keep {{placeholders}} like {{n}} {{km}} {{place}} EXACTLY as they are (do not translate or move the braces). Keep phone numbers, digits, emoji and these names unchanged: VLA, Victoria Legal Aid, Legal Help, TIS National, LIV, VCAT, VLSB+C, NRS, Centrelink, Safe Steps, Fair Work Commission, Fair Work Infoline, Fitzroy Legal Service, Hume Riverina Community Legal Service, LawAccess, Federal Circuit and Family Court of Australia, GitHub, Lawpath, LawDepot, Auslan, WorkCover, State Trustees. "
      f"The words 'Quick exit' mean a button that leaves the page at once. This is not legal advice text; do not add or remove facts. {NOTES.get(code,'')} "
      f"Output ONLY a valid JSON object, no markdown, no comments.\n" + json.dumps(items, ensure_ascii=False))
    return parse(gem(prompt))
import threading
LOCK = threading.Lock()
def load_cache(code):
    path = os.path.join(CACHE, code + '.json')
    return json.load(open(path)) if os.path.exists(path) else {}
def job(code, label, rx, ks, tries=3):
    for attempt in range(tries):
        t0 = __import__('time').time()
        try:
            res = translate_chunk(code, label, rx, ks)
        except Exception as e:
            print(code, 'chunk error', str(e)[:80], flush=True); continue
        good = {k: {'v': res[k].strip(), 'h': h(EN[k])} for k in ks if k in res and valid(code, rx, k, res[k])}
        with LOCK:
            have = load_cache(code); have.update(good)
            json.dump(have, open(os.path.join(CACHE, code + '.json'), 'w'), ensure_ascii=False, indent=0)
        print(code, f'{len(good)}/{len(ks)} ok in {__import__("time").time()-t0:.0f}s', flush=True)
        ks = [k for k in ks if k not in good]
        if not ks: return []
    return ks
PRIORITY = ['zh-Hans','zh-Hant','vi','ar','pa','hi','ko','ja','fil','ne','prs','fa','ur','ta','gu','te','ml','id','th','es','bn','si','ps','my','km','pt','fr','ru','tr','sw','so','mr','de','it','el','mk','hr','sr']
def plan(sel, chunk=int(os.environ.get("TR_CHUNK","70"))):
    jobs = []
    sel = sorted(sel, key=lambda l: PRIORITY.index(l[0]) if l[0] in PRIORITY else 99)
    for code, label, native, rtl, rx in sel:
        have = load_cache(code)
        todo = [k for k in EN if EN[k] and (k not in have or have[k].get('h') != h(EN[k]))]
        for i in range(0, len(todo), chunk): jobs.append((code, label, rx, todo[i:i+chunk]))
    return jobs
def build():
    min_cov = float(os.environ.get('MIN_COVERAGE', '0.95'))
    strings = {'en': EN}; report = {}; langs = []
    for code, label, native, rtl, rx in LANGS:
        if code == 'en':
            langs.append({'code': 'en', 'label': label, 'native': native, 'rtl': False, 'machineTranslated': False}); continue
        have = load_cache(code)
        got = {k: have[k]['v'] for k in EN if k in have and have[k].get('h') == h(EN[k])}
        cov = len(got) / len(EN)
        report[code] = round(cov, 3)
        if cov >= min_cov:  # only ship a language when it is (almost) complete; missing strings fall back to English
            strings[code] = got
            langs.append({'code': code, 'label': label, 'native': native, 'rtl': bool(rtl), 'machineTranslated': True})
    coming = [{'code': c, 'label': lab, 'native': nat} for c, lab, nat, rtl, rx in LANGS if c != 'en' and c in report and report[c] < min_cov]
    out = {'source': 'English is the original. Other languages are machine-translated drafts in plain language.', 'languages': langs, 'coming': coming, 'strings': strings}
    open(os.path.join(ROOT, 'data', 'i18n.json'), 'w').write(json.dumps(out, ensure_ascii=False))
    open(os.path.join(ROOT, 'data', 'i18n.js'), 'w').write('window.NAV_I18N = ' + json.dumps(out, ensure_ascii=False) + ';\n')
    json.dump(EN, open(os.path.join(ROOT, 'data', 'i18n-en.json'), 'w'), ensure_ascii=False, indent=1)
    json.dump({'keys': len(EN), 'coverage': report, 'shipped': [l['code'] for l in langs], 'notShipped': [c for c, v in report.items() if v < min_cov]}, open(os.path.join(ROOT, 'data-src', 'i18n-coverage.json'), 'w'), indent=1)
    print('built', len(langs), 'of', len(LANGS), 'languages;', len(EN), 'keys; not shipped yet (under', min_cov, '):', [c for c, v in report.items() if v < min_cov])
if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == 'translate':
        workers = int(os.environ.get('TR_WORKERS', '6'))
        sel = [l for l in LANGS if l[0] != 'en' and (len(args) < 2 or l[0] in args[1:])]
        jobs = plan(sel)
        print(len(jobs), 'jobs', flush=True)
        with cf.ThreadPoolExecutor(workers) as ex:
            fails = list(ex.map(lambda j: (j[0], job(*j)), jobs))
        print('still missing:', {c: len(k) for c, k in fails if k}, flush=True)
    build()
