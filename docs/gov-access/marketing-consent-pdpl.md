# Marketing consent as PDPL evidence — open questions

**Who asked:** MM-08, customer notification preferences per channel and per
event.
**What MM-08 built:** a grid of switches the customer owns — one per channel
(SMS, email, WhatsApp) and per event (service, estimate, invoice, appointment,
message, marketing) — and a marketing opt-in that is a recorded decision
rather than a stored setting. The code is
`server/src/routes/customer-notification-preferences.ts` (the three routes
`GET /customer-app/notification-preferences`,
`PUT /customer-app/notification-preferences/:channel/:event` and
`POST /customer-app/notification-preferences/marketing-consent`),
`server/src/db/schema.ts` (the `customer_notification_preferences` and
`marketing_consent_records` tables, migration
`server/drizzle/0091_customer_notification_preferences.sql`), the resolver the
senders read in `server/src/notify/customer-preferences.ts`, the contract in
`packages/contract/src/entities/customer-notification-preferences.ts`, and
the screen in
`app/src/screens/portals/client/ClientPortalNotificationPreferences.tsx`.
**What MM-08 did NOT build:** any connection to an authority, and any claim
that a consent record is legally sufficient. See below.

## Where our code stops

There is no authority to call. SDAIA is a regulator, not an API, and the
PDPL's own obligations are legal duties rather than requests. So the code
stops at **recording the decision**, and the boundary is deliberate:

| What we store | What it is | What it is NOT |
|---|---|---|
| `decision` (`granted` / `withdrawn`) | the decision the customer made on a channel | not a legal opinion that the decision is valid |
| `policy_version` | the version of the notice the decision was taken against | not a verified consent form; the text itself is not stored |
| `locale` | the language the notice was read in | not proof of comprehension |
| `source` (`portal_toggle`) | where the decision was taken | not a wider collection surface — only the customer's own toggle exists |
| `created_at` | when it was taken | not when the message was sent |

The record deliberately holds **no message content, no phone number and no
email address**: it is evidence that a decision was taken, about a channel, at
a time, against a notice. A marketing campaign's own content lives in the
automation run log, not in the consent record.

## The two rules the code enforces

1. **Marketing cannot be enabled without evidence.** The preference endpoint
   refuses `PUT …/marketing` with `enabled: true` (422), and the database
   refuses the same write independently:
   `customer_notification_preferences_guard()` in
   `server/drizzle/0091_customer_notification_preferences.sql` raises unless
   the newest `marketing_consent_records` row for that customer and channel is
   a `granted`. The consent row and the preference row are written in one
   transaction, consent first. A second route could not skip the evidence step.
2. **The newest decision wins.** A withdrawal is not shadowed by the grant
   before it, and the marketing dispatcher reads the consent record rather
   than the preference row — so an opted-out channel is never used, which
   `server/tests/customer-notification-preferences.test.ts` proves against a
   recording transport (the assertion is on which phone numbers the workshop
   asked to message, not on what the API returned).

## Who may write a consent record

Only the customer. Staff **read** these rows — a marketing run has to see who
opted out of which channel — but the database refuses a staff write on both
tables (`w_insert_customer_or_platform` and its UPDATE and DELETE siblings),
so the answer a customer gave cannot be changed by the workshop, even by a
route that forgot to check the scope. The route refuses a staff member with
403 first; the policy is what holds when a later route does not.

This matters for the evidence, not only for privacy: a consent record that
the workshop could edit would evidence the workshop's decision rather than the
customer's.

## Open questions for a human — these need counsel, not code

1. **Is a toggle on a portal screen "consent" under PDPL, and is a stored
   version string enough evidence?** The record says the customer agreed to
   the notice whose version is `2026-01`. It does not store that text, and the
   version string is not a cryptographic link to it. If counsel wants the
   wording itself retained (or a hash of it), the table needs a column — and
   possibly a notice-content table — and a decision about who owns the copy.
2. **What is the permitted purpose, and does marketing need one consent or
   several?** The record has a channel but no purpose. If offers, promotions
   and seasonal campaigns need separate consents, the key needs a purpose
   column, and the customer-facing screen needs one switch per purpose rather
   than one per channel.
3. **Is bundling the marketing consent with the transactional preferences
   acceptable?** Today the grid shows transactional switches (no consent
   needed — the service is the contract) next to the marketing consent, and
   they are in one screen. Whether a customer who must accept the marketing
   switch to save their transactional ones would be an unfair design, and
   therefore invalid consent, is a question of substance, not implementation.
4. **How long is the consent record kept, and what does the right to erasure
   do to it?** The record is append-only, and the audit trail is the point of
   it — but PDPL's erasure right is also a duty. The record holds
   `customer_id`, so erasing the customer leaves a consent record pointing at
   a row that no longer exists. This needs a decision: anonymise the
   `customer_id` on erasure while keeping the decision's date and channel, or
   keep the record and justify the retention, or delete it and lose the
   evidence that a withdrawal happened. `docs/pdpl-erasure-plan.md` is the
   place that decision belongs; it is still PLANNED.
5. **Is a withdrawal allowed to be as light as the grant?** Today a withdrawal
   is recorded with the same fields as a grant. If a withdrawal needs a
   reason, a confirmation step, or a cooling-off period, the screen and the
   table both need more.
6. **What does the customer need to be able to see, and for how long?** The
   screen shows the date of the decision and the notice version. Whether
   PDPL requires a copy of the consent on request, a period in which it can
   still be produced, or a receipt handed to the customer at the moment of
   granting, is unanswered.
7. **Is the notice version bumped when the wording changes, and who signs
   it off?** `MARKETING_CONSENT_POLICY_VERSION` is a constant in
   `packages/contract/src/entities/customer-notification-preferences.ts`. A
   new version does not retroactively re-consent anyone, which is presumably
   right, but whether existing consents must be re-collected when the wording
   changes materially is a question for counsel.

## Neighbouring work that reuses this

- **OC-14 (AI opt-in)** is the closest sibling: it records a second kind of
  consent for the same person. If both end up in one place, the question is
  whether one table of consent records with a `purpose` column serves both,
  rather than a table per purpose. The `server/src/gov/` convention and the
  `gov_integrations` table (G-02) do not apply to either: neither records a
  consent that needs an authority's confirmation.
- **CC-05 (location at punch)** and **G-07's other rows** are employment
  records, not marketing, and share nothing with this.
- **`server/src/routes/marketing-automation.ts`** is the only sender that
  consumes this today, and it reads the resolver rather than the table
  directly. A future sender — a campaign route, an appointment reminder — must
  go through `server/src/notify/customer-preferences.ts` for the same reason
  this one does: one place that answers "may I use this channel", so an
  opt-out cannot be honoured by one sender and missed by the next.
