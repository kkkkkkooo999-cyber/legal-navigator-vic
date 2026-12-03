-- Cloudflare D1. No IP addresses, no user identifiers, no case text. Reviews are pre-moderated.
CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, firm TEXT NOT NULL, cert_no TEXT NOT NULL, abn TEXT NOT NULL,
  areas TEXT NOT NULL, languages TEXT NOT NULL, suburb TEXT NOT NULL, postcode TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, website TEXT,
  status TEXT NOT NULL DEFAULT 'pending_checks', checks TEXT NOT NULL, verified_on TEXT, created_on TEXT NOT NULL, reply_policy_ack INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id TEXT NOT NULL REFERENCES listings(id),
  easy_to_contact INTEGER NOT NULL, responded INTEGER NOT NULL, clear_explanation INTEGER NOT NULL,
  comment TEXT, pii_removed TEXT, status TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  created_on TEXT NOT NULL, moderated_on TEXT, moderation_note TEXT
);
CREATE TABLE IF NOT EXISTS replies (   -- right of reply by the lawyer, moderated the same way
  id INTEGER PRIMARY KEY AUTOINCREMENT, review_id INTEGER NOT NULL REFERENCES reviews(id), body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_on TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_listing ON reviews(listing_id, status);
