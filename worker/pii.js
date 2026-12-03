// PII filter for the optional review comment. Pure functions (no I/O) so they can be unit-tested and reused by the moderation queue.
const RULES = [
  ["email", /[A-Z0-9._%+-]+\s*(?:@|\(at\)|\[at\])\s*[A-Z0-9.-]+\s*(?:\.|\(dot\)|\[dot\])\s*[A-Z]{2,}/gi],
  ["url", /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|org|net|au|gov|edu)(?:\.[a-z]{2})?\b\S*/gi],
  ["phone", /(?:\+?61|\(?0[2-478]\)?)[\s-]?\d(?:[\s-]?\d){7,8}\b|\b1[38]00[\s-]?\d{3}[\s-]?\d{3}\b|\b13[\s-]?\d{2}[\s-]?\d{2}\b/g],
  ["longnumber", /\b\d(?:[\s-]?\d){6,}\b/g],                       // ABN/TFN/licence/case numbers, card numbers
  ["address", /\b\d{1,4}[A-Za-z]?(?:\/\d{1,4})?\s+[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s+(?:St|Street|Rd|Road|Ave|Avenue|Dr|Drive|Ct|Court|Ln|Lane|Pde|Parade|Hwy|Highway|Pl|Place|Cres|Crescent|Bvd|Boulevard)\b\.?/g],
  ["title_name", /\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Judge|Magistrate|Justice|Senior Constable|Constable|Sergeant)\.?\s+[A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+)?/g],
  ["name_pair", /(?<![.!?]\s)(?<!^)\b[A-Z][a-z'’-]{2,}\s+[A-Z][a-z'’-]{2,}\b/g], // two capitalised words in mid-sentence: probably a person or firm name
];
const SAFE = new Set(["Victoria Legal Aid", "Legal Aid", "Legal Help", "Fair Work", "Community Legal", "Legal Centre", "Legal Service", "New South", "South Wales"]);
export function scrub(text) {
  let out = String(text ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  const found = [];
  for (const [kind, rx] of RULES) {
    out = out.replace(rx, (m) => { if (kind === "name_pair" && [...SAFE].some((s) => s.includes(m) || m.includes(s))) return m; found.push(kind); return `[${kind === "name_pair" || kind === "title_name" ? "name" : kind} removed]`; });
  }
  return { text: out, removed: found, changed: found.length > 0 };
}
export const MAX_COMMENT = 280;
