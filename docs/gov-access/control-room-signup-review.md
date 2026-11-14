# Control Room sign-up review — open questions

Register rows **G-05**, **G-08**, **G-19**, **G-20** (and G-01, G-09, G-16 as
neighbours). Screen: «مراجعة طلب اشتراك» (`Control-Room-Review`,
`app/src/screens/control-room/CRReview.tsx`). Data: `CrSignupReview` in
`app/src/data/repository/rows-control-room.ts`.

Nothing in this file has been confirmed with any authority. No endpoint,
field name, signing scheme or response shape is quoted from a specification.

## Where our code stops

The design's «التحقق» panel reads «مطابق» (matched) beside the commercial
registration, the VAT number, the authorized signatory and the national
address. None of those checks is connected, so the screen does not say it.
Each check line carries a state from *our* vocabulary
(`CrReviewCheckState`):

| Line | What the screen says | Why | Register row |
|---|---|---|---|
| Commercial registration | "Format valid · Official check not connected (G-05)" | `commercialRegistryVerifierFor('gov_api')` raises `GovAccessNotConfigured`; `POST /platform/registrations/:id/registry-check` answers 503. | G-05 |
| VAT number | "Format valid · Format check only" | No lookup of the VAT register exists anywhere in the code. | G-19 (new) |
| Authorized signatory | "WhatsApp code confirmed" | Our own one-time code proves the mobile, not the person or their authority to sign. | G-01 (identity), G-05 (is this person on the CR) |
| National address | "As declared · N branches on the map" | No National Address lookup exists. | G-20 (new) |
| Activity | "Allowed · Official check not connected (G-08)" | "Allowed" means SALIS AUTO serves this activity; whether the entity is licensed for it is G-08. | G-08 |
| Payment method | "Card on file" | A card the payment provider tokenized; no verification is claimed. | G-16 |
| Risk check | "Low / High" | Our own platform data: cancelled or overdue accounts. No authority. | none |

Today the live Control Room client does not serve the review at all
(`RepositoryError('unsupported')`, `apis-control-room.ts`); the planned
endpoint is in `project/handoff/API_ENDPOINTS.md` under "Control Room ·
requests group". The demo build's fixtures follow the same vocabulary.

## Open questions for a human

1. **VAT number (G-19).** Does SALIS AUTO need an official lookup of a
   tenant's VAT registration at sign-up at all, or is the platform operator's
   manual decision on the `tax` verification state (V5-01, `POST
   /platform/registrations/:id/verification/tax`) the intended control? If a
   lookup is wanted: which service publishes it, may a platform call it on a
   tenant's behalf, and what may be stored (G-07)?
2. **National address (G-20).** Is a National Address check required to
   activate a tenant, or only to print an address on a tax invoice (G-06)?
   Which provider, under what terms, and does the tenant have to consent first?
3. **Signatory.** Is a WhatsApp code to the signatory's mobile enough to send
   the set-up link to them, or must the signatory's identity (G-01) and their
   appearance on the CR (G-05) be verified before activation?
4. **Decision without official checks.** Until G-05/G-08 have adapters, may a
   platform operator approve a sign-up on the format checks and the papers
   alone? The screen allows it today, and says plainly which checks did not
   run; whether that is acceptable is a policy decision, not a code one.
5. **Insurer and supplier partners.** The requests page lists an insurer's
   licence as "on file · official check not connected". Which authority holds
   an insurer's licence, and is a Najm membership (G-09) something to check or
   only to record?
