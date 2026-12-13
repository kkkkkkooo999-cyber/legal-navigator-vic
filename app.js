/* Legal Navigator Victoria. No cookies, no storage, no tracking. Nothing the user picks leaves this page. */
(function () {
  "use strict";
  var DATA = window.NAV_SERVICES, PC = window.NAV_POSTCODES, I18N = window.NAV_I18N;
  var SERVICES = DATA.services;
  var REPO = "https://github.com/kkkkkkooo999-cyber/legal-navigator-vic";
  var VLA_PHONE = { number: "1300 792 387", tel: "1300792387" };
  var CATS = [
    ["family", "👨‍👩‍👧"], ["crime", "🚔"], ["housing", "🏠"], ["work", "💼"], ["money", "💰"], ["gov", "🏛️"],
    ["migration", "🛂"], ["injury", "🩹"], ["older", "🧓"], ["wills", "📜"], ["unsure", "❓"]
  ];
  var FITS = ["under25", "aboriginal", "aboriginal_women", "women_nb", "60plus", "interpreter", "can_pay"];
  var LGA_DISPLAY = { "Moreland": "Merri-bek", "Bayside (Vic.)": "Bayside", "Kingston (Vic.)": "Kingston", "Latrobe (Vic.)": "Latrobe" };
  var NEAR_KM = 40, GEO_CONFIRM_ACC_M = 1500, MULTI_RADIUS_NOTE_KM = 3;
  var BBOX = { s: -39.3, n: -33.9, w: 140.9, e: 150.1 };
  var SPEECH = { en: "en-AU", "zh-Hans": "zh-CN", "zh-Hant": "zh-TW", vi: "vi-VN", el: "el-GR", pa: "pa-IN", it: "it-IT", ar: "ar-SA", hi: "hi-IN", si: "si-LK", es: "es-ES", ur: "ur-PK", tr: "tr-TR", ta: "ta-IN", mk: "mk-MK", fil: "fil-PH", ko: "ko-KR", ja: "ja-JP", ne: "ne-NP", gu: "gu-IN", te: "te-IN", ml: "ml-IN", id: "id-ID", th: "th-TH", fa: "fa-IR", prs: "fa-AF", ps: "ps-AF", bn: "bn-BD", mr: "mr-IN", km: "km-KH", my: "my-MM", so: "so-SO", pt: "pt-BR", fr: "fr-FR", ru: "ru-RU", hr: "hr-HR", sr: "sr-RS", de: "de-DE", sw: "sw-KE" };

  var state = { lang: "en", fit: {}, cat: null, place: null, hidden: {}, status: null, step: "step-urgent", speaking: false };
  var $ = function (id) { return document.getElementById(id); };
  var qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- i18n ---------- */
  function t(key, vars) {
    var S = I18N.strings, s = (S[state.lang] && S[state.lang][key]);
    if (s == null || s === "") s = S.en[key];
    if (s == null) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function langMeta(code) { return I18N.languages.filter(function (l) { return l.code === code; })[0]; }
  function kmRound(km) { return km < 1 ? 1 : km < 10 ? Math.round(km) : km < 50 ? Math.round(km / 5) * 5 : Math.round(km / 10) * 10; }
  function kmText(km) { // "about N km"; if a language has no translation yet, use "~N <its km unit>" rather than English
    var L = I18N.strings[state.lang];
    if (state.lang === "en" || (L && L.km_about)) return t("km_about", { km: nf(kmRound(km)) });
    return "~" + nf(kmRound(km)) + " " + t("unit_km");
  }
  function whenWord(key, add, time, day) { // today/tomorrow: use the translation, else the browser's own word for the language
    var L = I18N.strings[state.lang];
    if (state.lang === "en" || (L && L[key])) return t(key, { time: time, day: day });
    var w; try { w = new Intl.RelativeTimeFormat(loc(), { numeric: "auto" }).format(add, "day"); } catch (e) { w = ""; }
    return w ? w + (add === 1 ? " (" + day + ") " : " ") + time : (add === 1 ? day + " " : "") + time;
  }
  function nf(n, opts) { try { return new Intl.NumberFormat(state.lang === "prs" ? "fa-AF" : state.lang === "fil" ? "fil" : state.lang, opts).format(n); } catch (e) { return String(n); } }
  function loc() { return state.lang === "prs" ? "fa-AF" : state.lang === "en" ? "en-AU" : state.lang; }
  function dayName(d, style) { // d: 1=Mon..7=Sun
    try { return new Intl.DateTimeFormat(loc(), { weekday: style || "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + (d % 7)))); } catch (e) { return ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][d]; }
  }
  function timeText(hhmm) {
    var p = hhmm.split(":");
    try { return new Intl.DateTimeFormat(loc(), { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1, +p[0], +p[1]))); } catch (e) { return hhmm; }
  }
  function lgaName(s) { return LGA_DISPLAY[s] || s; }
  function dateLabel(iso) {
    if (!iso) return "";
    try { var p = iso.split("-"); return new Intl.DateTimeFormat(loc(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); } catch (e) { return iso; }
  }

  function setLang(code, silent) {
    if (!langMeta(code)) code = "en";
    state.lang = code;
    var m = langMeta(code);
    document.documentElement.lang = code === "prs" ? "fa-AF" : code;
    document.documentElement.dir = m.rtl ? "rtl" : "ltr";
    document.title = t("title");
    $("lang-select").setAttribute("aria-label", t("lang_label"));
    qsa("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    var note = $("mt-note");
    if (m.machineTranslated) { note.textContent = t("mt_note"); note.hidden = false; } else { note.hidden = true; }
    $("update-reload").textContent = t("update_reload");
    if (!$("update-banner").hidden) $("update-text").textContent = t("update_ready");
    renderUrgentChoices(); renderProblemTiles(); renderSteps(); renderFooter(); updateInstallUi();
    if (state.urgent) showUrgent(state.urgent);
    if (state.step === "results" && !silent) renderResults();
    if (state.step === "step-all") { renderAllControls(); renderAllList(); }
    stopSpeech();
  }
  function populateLang() {
    var sel = $("lang-select");
    sel.setAttribute("dir", "ltr");
    sel.innerHTML = I18N.languages.map(function (l) { return '<option value="' + esc(l.code) + '" dir="ltr">' + esc(l.native) + (l.native !== l.label ? " — " + esc(l.label) : "") + "</option>"; }).join("");
    sel.addEventListener("change", function () { setLang(sel.value); });
  }
  function pickInitialLang() {
    var prefs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"]);
    for (var i = 0; i < prefs.length; i++) {
      var p = String(prefs[i]).toLowerCase();
      var map = { "zh-cn": "zh-Hans", "zh-sg": "zh-Hans", "zh-hans": "zh-Hans", "zh-tw": "zh-Hant", "zh-hk": "zh-Hant", "zh-hant": "zh-Hant", "zh-mo": "zh-Hant", "fa-af": "prs", "tl": "fil", "zh": "zh-Hans", "nb": "en" };
      var c = map[p] || (langMeta(p) && p) || map[p.split("-")[0]] || p.split("-")[0];
      var meta = I18N.languages.filter(function (l) { return l.code.toLowerCase() === String(c).toLowerCase(); })[0];
      if (meta) return meta.code;
    }
    return "en";
  }

  /* ---------- steps ---------- */
  function show(id) {
    ["step-urgent", "urgent-result", "step-problem", "step-place", "step-all", "results"].forEach(function (x) { $(x).hidden = x !== id; });
    state.step = id;
    renderSteps();
    var h = $(id).querySelector("h1,h2,h3");
    if (h) { h.setAttribute("tabindex", "-1"); try { h.focus({ preventScroll: false }); } catch (e) { h.focus(); } }
    stopSpeech();
  }
  function renderSteps() {
    var labels = { "step-urgent": 1, "step-problem": 2, "step-place": 3 };
    qsa("[data-step]").forEach(function (el) {
      var n = +el.getAttribute("data-step");
      el.textContent = t("step_of", { n: nf(n), total: nf(3) });
    });
  }
  function renderUrgentChoices() {
    var items = [["danger", "🆘", "urgent_danger"], ["court", "⚖️", "urgent_court"], ["evict", "✉️", "urgent_evict"], ["arrest", "🚔", "urgent_arrest"]];
    $("urgent-choices").innerHTML = items.map(function (i) {
      return '<button type="button" class="urgent-btn" data-urgent="' + i[0] + '"><span class="ico" aria-hidden="true">' + i[1] + "</span><span>" + esc(t(i[2])) + "</span></button>";
    }).join("") + '<button type="button" class="primary" id="urgent-none"><span class="ico" aria-hidden="true">🔎</span><span>' + esc(t("urgent_none")) + "</span></button>";
    qsa("[data-urgent]").forEach(function (b) { b.onclick = function () { showUrgent(b.getAttribute("data-urgent")); }; });
    $("urgent-none").onclick = function () { state.urgent = null; show("step-problem"); };
  }
  function renderProblemTiles() {
    $("problem-tiles").innerHTML = CATS.map(function (c) {
      return '<button type="button" class="tile' + (c[0] === "unsure" ? " wide" : "") + '" data-cat="' + c[0] + '"><span class="ico" aria-hidden="true">' + c[1] + "</span><span>" + esc(t("cat_" + c[0])) + "</span></button>";
    }).join("");
    qsa("[data-cat]").forEach(function (b) { b.onclick = function () { state.cat = b.getAttribute("data-cat"); show("step-place"); }; });
  }

  /* ---------- time ---------- */
  function melbNow() {
    if (window.__NAV_NOW) return window.__NAV_NOW; // test hook: {dow:1..7, min:minutes}
    var parts = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
    var dow = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[o.weekday];
    return { dow: dow, min: (+o.hour % 24) * 60 + (+o.minute) };
  }
  function toMin(s) { var p = s.split(":"); return +p[0] * 60 + +p[1]; }
  function openStatus(hours) {
    if (!hours || !hours.length) return null;
    var now = melbNow();
    for (var i = 0; i < hours.length; i++) {
      var h = hours[i];
      if (h.d.indexOf(now.dow) >= 0 && now.min >= toMin(h.o) && now.min < toMin(h.c)) return { open: true, until: h.c };
    }
    for (var add = 0; add < 8; add++) {
      var dow = ((now.dow - 1 + add) % 7) + 1, best = null;
      hours.forEach(function (h) {
        if (h.d.indexOf(dow) < 0) return;
        var o = toMin(h.o);
        if (add === 0 && o <= now.min) return;
        if (best == null || o < toMin(best)) best = h.o;
      });
      if (best) return { open: false, next: { dow: dow, add: add, time: best } };
    }
    return { open: false, next: null };
  }
  function hoursDays(dl) {
    var d = dl.slice().sort(), contiguous = d.every(function (x, i) { return i === 0 || x === d[i - 1] + 1; });
    return d.length > 1 && contiguous ? dayName(d[0]) + "–" + dayName(d[d.length - 1]) : d.map(function (x) { return dayName(x); }).join(", ");
  }
  function hoursText(hours) {
    if (!hours) return "";
    return hours.map(function (h) {
      var d = h.d.slice().sort(), contiguous = d.every(function (x, i) { return i === 0 || x === d[i - 1] + 1; });
      var days = d.length > 1 && contiguous ? dayName(d[0]) + "–" + dayName(d[d.length - 1]) : d.map(function (x) { return dayName(x); }).join(", ");
      return days + " " + timeText(h.o) + "–" + timeText(h.c);
    }).join("; ");
  }
  function statusChip(hours) {
    var st = openStatus(hours);
    if (!st) return "";
    if (st.open) return '<span class="status open">' + esc(t("open_now")) + "</span>";
    var when = st.next ? (st.next.add === 0 ? whenWord("when_today", 0, timeText(st.next.time)) : st.next.add === 1 ? whenWord("when_tomorrow", 1, timeText(st.next.time), dayName(st.next.dow)) : dayName(st.next.dow) + " " + timeText(st.next.time)) : "";
    return '<span class="status closed">' + esc(t("closed_now")) + (when ? " · " + esc(t("opens_next", { when: when })) : "") + "</span>";
  }

  /* ---------- place ---------- */
  function norm(s) { return String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9\u00c0-\u024f\u0370-\ud7ff ]+/g, " ").replace(/\s+/g, " ").trim(); }
  var STREET_TYPE = /^(street|st|rd|road|ave|avenue|crt|court|ct|dr|drive|pl|place|cres|crescent|hwy|highway|blvd|boulevard|ln|lane|tce|terrace|pde|parade|cct|circuit|way|close|cl|gdn|gdns|gardens|rise|walk|track|sq|square|mall|arcade|grove|gr|crest|loop|mews|row|run|vista|esplanade|esp|promenade|bypass|freeway|fwy|alley|aly|circuit)$/;
  var UNIT_WORD = /^(unit|apt|apartment|flat|shop|suite|level|lvl|floor|u)$/;
  var STATE_WORD = /^(vic|victoria|nsw|qld|sa|wa|tas|nt|act|australia|aust|au)$/;
  // Places outside Victoria that people type. They must be refused, never fuzzy-matched to a Victorian suburb with a similar spelling.
  var INTERSTATE = {};
  ("sydney,brisbane,perth,adelaide,canberra,hobart,darwin,albury,gold coast,newcastle,wollongong,cairns,townsville,toowoomba,sunshine coast,launceston,alice springs,geraldton,fremantle,wagga wagga,tamworth,dubbo,bathurst,queanbeyan,port macquarie,coffs harbour,mount gambier,mt gambier,broken hill,tweed heads,byron bay,parramatta,bondi,mackay,rockhampton,bundaberg,hervey bay,devonport,burnie,central coast,blue mountains,jervis bay,canberra city,new south wales,queensland,tasmania,western australia,south australia,northern territory").split(",").forEach(function (n) { INTERSTATE[n] = 1; });
  var INTERSTATE_STATE = /\b(nsw|qld|tas|act|nt|new south wales|queensland|tasmania|western australia|south australia|northern territory)\b/;
  // True when every occurrence of phrase p in toks is directly followed by a street-type word, e.g. "ballarat" in "ballarat road".
  function streetUse(toks, p) {
    var pt = p.split(" "), n = pt.length, found = false, i, j, ok, nx;
    for (i = 0; i + n <= toks.length; i++) {
      ok = true;
      for (j = 0; j < n; j++) { if (toks[i + j] !== pt[j]) { ok = false; break; } }
      if (!ok) continue;
      found = true; nx = toks[i + n];
      if (!(nx && STREET_TYPE.test(nx))) return false;
    }
    return found;
  }
  var LM = window.NAV_LANDMARKS || [];
  var NA = window.NAV_NAME_ALIASES || [];
  var byPostcode = {}, bySuburb = {}, suburbNameKeys = [];
  var landmarkKeys = {};
  function addSuburbKey(k, rows) {
    k = norm(k); if (!k) return;
    var list = bySuburb[k] = bySuburb[k] || [];
    (rows || []).forEach(function (r) { if (list.indexOf(r) < 0) list.push(r); });
  }
  function suburbVariants(name) {
    var n = norm(name), set = {};
    function add(x) { x = norm(x); if (x) set[x] = 1; }
    add(n);
    add(n.replace(/\bmount\b/g, "mt")); add(n.replace(/\bmt\b/g, "mount"));
    add(n.replace(/\bsaint\b/g, "st")); add(n.replace(/\bst\b/g, "saint"));
    add(n.replace(/\bnorth\b/g, "nth")); add(n.replace(/\bnth\b/g, "north"));
    add(n.replace(/\bsouth\b/g, "sth")); add(n.replace(/\bsth\b/g, "south"));
    add(n.replace(/\bpoint\b/g, "pt")); add(n.replace(/\bpt\b/g, "point"));
    var m = n.match(/^(north|south|east|west|nth|sth)\s+(.+)$/);
    if (m) add(m[2] + " " + (m[1] === "nth" ? "north" : m[1] === "sth" ? "south" : m[1]));
    m = n.match(/^(.+)\s+(north|south|east|west|nth|sth)$/);
    if (m) add((m[2] === "nth" ? "north" : m[2] === "sth" ? "south" : m[2]) + " " + m[1]);
    return Object.keys(set);
  }
  PC.forEach(function (r) {
    (byPostcode[r[0]] = byPostcode[r[0]] || []).push(r);
    suburbVariants(r[1]).forEach(function (k) { addSuburbKey(k, [r]); });
  });
  NA.forEach(function (row) {
    var name = row[0], alts = row[1] || [], pcode = row[2];
    var rows = (byPostcode[pcode] || []).filter(function (r) { return norm(r[1]) === norm(name); });
    if (!rows.length) rows = [[pcode, name, row[3], row[4], 0, row[5]]];
    alts.forEach(function (a) { addSuburbKey(a, rows); });
  });
  suburbNameKeys = Object.keys(bySuburb).sort(function (a, b) { return b.length - a.length || (a < b ? -1 : 1); });
  function addLandmarkKey(k, row) {
    k = norm(k); if (!k) return;
    (landmarkKeys[k] = landmarkKeys[k] || []).push(row);
  }
  LM.forEach(function (row) {
    addLandmarkKey(row[0], row);
    (row[1] || []).forEach(function (a) { addLandmarkKey(a, row); });
  });
  function hav(a, b, c, d) {
    var R = 6371, x = (c - a) * Math.PI / 180, y = (d - b) * Math.PI / 180;
    var h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(y / 2) * Math.sin(y / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function inVic(lat, lng) { return lat >= BBOX.s && lat <= BBOX.n && lng >= BBOX.w && lng <= BBOX.e; }
  function centroid(rows) { // prefer real delivery-area rows
    var d = rows.filter(function (r) { return r[4] === 0; }); if (!d.length) d = rows;
    var la = 0, ln = 0; d.forEach(function (r) { la += r[2]; ln += r[3]; });
    return { lat: la / d.length, lng: ln / d.length, rows: d };
  }
  function lgasOf(rows) { var o = {}; rows.forEach(function (r) { if (r[5]) o[r[5]] = 1; }); return Object.keys(o); }
  function lev(a, b) {
    if (a === b) return 0;
    if (!a || !b) return (a || b).length;
    if (Math.abs(a.length - b.length) > 2) return 3;
    var prev = [], j, i;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function isHouseNo(tok) { return /^\d+[a-z]?$/.test(tok) || /^\d+\/\d+[a-z]?$/.test(tok); }
  function placeFromRows(hits, opts) {
    opts = opts || {};
    var dh = hits.filter(function (r) { return r[4] === 0; }); if (dh.length) hits = dh;
    if (opts.postcode) {
      var pm = hits.filter(function (r) { return r[0] === opts.postcode; });
      if (pm.length) hits = pm;
    }
    var cc = centroid(hits);
    var one = hits.length === 1;
    return { kind: "suburb", name: one ? hits[0][1] : null, label: hits[0][1] + (one ? " " + hits[0][0] : ""), lat: cc.lat, lng: cc.lng, lgas: lgasOf(hits), postcode: hits[0][0], suburbs: [], exactSuburb: one, ambiguous: hits.length > 1 ? hits.map(function (r) { return { name: r[1], postcode: r[0], lat: r[2], lng: r[3], lga: r[5] }; }) : null };
  }
  function placeFromPostcode(pcode) {
    var rows = byPostcode[pcode];
    if (!rows) return { error: pcode.charAt(0) === "3" || pcode.charAt(0) === "8" ? "place_invalid" : "place_not_vic", query: pcode, suggestions: closestSuggestions(pcode, 5) };
    var c = centroid(rows), sub = c.rows.slice().sort(function (a, b) { return a[1] < b[1] ? -1 : 1; });
    var spread = 0; sub.forEach(function (r) { spread = Math.max(spread, hav(c.lat, c.lng, r[2], r[3])); });
    return { kind: "postcode", name: sub.length === 1 ? sub[0][1] : null, label: pcode + (sub.length === 1 ? " " + sub[0][1] : ""), postcode: pcode, lat: c.lat, lng: c.lng, lgas: lgasOf(c.rows), suburbs: sub.map(function (r) { return { name: r[1], lat: r[2], lng: r[3], lga: r[5], postcode: r[0] }; }), spreadKm: spread, exactSuburb: sub.length === 1 };
  }
  function placeFromLandmark(row) {
    return { kind: "landmark", name: row[4], label: row[0] + " · " + row[4] + " " + row[3], postcode: row[3], lat: row[5], lng: row[6], lgas: row[7] ? [row[7]] : [], suburbs: [], exactSuburb: true, landmark: row[0], landmarkKind: row[2] };
  }
  function asciiDigits(s) {
    return String(s || "").replace(/[\uFF10-\uFF19\u0660-\u0669\u06F0-\u06F9]/g, function (c) {
      var code = c.charCodeAt(0);
      if (code >= 0xFF10 && code <= 0xFF19) return String(code - 0xFF10);
      if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
      if (code >= 0x06F0 && code <= 0x06F9) return String(code - 0x06F0);
      return c;
    });
  }
  function extractPostcode(text) {
    var found = asciiDigits(text).match(/\b(\d{4})\b/g) || [], i, p;
    for (i = found.length - 1; i >= 0; i--) { p = found[i]; if (byPostcode[p]) return p; }
    if (found.length) return found[found.length - 1];
    return null;
  }
  function restOfQuery(text, pcode) {
    var s = asciiDigits(text).replace(/[’']/g, "").replace(/[.,;#/\\|()+]+/g, " ");
    s = s.replace(/\b(vic|victoria)\b(?=\s*(?:\d{4})?\s*$)/ig, " "); // "Victoria" is only the state at the end ("Queen Victoria Market" keeps it)
    s = s.replace(/\b(nsw|qld|sa|wa|tas|nt|act|australia|aust)\b/ig, " ");
    if (pcode) s = s.replace(new RegExp("\\b" + pcode + "\\b", "g"), " ");
    s = s.replace(/\b\d{4}\b/g, " ");
    return norm(s);
  }
  function candidatePhrases(rest) {
    var toks = rest.split(" ").filter(Boolean), out = [], seen = {}, i, n, p;
    function add(p) { if (p && !seen[p]) { seen[p] = 1; out.push(p); } }
    for (i = toks.length - 1; i >= 0; i--) { // suffixes first (suburb is usually last in an Australian address)
      if (isHouseNo(toks[i]) || UNIT_WORD.test(toks[i]) || STATE_WORD.test(toks[i])) continue;
      add(toks.slice(i).join(" "));
    }
    for (i = 0; i < toks.length; i++) {
      if (isHouseNo(toks[i]) || UNIT_WORD.test(toks[i]) || STREET_TYPE.test(toks[i])) continue;
      for (n = 1; n <= 5 && i + n <= toks.length; n++) {
        p = toks.slice(i, i + n);
        if (p.some(function (t) { return isHouseNo(t) || UNIT_WORD.test(t); })) continue;
        if (p.length === 1 && STREET_TYPE.test(p[0])) continue;
        add(p.join(" "));
      }
    }
    return out.sort(function (a, b) { return b.length - a.length; });
  }
  function suggestionItem(r, why) {
    return { text: r[1] + " " + r[0], value: r[1] + " " + r[0], name: r[1], postcode: r[0], why: why || "" };
  }
  function uniqueSuggestions(list, limit) {
    var seen = {}, out = [];
    list.forEach(function (s) {
      var k = norm(s.value || s.text);
      if (seen[k]) return;
      seen[k] = 1; out.push(s);
    });
    return out.slice(0, limit || 5);
  }
  function closestSuggestions(q, limit) {
    q = norm(q); if (!q) return [];
    var scored = [], seen = {};
    suburbNameKeys.forEach(function (k) {
      if (k.length > 40) return;
      var rows = bySuburb[k]; if (!rows || !rows[0]) return;
      var r = rows[0], id = r[0] + "|" + r[1];
      if (seen[id]) return;
      var d;
      if (k.indexOf(q) === 0 || q.indexOf(k) === 0) d = 0.2;
      else if (k.indexOf(q) >= 0) d = 0.5;
      else d = lev(q, k);
      if (d > 2) return;
      seen[id] = 1;
      scored.push({ d: d, s: suggestionItem(r, "suburb") });
    });
    Object.keys(landmarkKeys).forEach(function (k) {
      if (k.length < 3) return;
      if (k.indexOf(q) !== 0 && q.indexOf(k) !== 0 && lev(q, k) > 2) return;
      var row = landmarkKeys[k][0];
      var d = (k.indexOf(q) === 0 || q.indexOf(k) === 0) ? 0.3 : lev(q, k);
      scored.push({ d: d, s: { text: row[0] + " · " + row[4] + " " + row[3], value: row[4] + " " + row[3], name: row[4], postcode: row[3], why: "landmark" } });
    });
    scored.sort(function (a, b) { return a.d - b.d || (a.s.text < b.s.text ? -1 : 1); });
    return uniqueSuggestions(scored.map(function (x) { return x.s; }), limit || 5);
  }
  var FALLBACK_SUGGESTIONS = [
    { text: "Melbourne 3000", value: "Melbourne 3000", name: "Melbourne", postcode: "3000" },
    { text: "Footscray 3011", value: "Footscray 3011", name: "Footscray", postcode: "3011" },
    { text: "Maribyrnong 3032", value: "Maribyrnong 3032", name: "Maribyrnong", postcode: "3032" },
    { text: "Dandenong 3175", value: "Dandenong 3175", name: "Dandenong", postcode: "3175" },
    { text: "Geelong 3220", value: "Geelong 3220", name: "Geelong", postcode: "3220" }
  ];
  function miss(query, suggestions, key) {
    var list = suggestions || [];
    var nonLatin = /[^\u0000-\u00ff]/.test(query);
    if (!list.length) list = FALLBACK_SUGGESTIONS;
    return { error: key || (nonLatin ? "place_try_english" : "place_invalid"), query: query, suggestions: list };
  }
  function resolvePlace(text) {
    var q = asciiDigits(String(text || "")).trim();
    if (!q) return { error: "place_invalid", query: q, suggestions: [] };
    var pcode = extractPostcode(q);
    if (/^\d{4}$/.test(q)) {
      var only = placeFromPostcode(q);
      if (only.error) only.suggestions = only.suggestions || closestSuggestions(q, 5);
      return only;
    }
    var rest = restOfQuery(q, pcode && byPostcode[pcode] ? pcode : null);
    var phrases = rest ? candidatePhrases(rest) : [];
    var toks = rest ? rest.split(" ").filter(Boolean) : [];
    var nq = norm(q), validPc = !!(pcode && byPostcode[pcode]);
    // A postcode outside Victoria, or a named other state, is refused straight away.
    if ((pcode && !byPostcode[pcode] && !/^[38]/.test(pcode) && new RegExp("\\b" + pcode + "$").test(nq)) || (INTERSTATE_STATE.test(nq) && !/\b(vic|victoria)\b/.test(nq))) return { error: "place_not_vic_name", query: q, suggestions: [] };
    var hits = null, matched = null, i, p, rows, srows, lrows, useLm, lr, sr;
    for (i = 0; i < phrases.length; i++) {
      p = phrases[i];
      srows = bySuburb[p]; lrows = p.length >= 3 ? landmarkKeys[p] : null;
      if (!(srows && srows.length) && !(lrows && lrows.length)) continue;
      if (streetUse(toks, p)) continue; // "Ballarat Road" names a street, not the town of Ballarat
      useLm = false;
      if (lrows && lrows.length) {
        if (!(srows && srows.length)) useLm = true;
        else { // a known station or landmark beats a suburb with the same name when they are in different places (Southern Cross)
          lr = lrows[0]; sr = srows[0];
          useLm = norm(lr[0]) === p && !(pcode && srows.some(function (r) { return r[0] === pcode; })) && hav(lr[5], lr[6], sr[2], sr[3]) > 5; // only when the landmark itself carries this name (not a short alias such as 'Mildura' for Mildura Airport)
        }
      }
      if (useLm) return placeFromLandmark(lrows[0]);
      if (srows && srows.length) { hits = srows; matched = p; break; }
      return placeFromLandmark(lrows[0]);
    }
    if (hits) {
      var place = placeFromRows(hits, { postcode: validPc ? pcode : null });
      return place;
    }
    // Not a Victorian place: other states and cities are refused here, before any spelling-based guess.
    if (INTERSTATE[rest] || phrases.some(function (ph) { return INTERSTATE[ph] && !streetUse(toks, ph); })) return { error: "place_not_vic_name", query: q, suggestions: [] };
    // A street name with no suburb or postcode ("Collins St") cannot be placed. Ask for a suburb instead of guessing a town with a similar name.
    var hasStreet = toks.some(function (t, k) { return k > 0 && STREET_TYPE.test(t); });
    if (hasStreet) {
      if (validPc) return placeFromPostcode(pcode);
      var sn = [], sugg = [];
      for (i = 0; i < toks.length && !(i > 0 && STREET_TYPE.test(toks[i])); i++) { if (!isHouseNo(toks[i]) && !UNIT_WORD.test(toks[i])) sn.push(toks[i]); }
      if (sn.length && bySuburb[sn.join(" ")]) sugg.push(suggestionItem(bySuburb[sn.join(" ")][0], "suburb"));
      return miss(q, sugg.concat(FALLBACK_SUGGESTIONS).slice(0, 5), "place_street_needs_suburb");
    }
    if (pcode && byPostcode[pcode] && (!rest || !phrases.length || phrases.every(function (ph) { return isHouseNo(ph) || STREET_TYPE.test(ph); }))) {
      return placeFromPostcode(pcode);
    }
    if (pcode && byPostcode[pcode] && rest) {
      // Address with a known postcode but an unmatched suburb word: still use the postcode, plus suggestions
      // Prefer this only when the rest looks like a street address (has a house number or street type)
      var looksAddr = /\b\d+[a-z]?\b/.test(q) || /\b(street|st|rd|road|ave|avenue|drive|dr|court|ct|place|pl)\b/i.test(q);
      if (looksAddr) {
        var pc = placeFromPostcode(pcode);
        var subHint = closestSuggestions(rest, 5);
        // If a unique typo of a suburb in this postcode, use it
        var typo = typoSuburb(rest, pcode);
        if (typo) return typo;
        return pc;
      }
    }
    var fuzzy = typoSuburb(rest || norm(q), pcode && byPostcode[pcode] ? pcode : null);
    if (fuzzy) return fuzzy;
    var lmFuzzy = typoLandmark(rest || norm(q));
    if (lmFuzzy) return lmFuzzy;
    if (pcode && byPostcode[pcode]) return placeFromPostcode(pcode);
    return miss(q, closestSuggestions(rest || q, 5));
  }
  function typoSuburb(rest, pcode) {
    if (!rest || rest.length < 4) return null;
    var parts = [rest].concat(candidatePhrases(rest).filter(function (p) { return p.length >= 4 && p.split(" ").length <= 3; }));
    var best = [], bd = 3, seen = {};
    parts.forEach(function (p) {
      suburbNameKeys.forEach(function (k) {
        if (Math.abs(k.length - p.length) > 2) return;
        if (k.split(" ").length !== p.split(" ").length && lev(k, p) > 1) return;
        var d = lev(p, k); if (d < 1 || d > 2) return;
        var rows = bySuburb[k]; if (!rows) return;
        if (pcode) {
          var pm = rows.filter(function (r) { return r[0] === pcode; });
          if (pm.length) rows = pm;
        }
        var r = rows[0], id = r[0] + "|" + r[1];
        if (seen[id]) return; seen[id] = 1;
        if (d < bd) { bd = d; best = [{ d: d, rows: rows, plen: p.length }]; }
        else if (d === bd) best.push({ d: d, rows: rows, plen: p.length });
      });
    });
    if (!best.length) return null;
    // Unique close typo (1, or 2 if the word is long) — accept; otherwise leave to suggestions
    var uniq = [];
    best.forEach(function (b) {
      b.rows.forEach(function (r) {
        var id = r[0] + "|" + r[1];
        if (!uniq.some(function (x) { return x[0] === r[0] && x[1] === r[1]; })) uniq.push(r);
      });
    });
    var plen = Math.max.apply(null, best.map(function (b) { return b.plen; }));
    if (uniq.length === 1 && ((bd === 1 && plen >= 4) || (bd === 2 && plen >= 6))) {
      var out = placeFromRows(uniq, { postcode: pcode });
      out.corrected = uniq[0][1];
      return out;
    }
    return null;
  }
  function typoLandmark(rest) {
    if (!rest || rest.length < 5) return null;
    var best = null, bd = 3;
    Object.keys(landmarkKeys).forEach(function (k) {
      if (k.length < 5 || Math.abs(k.length - rest.length) > 2) return;
      var d = lev(rest, k);
      if (d >= 1 && d <= 2 && d < bd) { bd = d; best = landmarkKeys[k][0]; }
    });
    return best && (bd === 1 || rest.length >= 8) ? placeFromLandmark(best) : null;
  }
  function nearestRow(lat, lng) {
    var best = null, bd = 1e9;
    PC.forEach(function (r) { if (r[4] !== 0) return; var d = hav(lat, lng, r[2], r[3]); if (d < bd) { bd = d; best = r; } });
    return { row: best, km: bd };
  }
  function suggestions(text) {
    var q = norm(asciiDigits(text)); if (q.length < 2) return [];
    var out = [];
    if (/^\d+$/.test(q)) {
      Object.keys(byPostcode).sort().forEach(function (p) { if (p.indexOf(q) === 0 && out.length < 8) out.push({ text: p + " " + byPostcode[p][0][1], value: p }); });
    } else {
      suburbNameKeys.forEach(function (k) {
        if (out.length >= 8) return;
        if (k.indexOf(q) === 0) { var r = bySuburb[k][0]; out.push({ text: r[1] + " " + r[0], value: r[1] + " " + r[0] }); }
      });
      if (out.length < 8) {
        Object.keys(landmarkKeys).some(function (k) {
          if (k.indexOf(q) !== 0) return false;
          var row = landmarkKeys[k][0];
          out.push({ text: row[0] + " · " + row[4] + " " + row[3], value: row[4] + " " + row[3] });
          return out.length >= 8;
        });
      }
      if (out.length < 5 && q.length >= 4) {
        closestSuggestions(q, 5).forEach(function (s) { if (out.length < 8) out.push(s); });
        out = uniqueSuggestions(out, 8);
      }
    }
    return out;
  }

  /* ---------- matching ---------- */
  function userFit(s) {
    var f = state.fit;
    if (s.audience === "under25") return !!f.under25;
    if (s.audience === "aboriginal") return !!(f.aboriginal || f.aboriginal_women);
    if (s.audience === "aboriginal_women") return !!f.aboriginal_women;
    if (s.audience === "women_nb") return !!f.women_nb;
    if (s.audience === "60plus") return !!f["60plus"];
    return true;
  }
  function catMatch(s, cat) {
    if (cat === "unsure") return "general";
    if ((s.categories || []).indexOf(cat) >= 0) return "yes";
    if ((s.categoriesMaybe || []).indexOf(cat) >= 0) return "maybe";
    return null;
  }
  var CATCH_BUFFER_KM = 12; // the postcode file gives one council per suburb; suburbs on a border can be wrong, so keep close services with a warning
  function lgaOk(s, place, km) {
    if (s.catchSuburbs && s.catchSuburbs.length) {
      if (!place) return { ok: true, unknown: true, check: true };
      var names = place.name ? [place.name] : ((place.suburbs || []).map(function (x) { return x.name; }));
      var inside = names.filter(function (n) { return s.catchSuburbs.indexOf(n) >= 0; });
      if (place.name) {
        if (inside.length) return { ok: true, hit: true };
      } else if (names.length && inside.length === names.length) return { ok: true, hit: true };
      else if (inside.length) return { ok: true, check: true };
      if (km != null && km <= CATCH_BUFFER_KM) return { ok: true, check: true };
      return { ok: false };
    }
    if (!s.lgas || !s.lgas.length) return { ok: true };
    var hit = place && place.lgas && place.lgas.some(function (l) { return s.lgas.indexOf(l) >= 0; });
    if (s.lgaMode === "must") {
      if (!place || !place.lgas || !place.lgas.length) return { ok: true, unknown: true, check: true };
      if (hit) return { ok: true, hit: true };
      if (km != null && km <= CATCH_BUFFER_KM) return { ok: true, check: true };
      return { ok: false };
    }
    return { ok: true, hit: !!hit };
  }
  function isClosed(s) { // closedUntil in Melbourne local date
    if (!s.closedUntil) return false;
    var today = window.__NAV_TODAY || new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date());
    return today < s.closedUntil;
  }
  // Same organisation, same phone number (e.g. two offices of one centre): one card, with the other offices named.
  function collapseSamePhone(arr) {
    var seen = {}, out = [];
    arr.forEach(function (r) {
      var k = r.s.phones && r.s.phones[0] && r.s.phones[0].tel;
      r.others = [];
      if (k && !r.s.statewide && r.s.org && seen[k + "|" + r.s.org]) { seen[k + "|" + r.s.org].others.push(r); return; }
      if (k && !r.s.statewide && r.s.org) seen[k + "|" + r.s.org] = r;
      out.push(r);
    });
    return out;
  }
  function buildResults() {
    var place = state.place, cat = state.cat || "unsure";
    var rows = [];
    SERVICES.forEach(function (s) {
      if (state.hidden[s.id]) return;
      if (!userFit(s)) return;
      var cm = catMatch(s, cat);
      if (!cm) return;
      if (s.unsureOnly && cat !== "unsure") return;
      var km = null;
      if (place && !s.statewide) km = hav(place.lat, place.lng, s.lat, s.lng);
      var lg = lgaOk(s, place, km);
      if (!lg.ok) return;
      rows.push({ s: s, cm: cm, lg: lg, km: km, closed: isClosed(s) });
    });
    var phone = rows.filter(function (r) { return r.s.statewide || r.s.viaPhone; });
    var local = rows.filter(function (r) { return !r.s.statewide && !r.s.viaPhone; });
    var directAll = local.filter(function (r) { return !r.closed && r.s.access !== "referral"; });
    // Eligibility is an exclusion rule: a service whose area we cannot confirm for this place is never a main result.
    var direct = directAll.filter(function (r) { return !r.lg.check; });
    var directCheck = directAll.filter(function (r) { return r.lg.check && r.cm !== "general"; });
    var LOCAL_KM = NEAR_KM, FAR_GAP_KM = 100;
    var order = function (a, b) {
      var ka = a.km, kb = b.km;
      if (ka != null && kb != null) {
        // Never put a 100 km+ office above a closer local service in the same or broader category.
        if (ka <= LOCAL_KM && kb >= FAR_GAP_KM) return -1;
        if (kb <= LOCAL_KM && ka >= FAR_GAP_KM) return 1;
        if (kb - ka >= FAR_GAP_KM) return -1;
        if (ka - kb >= FAR_GAP_KM) return 1;
      }
      var ca = a.cm === "yes" ? 0 : a.cm === "general" ? 1 : 2, cb = b.cm === "yes" ? 0 : b.cm === "general" ? 1 : 2;
      // Prefer a mapped "yes" only when the two services are a similar distance apart.
      if (ca !== cb && (ka == null || kb == null || Math.abs(ka - kb) <= 15)) return ca - cb;
      if (ka == null && kb == null) return a.s.name < b.s.name ? -1 : 1;
      if (ka == null) return 1; if (kb == null) return -1;
      return ka - kb;
    };
    direct.sort(order);
    direct = collapseSamePhone(direct);
    var nearEligible = direct.filter(function (r) { return place ? r.km <= NEAR_KM || r.lg.hit : true; });
    var nearby = (place ? nearEligible : direct.slice()).slice(0, 3);
    var far = false;
    if (place && !nearby.length) {
      nearby = direct.filter(function (r) { return r.km <= 150; }).slice(0, 2);
      if (!nearby.length) nearby = direct.filter(function (r) { return r.km <= 250; }).slice(0, 2);
      far = nearby.length > 0;
    }
    var specialist = phone.filter(function (r) { return r.cm === "yes" && !r.closed && !r.s.viaPhone; }).sort(function (a, b) { var na = (a.s.categories || []).length, nb = (b.s.categories || []).length; return na - nb || (a.s.name < b.s.name ? -1 : 1); }); // most specific specialist first
    var maybeList = direct.filter(function (r) { return r.cm === "maybe" && nearby.indexOf(r) < 0 && (!place || r.km <= NEAR_KM * 1.5); }).slice(0, 2)
      .concat(directCheck.filter(function (r) { return !place || r.km <= NEAR_KM; }).sort(function (a, b) { return (a.km || 0) - (b.km || 0); }).slice(0, 2));
    var closedList = local.filter(function (r) { return r.closed && (!place || r.km <= NEAR_KM * 2); }).concat(phone.filter(function (r) { return r.closed; }));
    var referral = local.filter(function (r) { return !r.closed && r.s.access === "referral" && r.cm !== "maybe" && (place ? r.km <= NEAR_KM : true); }).slice(0, 1);
    return { place: place, cat: cat, far: far, nearby: nearby, specialist: specialist, maybe: maybeList, closed: closedList, referral: referral };
  }

  /* ---------- rendering pieces ---------- */
  function telBtn(num, tel, opts) {
    opts = opts || {};
    return '<a class="btn call' + (opts.emergency ? " emergency" : "") + '" href="tel:' + esc(tel) + '"><span class="ico" aria-hidden="true">📞</span><span>' + esc(opts.label || t("call_now")) + ' <span class="num" dir="ltr">' + esc(num) + "</span></span></a>";
  }
  function whyLines(r) {
    var s = r.s, L = [];
    var pn = t("cat_name_" + (state.cat || "unsure"));
    if (r.cm === "yes") L.push(t("why_problem", { problem: pn }));
    else if (r.cm === "maybe") L.push(t("why_maybe", { problem: pn }));
    else L.push(t("why_general"));
    if (s.statewide) L.push(t("why_statewide"));
    else if (r.km != null && state.place) L.push(t("why_distance", { km: nf(kmRound(r.km)), place: state.place.label }));
    if (s.audience && userFit(s)) L.push(t("why_audience", { who: t("fit_" + s.audience) }));
    if (s.lgas && r.lg.hit) L.push(t("why_catchment", { lga: s.lgas.map(lgaName).join(", ") }));
    return '<ul class="why">' + L.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  }
  function eligText(e) {
    var v = e.v;
    if (Array.isArray(v)) v = v.map(lgaName).join(", ");
    return t(e.k, { v: v });
  }
  function waitText(w) { if (!w) return ""; var v = w.v && I18N.strings.en[w.v] != null ? t(w.v) : w.v; return t("x_wait", { v: t(w.k, { v: v }) }); }
  function badgeList(s) {
    var out = [];
    (s.badges || []).forEach(function (b) {
      if (b === "wheelchair") return;
      var label = t("b_" + b);
      if (b === "after_hours" || b === "night") {
        var late = null;
        (s.hours || []).forEach(function (h) { if (toMin(h.c) > 18 * 60 && (!late || toMin(h.c) > toMin(late.c))) late = h; });
        if (b === "night" && s.night) label = t("b_night_at", { when: s.night });
        else if (late) label = t("b_late_day", { day: hoursDays(late.d), time: timeText(late.c) });
        else return; // never show a vague "open late" badge without a day and time
      }
      out.push('<li><a class="badge' + (b === "free" ? " free" : "") + '" href="' + esc(s.scopeUrl || s.sourceUrl || s.url) + '" rel="noopener" target="_blank" title="' + esc(t("badge_source")) + '">' + esc(label) + "</a></li>");
    });
    if (s.wheelchair && (s.badges || []).indexOf("wheelchair") < 0) out.push('<li><a class="badge" href="' + esc(s.sourceUrl || s.url) + '" rel="noopener" target="_blank">' + esc(t("b_wheelchair")) + "</a></li>");
    if (s.nrs && (s.badges || []).indexOf("nrs") < 0) out.push('<li><span class="badge">' + esc(t("b_nrs")) + "</span></li>");
    return out.length ? '<ul class="badges">' + out.join("") + "</ul>" : "";
  }
  function whoCostHow(s) {
    var h = "";
    var elig = (s.elig || []).map(function (e) { return "<li>" + esc(eligText(e)) + "</li>"; }).join("");
    if (elig) h += "<h3>" + esc(t("who_title")) + '</h3><ul class="lines">' + elig + "</ul>";
    var cost = [];
    if ((s.badges || []).indexOf("free") >= 0) cost.push(t((s.badges || []).indexOf("means_for_lawyer") >= 0 ? "cost_means" : "cost_free"));
    if (cost.length) h += "<h3>" + esc(t("cost_title")) + '</h3><ul class="lines"><li>' + esc(cost[0]) + "</li></ul>";
    var how = [];
    if (s.accessNote) how.push(t(s.accessNote));
    else if (s.access === "call") how.push(t("a_call"));
    else if (s.access === "form") how.push(t("a_form"));
    else if (s.access === "call_or_form") how.push(t("a_call_or_form"));
    if (how.length) h += "<h3>" + esc(t("how_title")) + '</h3><ul class="lines"><li>' + esc(how[0]) + "</li></ul>";
    if (s.accessUrl && s.access === "call_or_form") h += '<p><a class="btn" href="' + esc(s.accessUrl) + '" rel="noopener" target="_blank">' + esc(t("open_form")) + "</a></p>";
    return h;
  }
  function expectBlock(s) {
    var L = [];
    (s.expect || []).forEach(function (c) { if (c === "x_wait" || ((c === "x_book_two_weeks" || c === "x_reply_2days") && s.wait)) return; L.push(t(c)); });
    if (s.wait) L.push(waitText(s.wait));
    if (s.bestTimes) L.push(t("bt_new_appts_dated", { v: s.bestTimes.map(function (b) { return dayName(b.d) + " " + timeText(b.t); }).join(", "), date: dateLabel(s.verifiedOn) }));
    if (s.dutyNote) L.push(t(s.dutyNote));
    if (!L.length) L.push(t("expect_default"));
    return '<div class="next"><strong>' + esc(t("expect_title")) + '</strong><ul class="lines">' + L.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
  }
  function notFor(s) {
    var L = (s.scopeNo || []).filter(function (c) { return t(c) !== "—" && c !== "n_building_disputes_apply"; }).map(function (c) { return t(c); });
    if (!L.length) return "";
    return '<p class="small muted">' + esc(t("n_label_not_for", { v: L.join(", ") })) + "</p>";
  }
  var REPORT_EMAIL = "hsgk0nry@mail.grokbot.com";
  function mailtoReport(id, field) {
    // Only the service id (and optionally the field) goes in the mail. No case text is ever added by the site.
    var subject = "Mistake report: " + id + (field ? " (" + field + ")" : "");
    var body = "Service ID: " + id + (field ? "\nField: " + field : "") + "\n\n(Please write only about the service. Do not write your own story or personal details.)";
    return "mailto:" + REPORT_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }
  function reportLinks(s) {
    var fields = [["phone", "wrong_phone"], ["address", "wrong_address"], ["hours", "wrong_hours"], ["closed", "wrong_closed"], ["notmatch", "wrong_notmatch"], ["other", "wrong_other"]];
    var gh = REPO + "/issues/new?labels=wrong-info&title=" + encodeURIComponent("Wrong info: " + s.id) + "&body=" + encodeURIComponent("Service: " + s.id + "\n\n(Please do not write any personal details or your story.)");
    return '<details class="report"><summary>' + esc(t("wrong_info")) + '</summary><p class="small muted">' + esc(t("wrong_note_mail")) + "</p>" + fields.map(function (f) {
      return '<a href="' + esc(mailtoReport(s.id, f[0])) + '">' + esc(t(f[1])) + "</a>";
    }).join("") + '<p class="small"><a href="' + esc(gh) + '" rel="noopener" target="_blank">' + esc(t("report_github")) + "</a></p></details>";
  }
  function gmapsDir(s) {
    // Free Maps URL scheme. Destination is the service address only — never the user's origin or device location.
    var dest = [s.address, s.suburb, s.state, s.postcode].filter(Boolean).join(", ");
    return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(dest);
  }
  function serviceCard(r, opts) {
    opts = opts || {};
    var s = r.s;
    var call = s.noDirectCall || s.viaPhone ? { number: "1300 792 387", tel: "1300792387", via: true } : { number: s.phones[0].number, tel: s.phones[0].tel };
    var kmTxt = r.km != null && !s.statewide ? kmText(r.km) : "";
    var h = '<article class="service' + (opts.best ? " best" : "") + (r.closed ? " dim" : "") + '" data-id="' + esc(s.id) + '">';
    h += "<h3>" + esc(s.name) + "</h3>";
    h += '<p class="small">' + (s.statewide ? "🌏 " + esc(t("statewide_badge")) : "📍 <bdi>" + esc(s.suburb) + "</bdi>" + (kmTxt ? ' · <bdi class="km">' + esc(kmTxt) + "</bdi>" : "")) + " " + statusChip(s.hours) + "</p>";
    if (r.closed) h += '<p class="warn">' + esc(t("closed_until", { date: dateLabel(s.closedUntil) })) + "</p>";
    if (s.addressConflict) h += '<p class="warn">' + esc(t("addr_conflict")) + "</p>";
    var mapped = (s.categories && s.categories.length) || (s.categoriesMaybe && s.categoriesMaybe.length);
    if (s.scopeUnverified && !mapped) h += '<p class="warn">' + esc(t("scope_unverified")) + "</p>";
    h += whyLines(r);
    if (r.others && r.others.length) h += '<p class="small others">' + esc(t("other_offices", { list: r.others.map(function (o) { return o.s.suburb + (o.km != null ? " (" + kmText(o.km) + ")" : ""); }).join(", ") })) + "</p>";
    if (r.lg.check && s.lgas) h += '<p class="warn">' + esc(t("catchment_check", { v: s.lgas.map(lgaName).join(", ") })) + "</p>";
    if (s.noDirectCall) h += '<p class="warn">' + esc(t("e_referral_only")) + "</p>";
    if (s.access === "form" && s.accessUrl && !s.noDirectCall) {
      h += '<a class="btn call" href="' + esc(s.accessUrl) + '" rel="noopener" target="_blank"><span class="ico" aria-hidden="true">📝</span><span>' + esc(t("open_form")) + "</span></a><p></p>";
      h += '<a class="btn" href="tel:' + esc(call.tel) + '"><span class="ico" aria-hidden="true">📞</span><span>' + esc(t("call_word")) + ' <span dir="ltr">' + esc(call.number) + "</span></span></a><p></p>";
    } else h += telBtn(call.number, call.tel, { label: call.via ? t("call_word") : t("call_now") });
    h += badgeList(s);
    h += expectBlock(s);
    h += '<details><summary>' + esc(t("more_details")) + "</summary>";
    h += whoCostHow(s);
    h += notFor(s);
    if (s.hours) h += "<h3>" + esc(t("hours_label")) + '</h3><p>' + esc(hoursText(s.hours)) + (s.hoursNote ? "<br><span class=\"small muted\">" + esc(t(s.hoursNote)) + "</span>" : "") + '<br><span class="small muted">' + esc(t("hours_may_vary")) + "</span></p>";
    else h += "<h3>" + esc(t("hours_label")) + "</h3><p>" + esc(t("hours_unknown")) + "</p>";
    if (!s.statewide || s.address) h += "<h3>" + esc(t("address")) + "</h3><p>" + esc([s.address, s.suburb, s.state, s.postcode].filter(Boolean).join(", ")) + ' <a href="https://www.openstreetmap.org/?mlat=' + s.lat + "&mlon=" + s.lng + '#map=16/' + s.lat + "/" + s.lng + '" rel="noopener" target="_blank">' + esc(t("open_maps")) + "</a></p>";
    if (s.address) h += '<p><a class="btn secondary" href="' + esc(gmapsDir(s)) + '" rel="noopener" target="_blank"><span class="ico" aria-hidden="true">🗺️</span><span>' + esc(t("open_gmaps")) + "</span></a></p>";
    h += '<p><a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(t("website")) + "</a> · <a href=\"" + esc(s.scopeUrl || s.sourceUrl) + '" rel="noopener" target="_blank">' + esc(t("scope_page")) + "</a></p>";
    var checked = (state.status && state.status.checkedOn) || s.verifiedOn;
    h += '<p class="small muted">' + esc(t("last_verified", { date: dateLabel(s.verifiedOn) })) + (state.status && state.status.checkedOn ? " · " + esc(t("live_checked", { date: dateLabel(state.status.checkedOn) })) : "") + "</p>";
    h += "</details>";
    h += reportLinks(s);
    return h + "</article>";
  }
  function checklistBlock() {
    var items = [["✉️", "bring_docs"], ["❔", "bring_questions"], ["🪪", "bring_card"]];
    return '<div class="card"><h2>' + esc(t("bring_title")) + '</h2><ul class="checks">' + items.map(function (i) { return '<li><span class="ico" aria-hidden="true">' + i[0] + "</span><span>" + esc(t(i[1])) + "</span></li>"; }).join("") + '</ul><p class="small muted">' + esc(t("bring_source")) + ' <a href="https://www.legalaid.vic.gov.au/where-you-can-get-free-legal-advice" rel="noopener" target="_blank">legalaid.vic.gov.au</a></p></div>';
  }
  function scriptBlock() {
    var cat = state.cat || "unsure";
    var en = ["Hello. I need free legal help.", "My problem is about: " + I18N.strings.en["cat_name_" + cat] + ".", state.place ? "I live in " + state.place.label + "." : ""];
    var mine = [t("say_line1"), t("say_line2", { problem: t("cat_name_" + cat) }), state.place ? t("say_line3", { place: state.place.label }) : ""];
    var interp = state.fit.interpreter;
    if (interp && state.lang !== "en") { var ln = langMeta(state.lang); en.push("I need an interpreter. My language is " + ln.label + "."); mine.push(t("say_line4_interp", { language: ln.native })); }
    var h = '<div class="card"><h2>' + esc(t("say_title")) + '</h2><div class="script"><p class="small muted">' + esc(t("say_line_english")) + '</p>' + en.filter(Boolean).map(function (x) { return '<p class="en" lang="en" dir="ltr">' + esc(x) + "</p>"; }).join("");
    if (state.lang !== "en") h += '<p class="small muted">' + esc(t("say_line_yours")) + "</p>" + mine.filter(Boolean).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("");
    return h + "</div></div>";
  }
  function privateBlock(prominent) {
    var cat = state.cat || "unsure";
    var area = I18N.strings.en["cat_name_" + cat];
    var h = '<section class="card" id="private-lawyers"><h2>' + esc(t("private_title")) + "</h2>" + (prominent ? '<p class="small muted">' + esc(t("private_after_free")) + "</p>" : "");
    if (cat === "wills") h += "<p>" + esc(t("wills_info")) + "</p>";
    if (cat === "injury") h += "<p>" + esc(t("injury_info")) + "</p>";
    h += "<p>" + esc(t("private_body")) + "</p>";
    h += '<p class="small">' + esc(t("private_filters")) + "</p>";
    h += '<p class="small"><strong>' + esc(t("private_copy", { place: state.place ? state.place.label : "Victoria", area: area })) + "</strong></p>";
    h += telBtn("03 9607 9550", "0396079550", { label: t("call_word") });
    h += '<p><a class="btn" href="https://www.liv.asn.au/referral" rel="noopener" target="_blank">' + esc(t("private_open_liv")) + "</a></p>";
    h += '<p><a class="btn secondary" href="https://www.liv.asn.au/asdirectory" rel="noopener" target="_blank">' + esc(t("private_open_spec")) + "</a></p>";
    h += '<p class="small muted">' + esc(t("private_hours")) + "</p>";
    h += '<ul class="lines small"><li>' + esc(t("private_tip_fee")) + "</li><li>" + esc(t("private_tip_conflict")) + "</li><li>" + esc(t("private_tip_legal_aid")) + "</li></ul>";
    h += '<p class="small muted">' + esc(t("private_evidence")) + "</p>";
    h += "<h3>" + esc(t("check_title")) + "</h3><p>" + esc(t("check_body")) + "</p>";
    h += '<p><a class="btn secondary" href="https://lsbc.vic.gov.au/register-of-lawyers" rel="noopener" target="_blank">' + esc(t("check_open")) + "</a></p>";
    h += '<p class="small muted">' + esc(t("check_discipline")) + ' <a href="https://lsbc.vic.gov.au/consumers/registers-lawyers/information-about-lawyer-disciplinary-action" rel="noopener" target="_blank">VLSB+C</a></p>';
    return h + "</section>";
  }
  function deadlinesBlock() {
    var cat = state.cat || "unsure", L = [];
    if (cat === "work" || cat === "unsure") L.push('<li>' + esc(t("deadline_unfair")) + ' <a href="https://www.fwc.gov.au/timeframe-lodgment" rel="noopener" target="_blank">' + esc(t("deadline_unfair_link")) + "</a></li>");
    if (cat === "crime" || cat === "unsure") L.push("<li>" + esc(t("deadline_infringe")) + "</li>");
    if (!L.length) return "";
    return '<div class="card"><h2>⏰ ' + esc(t("deadline_title")) + '</h2><ul class="lines">' + L.join("") + '</ul><p class="small muted">' + esc(t("deadline_none")) + "</p></div>";
  }
  function federalBlock() {
    var cat = state.cat || "unsure", L = [];
    if (cat === "work") L.push('<li>☎ <a href="tel:131394">' + esc(t("federal_work")) + "</a></li>");
    if (cat === "family") L.push('<li><a href="https://www.fcfcoa.gov.au/" rel="noopener" target="_blank">' + esc(t("federal_family")) + "</a></li>");
    var p = state.place;
    if (p) {
      var nsw = (p.lng > 146.2 && p.lat > -36.4 && p.lng < 147.3 && /^(36|37)/.test(p.postcode || "")) || false;
      if (p.postcode && ["3640", "3644", "3689", "3690", "3691", "3677", "3678", "3730", "3737", "3747", "3748", "3749", "3500", "3585", "3586", "3549", "3498", "3496", "3490", "3891", "3888", "3885", "3732", "3733"].indexOf(p.postcode) >= 0 || nsw) L.push("<li>" + esc(t("federal_border")) + "</li>", '<li><a href="tel:1300888529">' + esc(t("federal_nsw")) + "</a></li>");
    }
    if (!L.length) return "";
    return '<div class="card"><h2>' + esc(t("federal_title")) + '</h2><ul class="lines">' + L.join("") + "</ul></div>";
  }
  // Affiliate links (id pg-W2JD6V5YUA), declared in the footer and next to the link. Never used for ranking. Only one is shown at a time, picked by the problem the visitor chose.
  var LAWDEPOT_PID = "?pid=pg-W2JD6V5YUA-generaltextlink";
  var LAWDEPOT_URLS = {
    housing: "https://www.lawdepot.com/au/real-estate/residential-tenancy-agreement/" + LAWDEPOT_PID,
    work: "https://www.lawdepot.com/au/employment/employment-contract/" + LAWDEPOT_PID,
    wills: "https://www.lawdepot.com/au/estate/last-will-and-testament-au/" + LAWDEPOT_PID,
    family: "https://www.lawdepot.com/au/family/separation-agreement-australia/" + LAWDEPOT_PID
  };
  var LAWDEPOT_URL = "https://www.lawdepot.com/" + LAWDEPOT_PID;   // every other problem
  function docsBlock() {
    var LAWDEPOT_HREF = Object.prototype.hasOwnProperty.call(LAWDEPOT_URLS, state.cat) ? LAWDEPOT_URLS[state.cat] : LAWDEPOT_URL;
    return '<div class="card" id="docs-slot"><h2>📄 ' + esc(t("docs_title")) + "</h2><p>" + esc(t("docs_body")) + '</p><p><a class="btn secondary" href="' + LAWDEPOT_HREF + '" rel="sponsored noopener noreferrer" target="_blank">' + esc(t("docs_lawdepot")) + '</a></p><p class="small muted">' + esc(t("docs_commission")) + "</p></div>";
  }
  function tisBlock() {
    var emph = !!state.fit.interpreter || state.lang !== "en";
    if (!emph) return "";
    return '<div class="card"><h2>🗣️ ' + esc(t("tis_title")) + "</h2><p>" + esc(t("tis_body")) + "</p>" + telBtn("131 450", "131450", { label: t("call_word") }) + '<p class="small"><a href="https://www.tisnational.gov.au/" rel="noopener" target="_blank">' + esc(t("tis_link")) + "</a></p></div>";
  }

  function renderResults() {
    var R = buildResults(), h = "";
    var pnName = t("cat_name_" + R.cat);
    h += '<div class="card"><p class="small muted">' + esc(t("cat_selected", { problem: t("cat_" + R.cat) })) + (R.place ? " · " + esc(t("place_using", { place: R.place.label })) : "") + "</p>";
    h += '<div class="choices"><button type="button" class="secondary" id="r-change"><span class="arrow" aria-hidden="true">←</span> ' + esc(t("change")) + '</button>';
    h += '<button type="button" id="r-listen" aria-pressed="false"><span class="ico" aria-hidden="true">🔊</span> <span>' + esc(t("listen")) + "</span></button>";
    h += '</div><p class="small listen-msg" id="listen-msg" role="status" hidden></p></div>';
    if (R.place && R.place.suburbs && R.place.suburbs.length > 1) {
      var subs = R.place.suburbs, chosen = R.place.suburbChosen || R.place.autoSuburb;
      var prompt = chosen ? t("place_pick_change", { place: R.place.label }) : t("place_pick_searched", { place: R.place.label });
      h += '<div id="suburb-refine" class="suburb-pick"><p>' + esc(prompt) + '</p>';
      if (!chosen && R.place.spreadKm) h += '<p class="warn">' + esc(t("place_area_note", { place: R.place.label, km: nf(Math.max(1, Math.round(R.place.spreadKm))) })) + "</p>";
      h += '<div class="choices">' + subs.slice(0, 30).map(function (s, i) {
        var on = chosen && R.place.label.indexOf(s.name) === 0;
        return '<button type="button" class="secondary' + (on ? " on" : "") + '" data-sub="' + i + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(s.name + (s.postcode ? " " + s.postcode : "")) + "</button>";
      }).join("") + '<button type="button" class="secondary" id="sub-none" aria-expanded="false" aria-controls="sub-manual">' + esc(t("place_pick_none")) + "</button></div>"
        + '<div id="sub-manual" hidden><p>' + esc(t("place_manual_hint")) + '</p><label for="sub-input">' + esc(t("place_manual_title")) + '</label><input id="sub-input" type="text" autocomplete="off" inputmode="text" maxlength="40"><div class="choices"><button type="button" class="primary" id="sub-use">' + esc(t("place_manual_btn")) + '</button><button type="button" class="secondary" id="sub-keep">' + esc(t("place_manual_keep")) + '</button></div><p id="sub-msg" class="warn" role="status" hidden></p></div></div>';
    }
    if (R.place && R.place.accuracyNote) h += '<p class="small muted">' + esc(R.place.accuracyNote) + "</p>";
    h += '<section id="results-top">';
    h += "<h2>" + esc(t("results_title")) + "</h2>";
    var cards = [];
    var list = [], seen = {};
    function add(r) { if (r && !seen[r.s.id]) { seen[r.s.id] = 1; list.push({ r: r }); } }
    var aud = R.specialist.filter(function (r) { return r.s.audience && userFit(r.s); });
    var other = R.specialist.filter(function (r) { return aud.indexOf(r) < 0; });
    aud.forEach(add);
    if (R.cat === "wills" || R.cat === "injury") { R.nearby.forEach(add); other.forEach(add); }
    else if (R.far) { other.forEach(add); R.nearby.forEach(add); }
    else { add(R.nearby[0]); add(other[0]); R.nearby.slice(1).forEach(add); other.slice(1).forEach(add); }
    var priv = (R.cat === "wills" || R.cat === "injury" || state.fit.can_pay);
    var shown = list.slice(0, 3);
    shown.forEach(function (x, i) { h += serviceCard(x.r, { best: i === 0 && !priv }); });
    var synthetic = !shown.length && !priv;
    if (synthetic) {
      h += '<p class="warn">' + esc(t(R.place ? "no_nearby" : "no_place")) + "</p>";
      h += '<article class="service best" data-id="vla-legal-help"><h3>' + esc(t("legal_help_label")) + '</h3><p class="small">🌏 ' + esc(t("statewide_badge")) + " " + statusChip([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]) + '</p><ul class="why"><li>' + esc(t("why_general")) + "</li><li>" + esc(t("why_statewide")) + "</li></ul>" + telBtn(VLA_PHONE.number, VLA_PHONE.tel, { label: t("call_now") }) + '<div class="next"><strong>' + esc(t("expect_title")) + "</strong><ul class=\"lines\"><li>" + esc(t("expect_default")) + '</li></ul></div><p class="small"><a href="https://www.legalaid.vic.gov.au/speak-to-us" rel="noopener" target="_blank">' + esc(t("website")) + "</a></p></article>";
    }
    if (shown.length && R.far) h += '<p class="warn">' + esc(t("far_note")) + "</p>";
    // always-visible VLA phone fallback
    if (!synthetic) h += '<section class="card"><h2>' + esc(t("fallback_title")) + "</h2><p>" + esc(t("fallback_body")) + "</p>" + telBtn(VLA_PHONE.number, VLA_PHONE.tel, { label: t("call_now") }) + '<p class="small muted">' + (openStatus([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]).open ? "" : esc(t("urgent_after_hours")) + " ") + statusChip([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]) + "</p></section>";
    if (priv) h += privateBlock(true); // free services (and the free Legal Help phone line) first, paid information after them
    h += "</section>";
    var more = R.maybe.concat(R.referral);
    if (more.length) { h += "<h2>" + esc(t("also_title")) + "</h2>"; more.forEach(function (r) { h += serviceCard(r); }); }
    if (R.closed.length) { R.closed.slice(0, 2).forEach(function (r) { h += serviceCard(r); }); }
    if (!priv) h += privateBlock(false).replace('<section class="card" id="private-lawyers">', '<details class="card" id="private-lawyers"><summary>' + esc(t("private_title")) + "</summary>").replace("<h2>" + esc(t("private_title")) + "</h2>", "").replace(/<\/section>$/, "</details>");
    h += scriptBlock() + checklistBlock() + deadlinesBlock() + federalBlock() + tisBlock();
    h += docsBlock();
    h += '<div class="card warn"><h2>⚠️ ' + esc(t("scam_title")) + "</h2><p>" + esc(t("scam_body")) + "</p></div>";
    h += '<div class="choices"><button type="button" class="secondary" id="r-restart">' + esc(t("start_again")) + "</button></div>";
    var el = $("results"); el.innerHTML = h;
    show("results");
    $("r-change").onclick = function () { show("step-place"); };
    $("r-restart").onclick = restart;
    if ($("suburb-refine") && state.place && state.place.suburbs) {
      var list = state.place.suburbs, base = state.place;
      qsa("[data-sub]", $("suburb-refine")).forEach(function (b) {
        b.onclick = function () { var s = list[+b.getAttribute("data-sub")]; usePlace(placeFromSuburb(s, base)); };
      });
      var keepPostcode = function () {
        usePlace({ kind: "postcode", name: null, label: base.postcode || base.label, postcode: base.postcode, lat: base.centroidLat != null ? base.centroidLat : base.lat, lng: base.centroidLng != null ? base.centroidLng : base.lng, lgas: base.lgas, suburbs: list, suburbChosen: false, spreadKm: base.spreadKm });
      };
      if ($("sub-none")) $("sub-none").onclick = function () {
        var m = $("sub-manual"); m.hidden = !m.hidden; $("sub-none").setAttribute("aria-expanded", m.hidden ? "false" : "true");
        if (!m.hidden && $("sub-input")) $("sub-input").focus();
      };
      if ($("sub-keep")) $("sub-keep").onclick = keepPostcode;
      if ($("sub-use")) $("sub-use").onclick = function () {
        var q = norm($("sub-input").value), hits = q ? bySuburb[q] : null, msg = $("sub-msg");
        if (!hits) { msg.textContent = t("place_manual_notfound"); msg.hidden = false; return; }
        var best = hits.filter(function (r) { return r[0] === base.postcode; })[0] || hits.filter(function (r) { return r[4] === 0; })[0] || hits[0];
        usePlace(placeFromSuburb({ name: best[1], postcode: best[0], lat: best[2], lng: best[3], lga: best[5] }, base));
      };
      if ($("sub-input")) $("sub-input").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("sub-use").click(); } });
    }
    var lb = $("r-listen"); if (lb) lb.onclick = toggleSpeech;
    window.__lastResults = { nearby: R.nearby.map(function (r) { return r.s.id; }), shown: shown.map(function (x) { return x.r.s.id; }), specialist: R.specialist.map(function (r) { return r.s.id; }) };
  }

  function restart() {
    state.cat = null; state.place = null; state.urgent = null; state.fit = {};
    $("place-input").value = ""; validatePostcodeTyped(""); $("place-suggest").hidden = true; $("place-suggest").innerHTML = "";
    $("suburb-pick").hidden = true; $("suburb-pick").innerHTML = "";
    $("place-note").hidden = true; $("urgent-result").innerHTML = ""; $("results").innerHTML = "";
    qsa("[data-fit]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    if ($("all-q")) { $("all-q").value = ""; $("all-topic").value = "any"; $("all-area").value = "any"; }
    stopSpeech && stopSpeech();
    show("step-urgent");
  }

  /* ---------- urgent ---------- */
  function showUrgent(kind) {
    state.urgent = kind;
    var el = $("urgent-result"), h = "";
    if (kind === "danger") {
      h += '<div class="danger-box"><h2>' + esc(t("urgent_danger_title")) + "</h2><p><strong>" + esc(t("call_000_name")) + "</strong></p>" + telBtn("000", "000", { emergency: true, label: t("call_word") }) + "<p></p><p><strong>" + esc(t("safe_steps_name")) + "</strong></p>" + telBtn("1800 015 188", "1800015188", { label: t("call_word") }) + '<p class="small">' + esc(t("safe_steps_hours")) + "</p></div>";
    } else if (kind === "arrest") {
      h += '<div class="danger-box" id="custody-panel"><h2>' + esc(t("urgent_arrest_title")) + "</h2><p>" + esc(t("urgent_arrest_body")) + '</p><ul class="lines"><li>' + esc(t("custody_calls")) + "</li><li>" + esc(t("custody_lawyer")) + "</li><li>" + esc(t("custody_interp")) + "</li><li>" + esc(t("custody_first_nations")) + "</li></ul>"
        + telBtn("1800 064 865", "1800064865", { emergency: true, label: t("custody_call_vals") })
        + "<p></p>" + telBtn(VLA_PHONE.number, VLA_PHONE.tel, { emergency: true, label: t("call_now") }) + "<p>" + statusChip([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]) + '</p><p class="small">' + esc(t("custody_vla_note")) + '</p><p class="small"><a href="https://www.legalaid.vic.gov.au/being-arrested" rel="noopener" target="_blank">' + esc(t("custody_source")) + "</a></p></div>";
    } else if (kind === "evict") {
      h += '<div class="danger-box" id="evict-panel"><h2>' + esc(t("urgent_evict_title")) + "</h2><p>" + esc(t("urgent_evict_body")) + "</p>"
        + '<p class="small">' + esc(t("evict_tv_who")) + "</p>" + telBtn("(03) 9416 2577", "0394162577", { emergency: true, label: t("tenants_private") })
        + "<p></p>" + telBtn("1800 068 860", "1800068860", { emergency: true, label: t("tenants_social") })
        + '<p class="small">' + esc(t("evict_vla_who")) + "</p>" + telBtn(VLA_PHONE.number, VLA_PHONE.tel, { emergency: true, label: t("call_now") }) + "<p>" + statusChip([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]) + "</p>"
        + (!openStatus([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]).open ? '<p class="warn">' + esc(t("urgent_after_hours")) + "</p>" : "") + "</div>";
    } else {
      h += '<div class="danger-box"><h2>' + esc(t("urgent_court_title")) + "</h2><p>" + esc(t("urgent_court_body")) + "</p>" + telBtn(VLA_PHONE.number, VLA_PHONE.tel, { emergency: true, label: t("call_now") }) + "<p>" + statusChip([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]) + "</p>";
      if (!openStatus([{ d: [1, 2, 3, 4, 5], o: "08:00", c: "18:00" }]).open) h += '<p class="warn">' + esc(t("urgent_after_hours")) + "</p>";
      h += '<p class="small">' + esc(t("urgent_court_hint")) + "</p></div>";
    }
    h += '<div class="choices"><button type="button" class="primary" id="urgent-continue">' + esc(t("urgent_continue")) + '</button><button type="button" class="secondary" id="urgent-back">' + esc(t("back")) + "</button></div>";
    h += '<p class="small muted">' + esc(t("tis_body")) + "</p>";
    el.innerHTML = h; show("urgent-result");
    $("urgent-continue").onclick = function () { show("step-problem"); };
    $("urgent-back").onclick = function () { state.urgent = null; show("step-urgent"); };
  }

  /* ---------- place UI ---------- */
  function setPlaceNote(key, vars) { var n = $("place-note"); if (key) { n.textContent = t(key, vars); n.hidden = false; } else n.hidden = true; }
  function usePlace(p) { state.place = p; renderResults(); }
  function preferredSuburb(list) {
    if (!list || list.length < 2) return null;
    var counts = {};
    list.forEach(function (s) { if (s.lga) counts[s.lga] = (counts[s.lga] || 0) + 1; });
    var top = null, n = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > n) { n = counts[k]; top = k; } });
    function strip(v) { return norm(String(v || "").replace(/^(city of|shire of|rural|greater)\s+/i, "").replace(/\s+(city|shire)$/i, "")); }
    var key = strip(top);
    var hits = list.filter(function (s) { return key && strip(s.name) === key; });
    return hits.length === 1 ? hits[0] : null;
  }
  function placeFromSuburb(s, base) {
    return { kind: "suburb", name: s.name, label: s.name + " " + (s.postcode || base.postcode), postcode: s.postcode || base.postcode, lat: s.lat, lng: s.lng, lgas: s.lga ? [s.lga] : (base.lgas || []), suburbs: base.suburbs && base.suburbs.length ? base.suburbs : (base.ambiguous || []), suburbChosen: true, exactSuburb: true };
  }
  function showMissSuggestions(list) {
    var ul = $("place-suggest");
    if (!ul) return;
    if (!list || !list.length) { ul.hidden = true; ul.innerHTML = ""; return; }
    ul.innerHTML = list.map(function (x) { return '<li><button type="button" data-v="' + esc(x.value) + '">' + esc(x.text) + "</button></li>"; }).join("");
    ul.hidden = false;
    qsa("button", ul).forEach(function (b) { b.onclick = function () { $("place-input").value = b.getAttribute("data-v"); ul.hidden = true; submitPlace(); }; });
  }
  function submitPlace() {
    var typed = $("place-input").value;
    var res = resolvePlace(typed);
    if (res.error) {
      setPlaceNote(res.error, { q: String(typed || "").trim() });
      showMissSuggestions(res.suggestions);
      return;
    }
    setPlaceNote(res.corrected ? "place_did_you_mean" : null, res.corrected ? { place: res.corrected } : null);
    $("place-suggest").hidden = true; $("place-suggest").innerHTML = "";
    $("suburb-pick").hidden = true;
    if (res.ambiguous && res.ambiguous.length > 1) res.suburbs = res.ambiguous;
    if (res.kind === "postcode" && res.suburbs && res.suburbs.length > 1) {
      var pref = preferredSuburb(res.suburbs);
      if (pref) { var p = placeFromSuburb(pref, res); p.autoSuburb = true; p.centroidLat = res.lat; p.centroidLng = res.lng; p.spreadKm = res.spreadKm; usePlace(p); return; }
    }
    usePlace(res);
  }
  function showSuburbPick(list, base) {
    var box = $("suburb-pick");
    box.innerHTML = '<p>' + esc(t("place_pick_suburb")) + '</p><div class="choices">' + list.slice(0, 30).map(function (s, i) { return '<button type="button" class="secondary" data-sub="' + i + '">' + esc(s.name + (s.postcode ? " " + s.postcode : "")) + "</button>"; }).join("") + '<button type="button" class="secondary" id="sub-none">' + esc(t("place_pick_none")) + "</button></div>";
    box.hidden = false;
    qsa("[data-sub]", box).forEach(function (b) { b.onclick = function () { var s = list[+b.getAttribute("data-sub")]; box.hidden = true; usePlace({ kind: "suburb", label: s.name + " " + (s.postcode || base.postcode), postcode: s.postcode || base.postcode, lat: s.lat, lng: s.lng, lgas: s.lga ? [s.lga] : base.lgas, suburbs: [], suburbChosen: true, exactSuburb: true }); }; });
    $("sub-none").onclick = function () { box.hidden = true; usePlace(base.kind === "postcode" ? base : { kind: base.kind, label: base.label, postcode: base.postcode, lat: base.lat, lng: base.lng, lgas: base.lgas, suburbs: base.ambiguous || [] }); };
    box.scrollIntoView && box.scrollIntoView({ block: "nearest" });
  }
  function accKmText(m) {
    var km = Number(m) / 1000;
    if (!(km > 0)) return "";
    var n = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
    return nf(n);
  }
  function suggestApproximateLocation(r, acc) {
    var input = $("place-input");
    input.value = r[1] + " " + r[0];
    if (input.focus) input.focus();
    if (acc > 0) setPlaceNote("loc_approximate", { km: accKmText(acc) });
    else setPlaceNote("loc_approximate_unknown");
    placeNoteIsValidation = false;
    var box = $("place-manual") || input;
    if (box.scrollIntoView) box.scrollIntoView({ block: "nearest" });
  }
  function useLocation() {
    if (!navigator.geolocation) { setPlaceNote("loc_denied"); return; }
    setPlaceNote("loc_finding");
    navigator.geolocation.getCurrentPosition(function (pos) {
      var c = pos.coords, acc = Math.round(c.accuracy || 0);
      if (!inVic(c.latitude, c.longitude)) { setPlaceNote("loc_outside"); return; }
      var near = nearestRow(c.latitude, c.longitude);
      var r = near.row;
      if (!r) { setPlaceNote("loc_outside"); return; }
      // Desktops and laptops often return a Wi-Fi or IP fix that can be many km off.
      // If accuracy is worse than 1.5 km (or missing), do not silently pick a suburb.
      if (!acc || acc > GEO_CONFIRM_ACC_M) {
        suggestApproximateLocation(r, acc);
        return;
      }
      usePlace({ kind: "geo", name: r[1], label: r[1] + " " + r[0], postcode: r[0], lat: c.latitude, lng: c.longitude, lgas: r[5] ? [r[5]] : [], suburbs: [], exactSuburb: true, accuracyM: acc, accuracyNote: t("loc_found", { m: nf(acc) }) });
    }, function () { setPlaceNote("loc_denied"); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  // A complete 4-digit postcode that is not a Victorian postcode switches the button off and says why (no silent default).
  var placeNoteIsValidation = false;
  function validatePostcodeTyped(v) {
    var b = $("place-use"); v = String(v || "").trim();
    var bad = null;
    if (/^\d{4}$/.test(v)) { var r = resolvePlace(v); if (r.error) bad = r.error; }
    if (bad) { b.disabled = true; b.setAttribute("aria-disabled", "true"); setPlaceNote(bad); placeNoteIsValidation = true; }
    else { b.disabled = false; b.removeAttribute("aria-disabled"); if (placeNoteIsValidation) { setPlaceNote(null); placeNoteIsValidation = false; } }
  }
  function bindPlace() {
    var input = $("place-input"), ul = $("place-suggest");
    input.addEventListener("input", function () {
      validatePostcodeTyped(input.value);
      var s = suggestions(input.value);
      if (!s.length) { ul.hidden = true; ul.innerHTML = ""; return; }
      ul.innerHTML = s.map(function (x, i) { return '<li><button type="button" data-v="' + esc(x.value) + '">' + esc(x.text) + "</button></li>"; }).join("");
      ul.hidden = false;
      qsa("button", ul).forEach(function (b) { b.onclick = function () { input.value = b.getAttribute("data-v"); ul.hidden = true; submitPlace(); }; });
    });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { ul.hidden = true; submitPlace(); } });
    $("place-use").onclick = function () { ul.hidden = true; submitPlace(); };
    $("use-location").onclick = useLocation;
    $("place-skip").onclick = function () { state.place = null; renderResults(); };
    qsa("[data-back]").forEach(function (b) { b.onclick = function () { show(b.getAttribute("data-back")); }; });
  }
  function renderFitChips() { /* fit chips live on the place step */
    if ($("fit-box")) return;
    var box = document.createElement("div"); box.id = "fit-box";
    box.innerHTML = '<h3 data-i18n="fit_title"></h3><div class="chips" id="fit-chips"></div>';
    $("step-place").insertBefore(box, $("place-manual") ? $("place-manual").nextSibling : $("place-note"));
    var chips = $("fit-chips");
    chips.innerHTML = FITS.map(function (f) { return '<button type="button" class="chip" aria-pressed="false" data-fit="' + f + '" data-i18n="fit_' + f + '"></button>'; }).join("");
    qsa("[data-fit]", chips).forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-fit"); state.fit[k] = !state.fit[k]; b.setAttribute("aria-pressed", state.fit[k] ? "true" : "false"); }; });
  }

  /* ---------- all services (search + filters, not tied to a place) ---------- */
  function renderAllControls() {
    var tsel = $("all-topic"), asel = $("all-area"), cur = tsel.value || "any", cura = asel.value || "any";
    tsel.innerHTML = '<option value="any">' + esc(t("all_topic_any")) + "</option>" + CATS.filter(function (c) { return c[0] !== "unsure"; }).map(function (c) { return '<option value="' + c[0] + '">' + esc(t("cat_" + c[0])) + "</option>"; }).join("");
    asel.innerHTML = '<option value="any">' + esc(t("all_area_any")) + '</option><option value="statewide">' + esc(t("all_area_statewide")) + '</option><option value="local">' + esc(t("all_area_local")) + "</option>";
    tsel.value = cur; asel.value = cura;
  }
  function allMatches() {
    var q = norm($("all-q").value), topic = $("all-topic").value, area = $("all-area").value;
    return SERVICES.filter(function (s) {
      if (state.hidden[s.id]) return false;
      if (area === "statewide" && !s.statewide) return false;
      if (area === "local" && s.statewide) return false;
      if (topic !== "any") { var cm = catMatch(s, topic); if (!cm || cm === "general") return false; }
      if (q) {
        var hay = norm([s.name, s.org, s.suburb, s.postcode, s.address, (s.phones || []).map(function (p) { return p.number; }).join(" "), s.notes].join(" "));
        return q.split(" ").every(function (w) { return hay.indexOf(w) >= 0; });
      }
      return true;
    }).sort(function (a, b) { return (a.statewide ? 1 : 0) - (b.statewide ? 1 : 0) || (a.name < b.name ? -1 : 1); });
  }
  function renderAllList() {
    var list = allMatches();
    var seen = {}, out = [];
    list.forEach(function (s) {
      var k = s.phones && s.phones[0] && s.phones[0].tel;
      if (k && !s.statewide && s.org && seen[k + "|" + s.org]) { seen[k + "|" + s.org].others.push(s); return; }
      var row = { s: s, others: [] }; if (k && !s.statewide && s.org) seen[k + "|" + s.org] = row; out.push(row);
    });
    $("all-count").textContent = t("all_count", { n: nf(out.length) });
    $("all-list").innerHTML = out.length ? out.map(function (row) {
      var s = row.s, ph = s.phones && s.phones[0];
      return '<article class="service" data-id="' + esc(s.id) + '"><h3>' + esc(s.name) + '</h3><p class="small">' + (s.statewide ? "🌏 " + esc(t("statewide_badge")) : "📍 <bdi>" + esc([s.address, s.suburb, s.postcode].filter(Boolean).join(", ")) + "</bdi>") + " " + statusChip(s.hours) + "</p>"
        + (row.others.length ? '<p class="small others">' + esc(t("other_offices", { list: row.others.map(function (o) { return o.suburb; }).join(", ") })) + "</p>" : "")
        + (ph && !s.noDirectCall ? telBtn(ph.number, ph.tel, { label: t("call_word") }) : "")
        + (s.address ? '<p><a class="btn secondary" href="' + esc(gmapsDir(s)) + '" rel="noopener" target="_blank"><span class="ico" aria-hidden="true">🗺️</span><span>' + esc(t("open_gmaps")) + "</span></a></p>" : "")
        + '<p class="small"><a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(t("website")) + '</a> · <a href="' + esc(s.scopeUrl || s.sourceUrl || s.url) + '" rel="noopener" target="_blank">' + esc(t("scope_page")) + "</a></p></article>";
    }).join("") : '<p class="warn">' + esc(t("all_none")) + "</p>";
  }
  function openAll() { renderAllControls(); renderAllList(); show("step-all"); }
  function bindAll() {
    $("see-all").onclick = openAll;
    $("all-q").addEventListener("input", renderAllList);
    $("all-topic").addEventListener("change", renderAllList);
    $("all-area").addEventListener("change", renderAllList);
  }

  /* ---------- speech ---------- */
  function setListenUi(on) {
    var b = $("r-listen"); if (!b) return;
    b.lastElementChild.textContent = on ? t("stop_listen") : t("listen");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    var m = $("listen-msg"); if (m) { if (on) { m.textContent = t("listen_playing"); m.hidden = false; } else if (!m.getAttribute("data-err")) m.hidden = true; }
  }
  function stopSpeech() { state.speaking = false; setListenUi(false); try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} }
  function speakChunks(chunks, idx) {
    if (!state.speaking) return;
    if (idx >= chunks.length) { state.speaking = false; setListenUi(false); return; }
    var u = new window.SpeechSynthesisUtterance(chunks[idx]);
    u.lang = SPEECH[state.lang] || "en-AU";
    u.onend = function () { speakChunks(chunks, idx + 1); };
    u.onerror = function () {
      if (!state.speaking) return;
      state.speaking = false; setListenUi(false);
      var m = $("listen-msg");
      if (m) { m.textContent = t("listen_unsupported"); m.setAttribute("data-err", "1"); m.hidden = false; }
    };
    window.speechSynthesis.speak(u);
  }
  function startSpeaking(text) {
    var parts = text.split(/([.!?\u3002\uff01\uff1f]\s+)/), chunks = [], cur = "";
    parts.forEach(function (p) {
      if (!p) return;
      if (cur && (cur + p).length > 200) { chunks.push(cur.trim()); cur = p; }
      else cur += p;
    });
    if (cur.trim()) chunks.push(cur.trim());
    if (!chunks.length) return;
    state.speaking = true; setListenUi(true);
    speakChunks(chunks, 0);
  }
  function toggleSpeech() {
    var m = $("listen-msg");
    if (!(window.speechSynthesis && window.SpeechSynthesisUtterance)) { if (m) { m.textContent = t("listen_unsupported"); m.setAttribute("data-err", "1"); m.hidden = false; } return; }
    if (state.speaking) { stopSpeech(); return; }
    var src = $("results-top"); if (!src) return;
    var first = src.querySelector(".service") || src;
    var text = (first.innerText || first.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) {}
    var synth = window.speechSynthesis;
    if (typeof synth.getVoices === "function" && synth.getVoices().length === 0) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return; done = true;
        if (m) { m.textContent = t("listen_unsupported"); m.setAttribute("data-err", "1"); m.hidden = false; }
      }, 3000);
      synth.addEventListener("voiceschanged", function onVoices() {
        try { synth.removeEventListener("voiceschanged", onVoices); } catch (e) {}
        if (done) return; done = true; clearTimeout(timer);
        startSpeaking(text);
      });
      return;
    }
    startSpeaking(text);
  }

  /* ---------- install (PWA) ---------- */
  var deferredPrompt = null;
  function isStandalone() { return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; }
  function isIOS() { var ua = navigator.userAgent || ""; return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); }
  function updateInstallUi() {
    var card = $("install-card");
    if (isStandalone()) { card.hidden = true; return; }
    $("install-btn").hidden = !deferredPrompt;
    $("ios-help").hidden = false; $("ios-help").open = isIOS();
    $("android-help").hidden = !!deferredPrompt && !isIOS(); $("android-help").open = !isIOS() && !deferredPrompt;
    card.hidden = false;
  }
  function initInstall() {
    window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; updateInstallUi(); });
    window.addEventListener("appinstalled", function () { deferredPrompt = null; $("install-card").hidden = true; });
    $("install-btn").onclick = function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      Promise.resolve(deferredPrompt.userChoice).then(function () { deferredPrompt = null; updateInstallUi(); });
    };
    updateInstallUi();
  }

  /* ---------- footer ---------- */
  function renderFooter() {
    var upd = (state.status && state.status.checkedOn) || DATA.verifiedOn;
    $("foot").innerHTML = "<p>" + esc(t("footer_operator")) + "</p><p>" + esc(t("footer_ranking")) + "</p><p>" + esc(t("footer_affiliate")) + "</p><p>" + esc(t("footer_updated", { date: dateLabel(upd) })) + " " + esc(t("footer_auto")) + "</p><p>" + esc(t("footer_not_advice")) + " " + esc(t("footer_privacy")) + "</p><p>" + esc(t("footer_mt")) + "</p>"
      + '<details class="privacy"><summary>' + esc(t("privacy_title")) + "</summary><p>" + esc(t("privacy_body")) + "</p><p>" + esc(t("privacy_location")) + "</p><p>" + esc(t("privacy_feedback")) + "</p></details>"
      + '<p class="footlinks"><a href="sources.html">' + esc(t("footer_sources")) + '</a> · <a href="about.html">' + esc(t("footer_about")) + '</a> · <a href="privacy.html">' + esc(t("footer_privacy_page")) + '</a></p>'
      + '<p class="footlinks"><a href="' + esc(mailtoReport("site", null)) + '">' + esc(t("footer_feedback")) + '</a> · <a href="' + REPO + '/issues/new?labels=wrong-info&title=' + encodeURIComponent("Site mistake") + '" rel="noopener" target="_blank">' + esc(t("report_github")) + "</a></p>" +
      (state.hiddenCount ? "<p>" + esc(t("hidden_note", { n: nf(state.hiddenCount) })) + "</p>" : "");
  }

  /* ---------- live status ---------- */
  function applyStatus(st) {
    if (!st || typeof st !== "object") return;
    state.status = st; state.hidden = {}; state.hiddenCount = 0;
    var map = st.services || {};
    Object.keys(map).forEach(function (id) { if (map[id] && map[id].hide) { state.hidden[id] = true; state.hiddenCount++; } });
    renderFooter();
    if (state.step === "results") renderResults();
  }
  function loadStatus() {
    if (typeof fetch !== "function") return;
    try {
      fetch((window.NAV_CONFIG && window.NAV_CONFIG.statusUrl) || "data/status.json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("status " + r.status); return r.json(); }).then(applyStatus).catch(function () {
        var n = $("offline-note"); if (!navigator.onLine) { n.textContent = t("offline_note"); n.hidden = false; }
      });
    } catch (e) {}
  }

  /* ---------- init ---------- */
  // Quick exit: open exactly ONE new tab on a neutral site (window.open only; the original tab's history is not touched).
  // Then clear what is on screen in the original tab, so nothing sensitive is left behind. If the browser blocks the new tab, leave in this tab instead.
  var QUICK_EXIT_URL = "https://www.bom.gov.au/";
  function quickExit() {
    var now = Date.now();
    if (state._qe && now - state._qe < 1500) return;
    state._qe = now;
    var w = null;
    try { w = window.open(QUICK_EXIT_URL, "_blank"); if (w) { try { w.opener = null; } catch (e2) {} } } catch (e) { w = null; } // (the noopener feature would make open() return null even on success)
    try { restart(); } catch (e) {}
    if (!w) { try { window.location.replace(QUICK_EXIT_URL); } catch (e) {} }
  }
  function init() {
    populateLang();
    $("quick-exit").onclick = quickExit;
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (e.repeat) return; var now = Date.now(); if (state._esc && now - state._esc < 700) $("quick-exit").click(); state._esc = now; } });
    bindPlace(); renderFitChips(); bindAll();
    var lang = pickInitialLang(); $("lang-select").value = lang;
    setLang(lang, true);
    loadStatus(); initInstall();
    $("update-reload").onclick = function () { window.location.reload(); };
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1") && !window.__NAV_NO_SW) {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        reg.addEventListener("updatefound", function () { var w = reg.installing; if (w) w.addEventListener("statechange", function () { if (w.state === "installed" && navigator.serviceWorker.controller) { $("update-text").textContent = t("update_ready"); $("update-banner").hidden = false; } }); });
      }).catch(function () {});
    }
    window.addEventListener("online", loadStatus);
    window.__nav = { lgaOk: lgaOk, resolvePlace: resolvePlace, state: state, buildResults: buildResults, openStatus: openStatus, hoursText: hoursText, t: t, setLang: setLang, GEO_CONFIRM_ACC_M: GEO_CONFIRM_ACC_M, gmapsDir: gmapsDir, asciiDigits: asciiDigits };
  }
  init();
})();
