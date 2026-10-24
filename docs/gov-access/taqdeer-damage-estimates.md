# Taqdeer — damage estimates and repair-cost assessment

Opened by V5-22, 2026-10-19. **Nothing here has been confirmed with Taqdeer.**
No endpoint, field name, signing scheme, fee or eligibility rule below is
authoritative; every line is a question for a human with a contract in hand.

## What we believe this is (unconfirmed)

Taqdeer is named in this project's own audits as a damage-assessment /
repair-cost estimation partner in the Saudi motor-claims chain. Our interest is
narrow: a claim in this product carries a claimed amount, an approved amount
and supplements, and today the number an assessor arrived at is retyped by a
person.

## Where our code stops today

| What | File |
|---|---|
| `taqdeer` exists as a provider category and nothing more | `packages/contract/src/entities/insurance.ts` (`insuranceProviderCategory`), `server/src/db/schema.ts:5565` |
| The org records Taqdeer as a provider with a readiness it can prove | `server/src/db/schema.ts:5559` (`insurance_providers`), via `server/src/registry.ts:1383` / `server/src/writers.ts:1517` |
| The amounts an assessment would inform are written by people | `server/src/db/schema.ts` (`insurance_claims` claimed/approved amounts, `insurance_claim_supplements`) |
| A demo register row exists in a test only, never in product code | `server/tests/insurance-case.test.ts:525` |

There is no socket, no credential and no adapter.

## The port this would need

Not written — same reason as the other V5-22 rows: it depends on the shared
`gov_integrations` table and the port/registry/`GovAccessNotConfigured` pattern
that register row G-02 assigns to **GV-01**, which is not in the repository.
Intended shape afterwards: `server/src/gov/ports/damage-estimate-source.ts`, a
`DamageEstimateSource` port whose outcome carries the assessor, the time, the
reference and the amount in halalas, and which raises
`GovAccessNotConfigured` when unconfigured.

## Open questions for a human

1. Is Taqdeer reachable by a repair facility, or only by an insurer or a
   licensed assessor? If only the latter, the port's subject is the insurer.
2. Is an estimate a document we receive, or a figure we query? A document
   belongs with the uploads; a figure belongs on the claim with provenance.
3. Does an estimate bind the insurer's approved amount, or is it advisory? If
   it is advisory, nothing in this product may treat it as the approved amount
   — the supplement flow stays the authority.
4. What currency and rounding does an estimate use, and does it separate parts,
   labour and VAT? Our money columns are halalas integers; a provider that
   sends decimal riyals needs an explicit conversion rule, not a cast.
5. Who owns the estimate as a record — can we store it at all, and for how
   long (register row G-07, PDPL)?

## Who would reuse this

- The claim workspace supplement flow — a supplement is exactly the place an
  estimate revision would land.
- Any later task that wants an estimate to pre-fill a quotation rather than be
  retyped. It must not auto-approve: approval is an insurer decision.
