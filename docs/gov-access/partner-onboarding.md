# Partner onboarding — open questions

Register rows **PP-1** to **PP-4** (`docs/gov-access/REGISTER.md`, section
"Partner portals · foundation"). Opened by the partner-portals foundation.

Nothing in this file has been confirmed with any authority. No endpoint, field
name, signing scheme, fee or eligibility rule is quoted from a specification.
Where this document names a shape it is **ours**.

## Where our code stops

| What | File |
|---|---|
| The registration page asks the commercial-registry port for a record | `server/src/partner/public-routes.ts`, `POST /public/partner-applications/registry-lookup` |
| That port has no adapter, so it refuses with Arabic and English wording | `server/src/gov/ports/commercial-registry.ts` (`GovAccessNotConfigured`) |
| An operator reads the uploaded documents and decides | `server/src/partner/platform-routes.ts`, `POST /platform/partner-applications/:id/decision` |
| The required documents per kind | `packages/contract/src/entities/partner.ts` (`PARTNER_REQUIRED_DOCUMENTS`) |

No code path in the foundation returns «verified» for an organisation. An
application is approved by a person, with the decision recorded against the
operator.

## PP-1 — commercial registry for applications (G-05 reused)

Questions that are specific to partners; the general ones are in
`commercial-registry.md`.

1. The registration page sends only a ten-digit number and, optionally, the
   name the person typed. Does the authority answer by number alone, or does
   it need the owner's national ID or a one-time code from the owner?
2. The record may belong to a **branch** or a sole proprietorship whose
   registered name differs from the trading name on the contract. Which field
   is the legal name we should store as `organizations.name`?
3. How soon after a change in the registry does the answer change? An
   application can sit for days before it is reviewed; should the reviewer
   re-check at decision time?
4. May a number that exists at the authority be used by a different person to
   create an application? The foundation allows one open application per
   number and relies on the operator's review to catch impersonation.

## PP-2 — VAT number

1. Is there an authority look-up that confirms a VAT number belongs to a named
   organisation, separate from e-invoicing onboarding?
2. If so, is it available to a platform that is not the taxpayer?
3. The application accepts a VAT number only as typed (fifteen digits starting
   with 3) and as an uploaded certificate. Is a stricter check on the number
   itself, such as a published check digit, defined? We do not guess one.

## PP-3 — Najm for insurers

See `najm-accident-reports.md` for the questions about the service itself.
Additions from the insurer's side:

1. Does an insurer fetch a report by its own claim number, by the accident
   report number the workshop typed, or by plate and date?
2. Does the insurer need its own credentials with Najm, or can the platform
   act for several insurers under one agreement? The answer decides whether
   the credential lives in `gov_integrations` per partner organisation or per
   platform.
3. What does the insurer see when the report is not final? The claim board
   shows «could not fetch the report» and keeps the claim; the retry
   interval on the board («every 5 minutes») is a design assumption.

## PP-4 — insurer licence

1. Which authority licenses and supervises insurers today? The brief names
   SAMA; this repository cannot confirm whether that is still correct.
2. Does it publish a register of licensed insurers that can be queried, and
   under what terms?
3. What does «standing» mean for an insurer (active, suspended, withdrawn),
   and is it the same vocabulary as the commercial registry's?
4. Until a look-up exists, the operator reads the uploaded licence. Should the
   review screen require them to record the licence number and expiry they
   read, so that an expiry reminder can be raised?

## What would reuse this

- The platform registration check (G-05) and its manual approval screen read
  the same registry port.
- Any insurer or fleet screen that re-checks a counterparty's registration
  uses the same adapter without changes.
- A supplier-side VAT check, if one exists, would also serve the platform's
  tax verification state (`verification/tax`), which is manual today.
