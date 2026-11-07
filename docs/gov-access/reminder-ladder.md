# Overdue-invoice reminder ladder — open questions

Written by **Finance parity Phase 2** (`docs/plans/FINANCE_ODOO_PARITY_PLAN.md`),
2026-11-07. Register rows: **G-07** (PDPL / SDAIA).

## Status: not built. No schedule, no sender, no default, no data model.

The plan lists "reminder ladder on overdue invoices, reusing the notification
stack" in Phase 2. Phase 2 built everything else in its section and
deliberately built none of this. Nothing was added to `server/src/notify/`, no
table was created, no scheduled job was registered, and no default ladder is
stored anywhere. There is no half-built ladder to find later: there is nothing.

Two different people have to answer first, and neither has.

## 1. The owner — what the ladder *is*

The plan says so itself, in §6.4: *"How many steps, on what days, over which
channel — this one touches customers, so it needs the owner's answer, not a
default."* A default here is not a placeholder, it is a decision: whichever
schedule ships is the schedule that starts messaging real customers about money
the first time an invoice goes a day past due.

Unanswered:

1. **How many steps?** Odoo ships three follow-up levels and lets a bookkeeper
   add more. One? Three? One per aging bucket (which would make it five, since
   the buckets are five)?
2. **On what days, measured from what?** Days past the due date, or days past
   the invoice date? The due date now has a *reason* behind it — a payment term
   (`invoices.payment_term`, migration 0149) — so "15-day terms chase sooner
   than 30-day terms" is now expressible and may or may not be wanted.
3. **Over which channel, in which order?** `customer_notification_preferences`
   has `email`, `sms` and `whatsapp`. An invoice reminder would be the `invoice`
   event, which defaults to **on** — see §2, because that default is the whole
   PDPL question.
4. **What stops the ladder?** Payment is obvious. A promise to pay? A dispute?
   A credit note under review? A partially allocated payment on account
   (`payments.allocated_halalas`, migration 0150) that covers most of the
   balance?
5. **Who may silence it, per customer, and is silencing it recorded?** A fleet
   customer with a 60-day internal AP cycle will be chased four times by any
   30-day ladder, and somebody will turn it off. Whether that is a preference or
   an opt-out is also §2.
6. **Does it ever escalate beyond a message?** A statement attached (the
   partner ledger endpoint this phase built would render it), a call task
   (`crm_tasks`), a credit hold on new job cards? Each is a different product.

## 2. Counsel — whether a payment reminder may be sent at all, and on what basis

Row **G-07** already carries unresolved questions on notification consent
(`docs/gov-access/pdpl-consent-requests.md`, and MM-08 is listed as a consumer
of the row). This feature does not merely touch them, it depends on them.

1. **What is the lawful basis for an unsolicited payment reminder?** A
   reminder about a debt is plausibly contractual necessity rather than
   marketing, which is why `customer_notification_preferences` defaults the
   `invoice` event to on and defaults only `marketing` to off. "Plausibly" is
   not a legal opinion, and this product should not hold one by implication of
   a default.
2. **Is a reminder "marketing" when it carries anything else?** A reminder with
   a "pay online" link (row **G-16**, port built, no provider) or a promotion is
   a different message from a bare balance. The boundary matters because
   marketing has a consent gate in the database — the
   `customer_notification_preferences_guard` trigger in
   `drizzle/0088_customer_notification_preferences.sql` refuses to enable a
   marketing row without a grant in `marketing_consent_records`.
3. **How long is consent — and withdrawal — history retained?**
   `server/src/notify/customer-preferences.ts` distinguishes `opted_out` from
   `preference` precisely because that distinction is the evidence: "they turned
   it off" and "we have no record either way" are different answers to a
   regulator. A ladder that suppresses a reminder has to record *which* of the
   two suppressed it, and for how long that record is kept. That is a retention
   question, and retention classes are G-07's (`DATA_CLASSES` in
   `packages/contract/src/entities/retention.ts`).
4. **May a reminder name the amount and the invoice number?** It is the
   customer's own data, so presumably yes — but over SMS to a number somebody
   else now owns, it is a disclosure. Is there a channel below which only "you
   have an overdue invoice, please call us" may be sent?

## 3. What Phase 2 built that a ladder would read

So that whoever builds it does not re-derive any of it:

- `GET /accounting/reports/aging` (`server/src/routes/receivables.ts`) — which
  invoices are in which of the five buckets, as of a date, computed in SQL.
  A ladder keyed on buckets reads this; it must not re-implement the boundaries,
  which live once in `server/src/accounting/aging.ts` and once as the pure
  `apAgingBucket` in `packages/contract/src/rules/payables.ts`.
- `invoices.payment_term` (migration 0149) — the term the due date was derived
  from, or NULL for a due date entered by hand. A ladder that varies by term has
  to decide what NULL means to it.
- `GET /accounting/reports/partner-ledger` — the statement a reminder would
  attach, with a server-computed running balance.
- `payments.allocated_halalas` and `payment_allocations` (migration 0150) —
  money received and not yet applied. An invoice may look unpaid while the
  customer's money is sitting unallocated, and chasing them for it would be
  wrong.

## 4. What must not happen

- No default schedule committed "to be changed later". It would send.
- No `reminder_ladders` table with a seeded row. A seeded row is a default.
- No reuse of `expiry_alerts` (MM-02) as a general reminder engine without
  answering §2 — that engine counts down document dates and tells *staff*;
  this would tell *customers*, which is the whole distinction.
