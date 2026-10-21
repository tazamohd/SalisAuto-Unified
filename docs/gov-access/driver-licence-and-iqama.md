# Driver licence and residence permit — open questions

**Who asked:** MM-01 (N03), the driver master record.
**What MM-01 built:** a roster of who may drive, under which driving licence,
and until when it expires. `server/src/db/schema.ts` (`drivers`), migration
`server/drizzle/0102_drivers.sql`, the contract in
`packages/contract/src/entities/driver.ts`, the collection in
`server/src/registry.ts` and the screens in
`app/src/screens/registry/{Drivers,DriverDetail,DriverForm}.tsx`.
**What MM-01 did NOT build:** any check against an authority. Nothing in the
driver record says a licence is genuine, and nothing in it says an iqama is
real.

## Where our code stops

The record stores what the workshop read off the card:

| Column | Meaning | What it is not |
|---|---|---|
| `licence_number` | the number as printed on the licence | not a verified licence |
| `licence_expires_on` | the expiry printed on the licence | not a date an authority confirmed |
| `iqama_number` / `iqama_expires_on` | the residence permit, when the driver holds one | not a verified permit |
| `licence_state` / `iqama_state` | `valid` / `expiring` / `expired`, derived from the recorded date and today's date | not a statement about the document's authenticity |

The derivation is `driverDerived()` in `server/src/compliance-derive.ts`; the
server computes it on read and never stores it. The screen shows the same
three words and no more.

So the honest boundary for MM-01 is: **the roster records what the workshop
believes, and the expiry warning is arithmetic on the recorded date.** The
first place a verification would enter the product is the write path for a
driver — `server/src/writers.ts`, the `drivers` writer — and behind it a port
like `DocumentVerifier` (`server/src/gov/ports/document-verifier.ts`, still
PLANNED) or `IdentityVerifier`
(`server/src/gov/ports/identity-verifier.ts`, still PLANNED).

## Open questions for a human, and for the authority

1. **Which authority, and for which document?** The register's G-01 names
   Nafath / Yakeen / Absher-style identity verification, and G-03 names
   "vehicle and driver document sources (registration, insurance, inspection,
   licence, iqama)". Those are two different authorities with two different
   questions — *is this person who they say they are* against *is this
   document valid and current*. Nobody has confirmed which body answers which
   in Saudi Arabia, or whether a driving licence can be checked at all without
   the card being physically presented.
2. **What does an authority actually return?** A validity answer, a current
   expiry date, or a full document? If it returns an authoritative expiry
   date, that date — not the one typed in — becomes the one the roster warns
   on, and the typed date becomes a "what the card says" field. The data
   model would need a second date, and a rule about which one wins.
3. **PDPL (G-07).** A licence number and an iqama number are personal data
   belonging to a person who may not be an employee — a contractor, a
   temporary driver. What is the lawful basis for holding them, how long may
   they be kept after a driver leaves the roster, and may they be sent to an
   authority for a check? `docs/pdpl-erasure-plan.md` is still PLANNED and
   does not yet answer for this table.
4. **Is a driver's licence number personal data, an identifier, or both?**
   The number identifies a document, and the document identifies a person. A
   search box over the roster (the app's `Drivers` list filters on
   `licenceNumber`, `name`, `vehicleLabel` and `vehiclePlate`) is therefore a
   search over personal data, and the audit trail should say so.
5. **Two documents, one person — and the `customers` shortcut.** GV-02's
   `vehicle_driver_documents` table points a *driver* subject at a
   `customers` row, because the driver master record did not exist when it
   was built. Now it does. Should a driver document point at
   `drivers.id` instead, and if so, what happens to the rows GV-02 has
   already written against a `customers` id? This is a data-migration
   question for GV-02, not for MM-01, and MM-01 changed nothing in that
   table.
6. **What happens to a driver whose licence has expired?** The roster can
   record the expiry, but nothing stops the row from saying `status:
   'active'`. Should an expired licence force the driver to `suspended`?
   That is a policy question with a real consequence — a suspended driver is
   off the roster — and it belongs to a human, not to the code.
7. **Verification failure is not a rejection.** If an authority says the
   licence does not exist, the right answer is to record that on the record
   (as GV-02 records `verificationStatus: 'unverified' | 'verified' |
   'failed'`), not to refuse the write. Until a port exists, MM-01 has no
   place to put that answer.

## What reuses this

- **MM-02 expiry alerts** reads the same two dates. It wants a *notification*
   (who to tell, and when) where MM-01 has a *display state*. The dates live
   in `drivers.licence_expires_on` and `drivers.iqama_expires_on`; MM-02's
   `document_expiry_settings` would decide the window. MM-01's window is a
   constant (`DRIVER_EXPIRING_DAYS` in `server/src/compliance-derive.ts`) and
   the two must not drift apart.
- **MM-04 fuel log** names a driver on a fuel entry
  (`fuel_logs.driver_id`, `driver_name`). It would link to `drivers.id`
  rather than repeat a name.
- **MM-16 driver app** is the driver's own view of their own licence. It
  would need the same record, read through a customer-portal-shaped scope —
  and today's `r_self` policy on `drivers` refuses the `self` scope
  outright, so that task has a real access question to answer, not just a
  screen to build.
- **GV-02** documents the same driver's licence and iqama against a
  `customers` row; see open question 5.
- **GL-11 and GV-03** (employee iqama) are the staff-side mirror of this
  table: same document, same shape, different person. If the authority turns
  out to be one body for both, one port serves both.

## What MM-01 did not do, and why

- It did not add a port, an adapter, or a `gov_integrations` row: there is no
  authority to call, and inventing a request shape is how a guessed
  integration becomes a broken one. The register's G-01/G-02/G-03 rows
  remain PLANNED, with their intended paths.
- It did not add a password, a token, or any other credential to the
  `drivers` table. A driver is a person on a roster, not an account, and
  `server/tests/drivers.test.ts` asserts that against the live schema.
- It did not verify anything, and no screen claims that it did. The licence
  state is arithmetic on a date the workshop typed in.
