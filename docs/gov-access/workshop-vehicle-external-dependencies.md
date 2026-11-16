# Workshop & vehicles — the seven screens that wait on something outside this repository

Written 2026-11-16, while completing the 29 remaining MVP workshop screens and
the 13 remaining MVP vehicle screens. **Nothing here has been confirmed with any
provider, authority or vendor.** No endpoint, field name, signing scheme, fee
or eligibility rule below is authoritative, and no code in this repository
calls any of them.

## What these seven are

The MVP capability matrix lists seven screens in the workshop and vehicle
capabilities whose delivery class is *future* or *external dependency*. The
registry records each of them as `EXTERNAL_DEPENDENCY` / `BLOCKED`, with the
dependency named in its `blockers` field, so none of them can be mistaken for
work that is merely unfinished.

| Registry | Screen | Route | The named dependency | What exists today |
|---|---|---|---|---|
| `F-025` | Vehicle Tracking | `/vehicle-tracking` | GPS/telematics device | generic feature kit |
| `F-029` | Fleet Tracking | `/fleet-tracking` | GPS/telematics device fleet | a real component (`app/src/screens/workshop/FleetTracking.tsx`), no data |
| `F-034` | Telematics Integration | `/telematics-integration` | telematics provider integration | generic feature kit |
| `F-036` | License Plate Recognition | `/license-plate-recognition` | camera + LPR vision service | generic feature kit |
| `F-211` | Blockchain Service History | `/blockchain-service-history` | chain endpoint + wallet | generic feature kit |
| `F-046` | Computer Vision QC | `/computer-vision-qc` | computer-vision model service | a real component (`app/src/screens/workshop-ops/ComputerVisionQC.tsx`) reading the `quality_control` register |
| `F-207` | Drone Inspection | `/drone-inspection` | drone hardware + flight service | generic feature kit |

"Generic feature kit" means the screen renders through the shared feature-map
layout with no implementation of its own — it is the honest placeholder the
seam provides, and it is deliberately *not* given a fake data source. Only
`F-046` reads real data; it is the one of the seven that is a finished screen
waiting for a model service rather than a screen waiting to be written.

## Why none of them may simply be built

Three of the seven touch something a person, a regulator or a vendor owns, and
building them would mean either guessing or faking:

1. **Telematics (F-025, F-029, F-034).** A position is not a fact about the
   garage; it is a reading from a device the garage does not own, delivered by a
   provider we would have to contract with. The register already carries the
   commercial side of this: row **G-02** (Integration Center) lists the
   telematics providers in the catalog with no connector, and the demo
   integration fixture note (2026-10-23) records that Wialon has no connector
   in this repository.
2. **Licence-plate recognition (F-036).** A camera reading a plate is a
   vision service; the *plate* it reads belongs to a person, and in the Kingdom
   the record behind a plate sits with the traffic authority. The register
   already has a row for that authority — `docs/gov-access/moroor-traffic-records.md`
   (Moroor / General Department of Traffic) — and that row is itself explicit
   that the access route is unknown and that it may be brokered through
   Absher/Nafath rather than direct.
3. **Drone inspection (F-207).** A drone is hardware, and flying it over a
   vehicle in a garage yard is a regulated activity with a licensing authority
   and airspace rules. Which authority, and what a garage may do, is not
   something this repository can assert.

`F-211` (blockchain service history) and `F-046` (computer-vision QC) are
different in kind: a chain endpoint and a model service are commercial products
with commercial contracts. Their open questions are contracts, not authorities
— except that `F-211` names a *wallet*, and a wallet is a key to an identity
and, if any value is ever carried on the chain, a regulated-adjacent concern.

## Where our code would stop, when the time comes

Per the repository's own rule, code that talks to a government or regulated
authority lives under `server/src/gov/`, with the interface in
`server/src/gov/ports/` and the provider code in `server/src/gov/adapters/`.
The ports that exist today are `identity-verifier.ts`, `document-verifier.ts`,
`commercial-registry.ts` and `online-payment.ts`. **None of them fits these
seven**, so each would need its own port, and each port would need an adapter
before any screen could read a real answer.

The honest intermediate state for a screen in this position is the one the
repository already uses: an explicit refusal, not a stub. `GovAccessNotConfigured`
is the error a route raises when the integration is not configured, and the
client already renders a named "not configured" state rather than a fabricated
row. `F-046` is the screen that shows what that looks like — it reads the
garage's own `quality_control` register and says the model service is not
attached, instead of returning a pass it did not compute.

## Open questions for a human

**Telematics (F-025, F-029, F-034)**

1. Which provider, and under what commercial terms? The catalog has candidates
   but no connector, so no position has ever been read.
2. Is a position record personal data under PDPL (register row G-07)? A
   vehicle's location is a location of a person who is in it. If it is, the
   retention question belongs with counsel, and the answer may constrain
   whether tracking is offered at all.
3. Does a garage need the *history* of a position, or only the current one?
   The distinction decides whether the screen is a live map or a report, and
   the registry's `purpose` says "live location tracking for vehicles in
   service or delivery" — which is the harder of the two.

**Licence plate recognition (F-036)**

4. Is the plate read only to *match* a car already in the garage's book, or is
   it read to *discover* a car? Matching against the tenant's own plates is an
   internal lookup; discovering cars raises the traffic-authority question that
   `moroor-traffic-records.md` leaves open.
5. If a plate is read, does the garage need the authority's record behind it,
   or only the characters on the metal? The first is a government access
   question (row G-03's neighbourhood); the second is a camera question.
6. Is the captured image of the vehicle retained, and for how long? A plate
   photograph is personal data in the same way the plate is.

**Drone inspection (F-207)**

7. Which authority licenses the flight, and does a garage hold that licence?
   No answer may be written into code until this is known.
8. Is the drone's camera the same case as the LPR camera above — a vision
   service with a regulated flight on top?

**Blockchain service history (F-211)**

9. Which chain, and whose endpoint? A wallet implies a key; a key that signs
   anything a customer cares about is a security product, not a feature.
10. What is on the chain, and is it a copy of the garage's own records? If the
    chain holds a *service history*, then a customer reading it reads a record
    the garage also holds — which raises the same question the shared vehicle
    history screen already answers (`server/src/routes/public-vehicle-history.ts`):
    what may be exposed, to whom, and for how long.
11. Is any value ever carried on the chain, or is it purely a tamper-evident
    record of the garage's own history? The answer decides whether a regulated
    activity is in scope at all.

**Computer vision QC (F-046)**

12. Which model, run where, and who is accountable for a pass it computes? A
    quality control record that a customer or an insurer reads has to name
    what judged it.

## What was checked, and what was not touched

No code for these seven was changed in this work, and no provider was called.
The screens keep their registry blocker, which is the fact a reader needs:
these are not unfinished screens, they are screens waiting on something outside
this repository.

The nearest existing rows in `docs/gov-access/REGISTER.md` are **G-02** (the
integration catalog and credentials, which the commercial providers sit on),
**G-03** (vehicle and driver document sources — the nearest neighbour for the
plate, and the row the vehicle screens in this work already stop at), and
**G-07** (PDPL/SDAIA, which the location and the retained image both belong
under). `docs/gov-access/moroor-traffic-records.md` holds the traffic-authority
questions for the plate, and `docs/gov-access/workshop-floor-pdpl.md` holds the
floor's retention questions.
