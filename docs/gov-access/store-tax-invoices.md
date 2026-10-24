# Tax invoices for store orders — ZATCA, and the Salla order link

Written by MKT-STORE-01 (the parts-shop launch kit, 2026-10-22). The register row is **G-06**
(ZATCA e-invoicing), with one addition this work makes: the shop's own invoice route.

## What the owner decided

On 2026-10-21 the owner decided that the tax invoice for a parts-shop order is issued by **SALIS
AUTO**, not by Salla, and named the gate: **ZATCA Phase 2 onboarding**, and **a Salla → SALIS AUTO
order link**, with **Salla's own ZATCA app as the fallback** until both are done.

The commercial and marketing side of that decision lives in `marketing/store/TAX_INVOICES.md` and
`marketing/store/POLICIES.md` §8. This file is the part that belongs in the register: where our
code stops, what is not built, and what only a human can answer.

## Where our code stops

**Nowhere, and that is deliberate.** This work built a catalogue, a policy, an announcement week and
a site page. It touched no server code, no adapter and no table.

- **ZATCA (the regulated authority).** The e-invoice service exists at `server/src/zatca/`: Phase 1
  implemented, Phase 2 built and tested against a local mock only. It is not connected to Fatoora,
  and the store does not change it. The XML, the hash chain and the QR are untouched.
- **Salla (a commercial platform, not an authority).** There is no Salla adapter in this repository
  and none was added. No Salla endpoint, field name, webhook shape or signing scheme is named in any
  file written by this work — the order link is described as a requirement, never as a call.
- **The shared integration registry.** The `gov_integrations` table (row G-02) does not exist yet;
  the register says GV-01 creates it. When the Salla adapter is built it must use that table rather
  than make its own, and it must not be built ahead of it.

## What would have to be true

1. **ZATCA Phase 2 onboarding.** Our environment issues clearance and reporting documents against
   Fatoora, with the production VAT number of the issuing entity. Today: built, tested against a
   local mock, no production connection.
2. **A Salla → SALIS AUTO order link.** The order arrives with the buyer's name, VAT number and
   address, so an invoice can be raised against it — and a credit note issued when the order is
   cancelled or the part returned. Today: not built, and no Salla API has been seen.
3. **The fallback.** Salla's ZATCA app issues the invoice on our behalf. Available on the storefront
   once the merchant is set up.

## The open questions, for a human

1. **Which entity issues the store invoice — SALISCO (the parent) or SALIS AUTO (the product line)?**
   The issuing entity is the one whose VAT number and Fatoora onboarding are used, and it decides
   what the buyer sees on the invoice.
2. **Is retail sale of spare parts inside the VAT registration already held?** The shop sells to
   workshops and to car owners; the tax position for each is the tax adviser's to confirm before the
   first listing.
3. **Is Salla's ZATCA app acceptable to a business buyer?** A workshop claiming its purchases
   against its own VAT may want the invoice in its own name and may not accept a marketplace-issued
   document. This decides whether the fallback can run past the launch window.
4. **What happens to the invoice when an order is cancelled or the part is returned?** A credit note
   must come from the same system that issued the invoice — including when that system is Salla's
   app rather than ours.
5. **What is shared with Salla, and does the PDPL cover it?** Buyer name, VAT number and address are
   personal and commercial data; the processing arrangement with Salla has to be written down
   (`docs/gov-access/pdpl-retention.md`, `docs/legal/data-processing-agreement.md`).
6. **Who answers a buyer who disputes a tax invoice on a store order?** One named person, not a
   storefront.

## What may be said, and what may not

Approved now, and published in the same words on the store page and in every channel: the invoice
is issued through Salla's own ZATCA app until SALIS AUTO's own Phase 2 onboarding is complete.

Approved after conditions 1 and 2 are both closed: the invoice is issued by SALIS AUTO, with the
ZATCA QR code and hash chain.

Never, in any state: "ZATCA compliant", "ZATCA certified", «متوافق مع الزكاة والضريبة», or any
present-tense claim that we are integrated with Fatoora. `marketing/prelaunch/POSITIONING.md` §3 and
§5 say the same thing for the product, and the shop holds to it.

## Who else reuses this

- **The product's own e-invoicing (G-06)** is the same service and the same rule: nothing in
  `server/src/zatca/` may change because the shop exists.
- **A future Salla adapter** sits beside the other provider adapters in
  `server/src/integrations/` (the pattern `payments.ts` and `config.ts` follow: unconfigured by
  default, refusing with a named error rather than pretending), and would reuse the integration
  centre built by V5-03 (`server/src/integrations/center/`) rather than the PLANNED
  `gov_integrations` table, which GV-01 was to create and which the register now records as
  superseded by the integration centre.
- **Any future store on another platform** — a second marketplace, or a direct-to-customer checkout
  — inherits the same two conditions and the same fallback question, and would need its own row.
- **The retail side** (the store page, the policies, the announcement week) reads the approved
  wording from `marketing/store/TAX_INVOICES.md` §3 and must change on every platform in one move.
