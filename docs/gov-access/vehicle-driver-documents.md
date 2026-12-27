# Vehicle and driver documents — open questions for an official source

Register row: **G-03**. Port: **`DocumentVerifier`**
(`server/src/gov/ports/document-verifier.ts`).
Task: **GV-02** (checklist N01, N03). Written 2026-10-19.

**Nothing in this file has been confirmed with an authority.** No endpoint,
field name, signing scheme or error code is named here, because none has been
seen. Everything below is either a fact about our own data or a question for a
human to put to the authority that owns the answer.

## What this covers

Five documents. Three belong to a vehicle, two to the person who drives it.
All five are entered by hand today, and all five are the kind of paper an
authority could in principle confirm.

| Document | Subject | Authority that owns the record (to be confirmed) | Identifier we hold | Where we hold it |
|---|---|---|---|---|
| Vehicle registration (*istimara*) | vehicle | Traffic authority / vehicle registry | `reference_number` (the registration card's number), plus the vehicle's `plate` and VIN | `vehicle_driver_documents`; `vehicles.plate`, `vehicles.vin` |
| Insurance policy | vehicle | The insurer, and the central insurance register | `reference_number` (policy number) | `vehicle_driver_documents` |
| Periodic inspection (*fahas*) | vehicle | Periodic inspection operator / traffic authority | `reference_number` (certificate number), plus plate and VIN | `vehicle_driver_documents` |
| Driving licence | driver | Traffic authority | `reference_number` (licence number) | `vehicle_driver_documents`; also `drivers.licence_number` (MM-01) |
| Iqama (residence permit) | driver | Interior / residency authority | `reference_number` (iqama number) | `vehicle_driver_documents`; also `drivers.iqama_number` (MM-01) |

A driver's licence and iqama are shown only to roles that may change vehicles
(`vehicles:e`: by default the owner, managers, advisors and the front desk).
The API leaves them out for every other role that may read vehicles.

`reference_number` is free text of a fixed width (80 characters). The formats
differ by authority and this system does not guess one — a check digit or a
length rule we invented would reject real documents.

## Where our code stops

`server/src/gov/adapters/registry.ts`. The registry maps an adapter id to an
adapter, and exactly one id is registered: `manual`
(`server/src/gov/adapters/manual-document-verifier.ts`), where a staff member
reads the paper and records what they saw with a required note.

`gov_api` is a reserved id with no adapter behind it. Asking for it raises
`GovAccessNotConfigured`, which
`server/src/routes/document-verification.ts` turns into a 503 carrying
`external_dependency_unavailable` and a message in both languages. The
`POST /vehicle-driver-documents/:id/verify-official` route exists and is
routed precisely so that the day an adapter is registered, nothing else
changes. The screen reads the same answer from
`GET /vehicle-driver-documents` (`officialVerification.available`, false) and
keeps its official button disabled with that reason shown.

No code path in this repository writes `verification_source = 'gov_api'`, and
the table's `vehicle_driver_documents_verification_evidence_check` CHECK makes
a `verified` row without a source, a time and a reason impossible to store at
all.

## Open questions for a human

**Access and legal basis**

1. Which authority, or which licensed intermediary, exposes each of the five
   records to a private workshop? Our assumption is that at least some are
   reachable only through a licensed intermediary rather than directly, and
   that assumption has not been tested.
2. What is the legal basis for a workshop to query a *person's* licence or
   iqama? A vehicle in the bay is the workshop's business; the driver's
   residency status may not be. Does a check need the driver's recorded
   consent, and if so, does our consent record (OC-14 / MM-08) satisfy it?
3. Is the result of a check something we are permitted to store, or only to
   display? `verification_note` and `verified_at` persist today. If an
   authority's answer may not be retained, the manual note stays and the
   official answer becomes display-only — which changes the table, not just
   the adapter.
4. Per-query cost or rate limit, and who pays it. This decides whether a check
   is a button a staff member presses or a nightly batch.

**Identity and matching**

5. What does an authority match a *vehicle* on — plate, VIN, registration
   number, or a combination? We hold all three, but not always all three at
   once: `vehicles.vin` is nullable.
6. What does it match a *driver* on — licence number, iqama number, national
   id, or date of birth as a second factor? We hold the first two.
7. What happens when the subject matches but a detail disagrees (a plate
   transferred, a name transliterated differently)? Three states exist today —
   `unverified`, `verified`, `failed` — and a "matched with discrepancies"
   answer has no state. Adding a fourth is a contract and migration change, so
   it needs to be known before an adapter is written, not after.

**Semantics of the answer**

8. Is the answer a point-in-time fact or a subscription? If an authority can
   notify us that a registration lapsed, that is a webhook and a
   different shape from `verify()`, and MM-02's expiry engine — not this
   port — is where it would land.
9. How long does an answer stay good? `verified_at` records when we asked.
   Nothing re-asks. A staleness rule needs the authority's own view of it.
10. What does the authority return for a document that has expired, versus one
    that never existed, versus one it refuses to answer about? Today all three
    would have to collapse into `failed` plus a note, which loses the
    distinction the workshop most needs.

**Our own open question, not the authority's**

11. **A driver document is filed against a `customers` row, not against the
    `drivers` master record.** `vehicle_driver_documents.subject_id` for a
    `driver` subject resolves against `customers`
    (`server/src/routes/document-verification.ts`, `requireSubject`). That was
    correct when 0092 was written — MM-01 did not exist yet, and the schema
    comment says so. MM-01 has since landed: migration `0102_drivers.sql`
    creates a `drivers` table that already holds `licence_number`,
    `licence_expires_on`, `iqama_number` and `iqama_expires_on`, and MM-02's
    expiry engine reads those columns. So a driving licence can now be
    *verified* against a customer row while being *watched for expiry* on a
    driver row, and the two need not be the same person.

    This is not fixed here because MM-01 ships no route: there is no API path
    that creates a `drivers` row, so retargeting `subject_id` at `drivers`
    today would make driver documents unreachable rather than more correct.
    The decision a human owes: does a driver document hang off `drivers`
    (and GV-02 waits for MM-01's routes), or does `drivers` carry the
    verification columns itself and GV-02 cover vehicles only? Either answer
    is a migration plus a route change, and picking one by default would be a
    guess about the data model.

12. There is no `drivers` permission module. The driver's papers ride the
    `vehicles` module grant (read `v`, create `c`, verify `e`) because that is
    the only grant that exists. If a workshop should be able to let a service
    advisor see a car's registration but not a driver's iqama, that needs its
    own module, and it is an access decision rather than a technical one.

## What would change when access is granted

One file is added — an adapter under `server/src/gov/adapters/` implementing
`DocumentVerifier` — and one line registers it in
`registerDefaultDocumentVerifiers()`. The table, the contract, the route and
the screen do not change: `officialVerification.available` becomes true because
the registry answers differently, and the button stops being disabled because
the server said so, not because the screen was edited.

If the answers to questions 7 or 10 require a fourth status, that is the one
case where the contract and a migration change too — which is why those
questions are worth asking before an adapter is commissioned.
