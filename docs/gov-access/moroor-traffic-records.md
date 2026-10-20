# Moroor (General Department of Traffic) — traffic records and report references

Opened by V5-22, 2026-10-19. **Nothing here has been confirmed with Moroor or
the General Department of Traffic.** No endpoint, field name, signing scheme,
fee or eligibility rule below is authoritative.

## What we believe this is (unconfirmed)

Moroor is the traffic authority whose accident report a motor claim is settled
against, and whose records cover violations and vehicle/driver standing. This
project's audits list it as "Moroor/Absher", which is a hint that the access
route may be an identity-brokered one rather than a direct API.

## Where our code stops today

| What | File |
|---|---|
| The claim says out loud it is waiting for a Najm/Moroor determination | `server/src/routes/insurance-incidents.ts:398` |
| The claim says out loud it is waiting for an official report reference | `server/src/routes/insurance-incidents.ts:405` |
| `moroor` exists as a report source and a provider category | `server/src/db/schema.ts:2005`, `:5444`, `:5565`; `packages/contract/src/entities/insurance.ts` |
| The org records Moroor as a provider with a provable readiness | `server/src/db/schema.ts:5559` (`insurance_providers`) |

There is no socket, no credential and no adapter.

## Relationship to rows already in the register

This is the row most likely to be **absorbed** rather than built. If the access
route is Absher/Nafath-brokered, the credential and the consent artefact belong
to **G-01 / `IdentityVerifier`** (GV-01), and a traffic record is then a second
method on that port rather than a port of its own. That judgement cannot be
made without GV-01 in front of us, which is one reason V5-22 stopped.

## Open questions for a human

1. Is the access route direct (a traffic-authority API) or brokered through
   Absher/Nafath? This decides whether this is its own port or a method on
   `IdentityVerifier`.
2. Does a garage have standing to query a traffic record at all, or only the
   vehicle's owner, with consent? Our tenant is a garage, not an owner.
3. Is a violation record in scope for this product at all? Nothing in the
   product asks for one today; the only recorded need is the report reference.
4. If consent is required, what is the artefact, how long is it valid, and where
   does it live — the claim, the vehicle, or the customer?
5. What does PDPL (register row G-07) allow us to retain of a third party's
   traffic record after a claim closes?

## Who would reuse this

- The claim workspace, for the same `missing` list as Najm.
- G-01 / GV-01, if the brokered route turns out to be the real one.
