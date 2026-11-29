# Najm — accident reports and liability determination

Opened by V5-22, 2026-10-19. **Nothing here has been confirmed with Najm.** No
endpoint, field name, signing scheme, fee or eligibility rule below is
authoritative; every line is a question for a human with a contract in hand.

## What we believe this is (unconfirmed)

Najm is the Saudi accident-reporting and claims-settlement service the market
uses for motor incidents. Our interest is narrow: a claim in this product
records a *liability determination* and an *official report reference*, and
today both arrive on paper or by telephone.

## Where our code stops today

| What | File |
|---|---|
| The claim says out loud that it is waiting for a Najm/Moroor determination | `server/src/routes/insurance-incidents.ts:398` |
| The claim says out loud that it is waiting for an official report reference | `server/src/routes/insurance-incidents.ts:405` |
| `najm` exists as a provider category and a report source, nothing more | `packages/contract/src/entities/insurance.ts` (`insuranceProviderCategory`), `server/src/db/schema.ts:2005`, `:5444`, `:5565` |
| The org records Najm as a provider with a readiness it can actually prove | `server/src/db/schema.ts:5559` (`insurance_providers`), written through `server/src/registry.ts:1383` and `server/src/writers.ts:1517` |

There is no socket, no credential and no adapter. `reportSource: 'najm'` is a
record of where a human says the paper came from — it is not a check that
happened.

## The port this would need

Not written. V5-22 stopped before writing it because the shared
`gov_integrations` table and the port/registry/`GovAccessNotConfigured` pattern
that register row G-02 assigns to **GV-01** are not in the repository yet, and
`AGENTS.md` requires reusing them rather than making a second one. The intended
shape, for whoever picks this up after GV-01 lands:

- `server/src/gov/ports/accident-report-source.ts`, an `AccidentReportSource`
  port, modelled on `server/src/gov/ports/document-verifier.ts` — an outcome is
  a recorded fact with a source, a time and a reference, never "probably".
- An unconfigured integration raises `GovAccessNotConfigured`; the route turns
  that into a 503 with a localized message. There is no code path that returns
  a liability determination without an authority behind it.

## Open questions for a human

1. Is there a Najm API for a repair facility at all, or is a garage's only
   lawful route the insurer (so our port should target the insurer, with Najm
   as the insurer's own upstream)?
2. Who may hold the credential — the garage, the insurer, or a broker? Our
   tenancy model needs to know whose row the credential sits on.
3. Is a report reference enough to retrieve a determination, or does the
   request need the policy, the plate and a consent artefact from the
   claimant?
4. Does a determination ever change after it is first issued? If it does, the
   claim needs to re-read rather than cache, and the schema needs a supersede
   trail like `insurance_repair_authorizations` already has.
5. What does Najm consider personal data here, and what does PDPL (register row
   G-07) require us to minimise before storing a third party's details on the
   claim?

## Who would reuse this

- The insurance claim workspace (`app/src/screens/insurance/CaseBrowse.tsx` and
  the claim tabs) — the `missing` list at `insurance-incidents.ts:398` is
  written in the exact words a determination would answer.
- Any later task that wants a claim to progress without a human retyping a
  report reference.

## Update, 2026-11-29 (Wave 3 Step 2, insurance C6): the port now exists

The port named above has been written, so the "Not written" section above is
out of date:

- **Port:** `server/src/gov/ports/najm-report.ts`, `AccidentReportSource.match({ najmNumber, plate, accidentDate })`, which returns `{ matched, liabilityPct }`.
  `accidentReportSource()` always raises `GovAccessNotConfigured`, with
  `INSURANCE_FLOW_MESSAGES` wording in English and Arabic. It uses
  `GovAccessNotConfigured` from `server/src/gov/ports/document-verifier.ts`,
  as the other ports do. No adapter exists, and no endpoint or field name is
  guessed. The query field names are **ours**, not Najm's.
- **Where our code stops:** `najmState()` in
  `server/src/services/insurance/claims.ts`. The insurer assessor's review
  (`GET /portal/insurer/claims/:id`, screen I2) catches the refusal and shows
  `validation.najmMatched = 'unverified'`. It never shows `ok`. The claim's Najm
  number is stored exactly as typed (`insurance_claims.najm_number`, plus
  `report_reference` with `report_source = 'najm'`).
- **Tested:** in `server/tests/insurance-flow.test.ts`, the review shows
  `unverified`.

Open question added:

7. Should a confirmed match change what the assessor sees? Should a mismatch
   block approval, or only warn? Today the check can only ever read
   `unverified`, so this decision has not been made.
