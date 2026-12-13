# Lawyer self-listing and user reviews — design (code written, NOT live)

Status: the rules, PII filter, Worker and database schema are written and tested (`worker/`, 5 tests pass). **Nothing is deployed.** A Cloudflare account has to be created in a browser (the bot has no browser), so the endpoint does not exist yet. The website hides both features until `config.js` gets a `reviewsApi` URL, so no visitor sees a broken form.

## What the owner asked for
A. Lawyers can submit themselves (name, firm, practising certificate no., ABN, areas, languages, suburb, contact). The system checks the VLSB+C certificate, the ABN, and discipline. A moderator queue approves. Then the lawyer is listed with a "verified" badge. Free, no paid placement, no fee sharing.
B. Users can review without logging in: three structured ratings (easy to contact, responded, clear explanation), an optional comment of up to 280 characters with a PII filter. Everything is moderated before it is shown. No average until 5 reviews. Rate limit by a salted hash, no IP stored. Guidelines and a right of reply for the lawyer.

## How it works
```
lawyer form --POST /api/listings--> Worker --> D1 listings (status pending_checks)
                                              |
        nightly GitHub Action (tools/legal-nav-verify.py --listings) re-checks each pending/approved listing:
          ABN Lookup status Active ........ automatic (ABN view page works without a key)
          website loads + phone on page ... automatic
          VLSB+C practising certificate ... MANUAL: the register is a protected form (anti-bot POST). A moderator opens
                                            https://lsbc.vic.gov.au/register-of-lawyers, types the name, ticks "current"
          Discipline ...................... MANUAL: https://lsbc.vic.gov.au/consumers/registers-lawyers/information-about-lawyer-disciplinary-action
                                            (and the VCAT list). Struck-off or suspended = reject
        weekly routine (the bots) works through the queue: approve / reject / ask the lawyer to fix
approved + all four checks ok --> shown with "Checked on <date>" badge  (isPublishable() in worker/rules.js)
```
A listing is **publishable only if all four checks passed and a moderator approved**. The badge says what was checked and when. It is not a quality claim.

Reviews: `POST /api/reviews` accepts only `listing_id`, three integers 1-5, optional comment, and a "I contacted or used this lawyer" tick. Any other field is rejected, so personal data cannot arrive by accident. The comment is scrubbed (emails, phones, URLs, long numbers, street addresses, "Mr/Ms X", two capitalised words in mid-sentence become `[removed]`). Everything goes to `pending`. Only `approved` reviews are returned. The average is returned only when 5 or more reviews are approved. The reply of a lawyer is stored in `replies` and moderated the same way, and shown beside the review.

Rate limit: `SHA-256(daily secret + IP + listing)` is kept in KV for 24 hours, then deleted. The IP is read from the request header, used for the hash, and never written. The secret changes every day, so hashes cannot be linked across days.

## Review guidelines (shown on the form)
1. Review only your own contact with this lawyer. Tick the box to confirm.
2. Say what happened to you: was it easy to contact, did they reply, was it explained clearly.
3. Do not name people. Do not write phone numbers, emails, case details or what the case was about.
4. Do not say a lawyer is dishonest, negligent or broke the law. Report that to the VLSB+C instead.
5. Do not write a review for pay, for a friend, or for a competitor. Fake reviews are against the law (ACCC, Australian Consumer Law).
6. Reviews are read by a person before they are shown. We may refuse or edit out parts. The lawyer can reply.

## Risks the owner should know (not legal advice)
- **Defamation and fake reviews.** Pre-moderation lowers the risk, it does not remove it. The ACCC treats fake or hidden-incentive reviews as misleading conduct, and so can the site. We publish the rules, keep the audit trail (`moderated_on`, `moderation_note`), and never reward a review.
- **Earlier instruction.** Earlier in this project the owner said: no success rates, no invented ratings. Structured ratings from real users are a different thing, but they are still not "official data". The UI must label them "reported by people who contacted this lawyer, not checked by us".
- **Lawyer advertising rules.** The Legal Profession Uniform Law limits how lawyers may advertise. Letting lawyers list themselves for free is fine. Letting them quote the reviews in their own ads may not be. Ask the VLSB+C or a solicitor before adding a "share this review" feature.
- **Privacy rule.** The owner's earlier rule was: no case text sent anywhere. The review comment is the one exception, and it is opt-in, separate from the problem and place the visitor chose (they are never sent with it), filtered, and moderated. If the owner wants zero free text, set `MAX_COMMENT = 0` in `worker/pii.js` and the form shows only the three ratings.
- **Privacy law.** A lawyer's business details are public information they choose to publish, so storing them is fine (they tick `consent_public`). Reviews hold no identity.

## What is needed from the owner to go live
1. Create a free Cloudflare account in a browser (email: the bot mailbox, no card, no phone) and an API token, then run `CLOUDFLARE_API_TOKEN=... worker/deploy.sh` (creates D1 + KV, applies the schema, sets the salt, deploys; see worker/README.md).
2. Put the Worker URL in `config.js` as `reviewsApi` and add it to `connect-src` in the CSP in `index.html`.
3. Decide the comment question above.
Then the client forms (lawyer form, review form, reply) are the remaining UI work. They were not built, to keep the site free of dead buttons.
