# Mojaz — periodic technical inspection records

Opened by V5-22, 2026-10-19. **Nothing here has been confirmed with Mojaz.** No
endpoint, field name, signing scheme, fee or eligibility rule below is
authoritative.

## What we believe this is (unconfirmed)

Mojaz is named in this project's writing as the mandatory periodic technical
inspection record for a vehicle, described there as "public-data API; some
access agreements required" — which is a claim from our own notes, not from
Mojaz.

## Where our code stops today

| What | File |
|---|---|
| `mojaz` exists as a provider category and nothing more | `packages/contract/src/entities/insurance.ts:113`, `server/src/db/schema.ts:5566` |
| The org records Mojaz as a provider with a provable readiness | `server/src/db/schema.ts:5559` (`insurance_providers`) |
| An inspection is a document a person checked, through the manual adapter | `server/src/gov/adapters/manual-document-verifier.ts` (`inspection` is in `SUPPORTED`) |
| The reserved id for an official inspection source, deliberately unregistered | `server/src/gov/adapters/registry.ts` (`gov_api` on `unavailableDocumentVerifiers()`) |

There is no socket, no credential and no adapter.

## Relationship to rows already in the register

**This row almost certainly does not need a new port.** An inspection is
already one of the five document types the `DocumentVerifier` port (register
row **G-03**, `server/src/gov/ports/document-verifier.ts`) was written for, and
`registry.ts` already reserves the `gov_api` adapter id for exactly the day an
official source becomes reachable — asking for it today already raises
`GovAccessNotConfigured`, and the route already turns that into a localized
503. A Mojaz adapter is therefore `server/src/gov/adapters/` plus a
registration line, not a second port, and `AGENTS.md` requires reusing G-03
rather than making a new one.

What that adapter still cannot have is a place to record *that the integration
is not connected*, which is the shared `gov_integrations` table that register
row G-02 assigns to **GV-01**. That is why V5-22 stopped here instead of
writing the adapter.

## Open questions for a human

0. **Which service is Mojaz?** This file reads it as the periodic technical
   inspection record. An earlier, unmerged draft of V5-22 (PR #144) read the
   same name as a *vehicle history report* (recorded accidents, previous
   owners, last odometer) for pre-purchase and intake inspections. Neither
   reading comes from Mojaz. If the history reading is right, this is not a
   `DocumentVerifier` adapter at all and the row needs its own port; if the
   inspection reading is right, nothing below changes.
1. Is there an inspection-record API, and is a repair facility entitled to call
   it, or is the record the owner's to produce?
2. Is the key the plate, the chassis/VIN, or a registration number? Our
   `DocumentVerificationTarget.referenceNumber` is deliberately the number *as
   recorded*, which may not be the key an authority wants.
3. Does a record carry an expiry date we may rely on for the expiry-alert work
   (migration `0103_document_expiry_alerts.sql`), or only a pass/fail at a date?
4. Is a failed inspection disclosed to a third party at all? A garage learning
   a car failed is not obviously the same permission as an owner learning it.
5. Fees per lookup, and whether a cached record may be re-shown without a new
   call (this decides whether the outcome is a stored fact or a live read).

## Who would reuse this

- GV-02 / G-03, directly — this is an adapter for the port that already exists.
- MM-02 expiry alerts and `0103_document_expiry_alerts.sql`, which today alert
  on dates a person typed.
- MM-06 and MM-10, both of which recorded in `REGISTER.md` that a future "this
  car's inspection expires before your next visit" warning would sit on G-03.
