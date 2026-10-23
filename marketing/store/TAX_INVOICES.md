# Tax invoices for store orders — the gate, and what we may say until it is open

Owner decision, 2026-10-21: **the tax invoice for a parts-shop order is issued by SALIS AUTO**, not by
Salla. The decision names the gate itself: ZATCA Phase 2 onboarding, and a Salla → SALIS AUTO order
link, with Salla's own ZATCA app as the fallback.

This file is the gate: what has to be true, where our code stops, what may be said in public until
then, and the questions only a human can answer.

---

## 1. Where our code stops today

**Nothing in this repository issues a tax invoice for a store order, and nothing calls Salla.**

- **ZATCA (a regulated authority).** The e-invoice service already exists at `server/src/zatca/`
  (Phase 1 implemented; Phase 2 built and tested against a local mock only). It is the same boundary
  as the register's row **G-06** — it is not reopened by this work, and this work does not change the
  XML, the hash chain or the QR.
- **Salla (a commercial platform, not an authority).** There is no Salla adapter in this repository,
  and this work adds none. No Salla endpoint, field name, webhook shape or signing scheme is guessed
  anywhere in these files. When the order link is built, it belongs beside the other provider
  adapters in `server/src/integrations/` (the pattern `payments.ts` and `config.ts` already follow:
  unconfigured by default, refusing with a named error rather than pretending), and its credentials
  come from the environment like every other provider's.
- **The shared integration registry.** `gov_integrations` (register row **G-02**) does not exist yet —
  GV-01 creates it. The Salla adapter must use that table rather than make its own, and must not be
  built ahead of it.

So the honest statement about the store today is: the invoice comes from Salla's ZATCA app, and our
own issuance is behind a gate.

## 2. The three conditions

| # | Condition | State | Who closes it |
|---|---|---|---|
| 1 | **ZATCA Phase 2 onboarding.** Our own environment issues clearance and reporting documents against Fatoora, with the production VAT number of the issuing entity. | Phase 2 built, tested against a local mock; no production connection, no Fatoora onboarding | owner + tax adviser |
| 2 | **A Salla → SALIS AUTO order link.** The order arrives with the buyer's name, VAT number and address, so an invoice can be raised against it and a returned one can be issued if the order is cancelled or returned. | not built; no Salla adapter exists | a server task, once the scope is confirmed |
| 3 | **The fallback.** Salla's ZATCA app issues the tax invoice on our behalf until (1) and (2) are both done. | available on the storefront once the merchant is set up | owner |

A fourth thing is not a condition but a consequence: when we issue the invoice ourselves, the buyer's
name and VAT number have to come from the order, and a return has to produce a credit note in the
same system that produced the invoice. Both are the reason condition (2) carries the buyer's details
and not just an order number.

## 3. What may be said in public

**Approved, now:**

- English: "The tax invoice for a store order is issued through Salla's ZATCA app until SALIS AUTO's
  own Phase 2 onboarding is complete."
- Arabic: «الفاتورة الضريبية لطلب المتجر تصدر عبر تطبيق الفوترة في سلة، إلى أن يكتمل تسجيل سلس
  أوتو في المرحلة الثانية.»

**Approved, after conditions (1) and (2) are both closed** — and only then:

- English: "Tax invoices for store orders are issued by SALIS AUTO, with the ZATCA QR code and hash
  chain."
- Arabic: «الفواتير الضريبية لطلبات المتجر تصدر من سلس أوتو، برمز الاستجابة وسلسلة التجزئة.»

**Never, in any state:**

- "ZATCA compliant", "ZATCA certified", "متوافق مع الزكاة والضريبة", "معتمد من فاتورة" — Phase 2
  waits for Fatoora onboarding and tax-adviser sign-off
  (`marketing/prelaunch/POSITIONING.md` §3 and §5).
- "Fatoora integration" as a present-tense fact.
- Any claim that the invoice arrives with the order, before it does.
- Any number of invoices issued, before there are any.

## 4. The questions only a human can answer

These are the open questions. They are recorded here and in `docs/gov-access/store-tax-invoices.md`
rather than guessed at in code.

1. **Which entity issues the store invoice?** SALISCO (the parent, `saleisco.com`) or SALIS AUTO (the
   product line). The issuing entity is the one whose VAT number and Fatoora onboarding are used, and
   it determines what the buyer sees on the invoice.
2. **Is retail sale of spare parts inside the VAT registration already held?** The store sells to
   workshops and to owners; the tax position for each is the tax adviser's to confirm before the
   first listing.
3. **Is Salla's ZATCA app acceptable to a business buyer?** A workshop that claims its purchases
   against its own VAT may want the invoice in its own name and may not accept a marketplace-issued
   document. This decides whether the fallback can run past the launch window.
4. **What happens to the invoice when an order is cancelled or the part is returned?** A credit note
   has to come from the same system that issued the invoice — including when that system is Salla's
   app rather than ours.
5. **What is shared with Salla, and does the PDPL cover it?** Buyer name, VAT number and address are
   personal and commercial data; the processing arrangement with Salla needs to be written down
   (`docs/gov-access/pdpl-retention.md` and `docs/legal/data-processing-agreement.md`).
6. **Who is the named contact for a tax dispute on a store order?** A buyer who disputes an invoice
   needs one person to answer, not a storefront.

## 5. The gate on the marketing side

The store page on `salisauto.app` and every store caption carry the invoice status as written in §3,
until the gate opens. `marketing/store/ANNOUNCEMENTS.md` holds the approved wording per post, and the
page is generated by `sites/salisauto/page-store.mjs`.

When the gate opens, three things change together, in one commit:

1. `sites/salisauto/page-store.mjs` — the invoice line switches to the "issued by SALIS AUTO" wording.
2. `marketing/store/ANNOUNCEMENTS.md` and the store post designs — the same switch, in Arabic and
   English, on every platform.
3. `marketing/store/POLICIES.md` §8 — the invoice paragraph is replaced by the terms that are then
   true.

Until then, none of the three moves on its own.
