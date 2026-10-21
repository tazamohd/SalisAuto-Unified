# Vehicle and driver document verification (G-03)

**Status: not started at the authority side. Everything below is a question, not a finding.**

This file holds the open questions for a human to put to the authorities we would
need. It names no endpoint, no service, no field name and no document format,
because none of those has been confirmed with anyone, and a guessed one is worse
than an absent one: it looks like an integration and fails silently in
production.

What GV-02 built is the **place** an official check plugs into:

| Piece | Where | What it is |
|---|---|---|
| The port | `server/src/gov/ports/document-verifier.ts` | `DocumentVerifier` — our own types. `verify(target, decision, context)` returns an outcome or throws. It knows nothing about any authority. |
| The refusal | `server/src/gov/ports/document-verifier.ts` | `GovAccessNotConfigured` — raised when the requested source has no adapter. The route turns it into the contract's `external_dependency_unavailable` (503) with the reason in both languages. |
| The registry | `server/src/gov/adapters/registry.ts` | Adapters register by id. **`manual` is the only one registered.** `gov_api` is reserved and absent, which is what keeps the official button disabled with a reason. |
| The one adapter | `server/src/gov/adapters/manual-document-verifier.ts` | A staff member's own check: an outcome and a note. It reaches nothing outside the building. |
| The route | `server/src/routes/document-verification.ts` | `GET /document-verifications/:subjectKind/:subjectId`, `POST …/verify`, `POST …/verify-official`. The last one is routed on purpose: it answers with the explicit refusal today, and runs an adapter the day one is registered. |
| The record | `server/src/db/schema.ts` (`documentVerifications`), migration `server/drizzle/0092_document_verifications.sql` | `verification_status` (`unverified` · `verified` · `failed`), `verification_source` (`manual` · `gov_api`), `verified_at`, `verified_by`, `verification_note`, `reference_number`. A CHECK holds the status and its evidence together, so a "verified" cannot be written without a source, a time and a reason. |
| The contract | `packages/contract/src/entities/document-verification.ts` | The vocabulary the server, the driver's roster (MM-01), the expiry engine (MM-02) and the screens all share. |
| The screens | `app/src/screens/registry/DocumentVerificationPanel.tsx`, mounted in `VehicleDetail.tsx` and `DriverDetail.tsx` | The badge, the manual check, and the **disabled** "Verify with official source" button that points at the server's reason. |

**No code path writes `gov_api` today.** The column exists so that the day an
authority answers, the answer has somewhere to land without a schema change.

## The documents, and the identifiers we hold

| Document | Whose | Where the workshop's copy lives now | The identifier we hold | What we do **not** hold |
|---|---|---|---|---|
| **Registration** (the vehicle's certificate) | vehicle | MM-02's `vehicle_documents` (kind `registration`); the expiry engine reads its expiry | the number as printed on the certificate — free text, up to 80 characters | the authority's own record of the certificate, its issue history, or any statement that the certificate is genuine |
| **Insurance** (the policy) | vehicle | MM-02's `vehicle_documents` (kind `insurance`) | the policy number as printed | the insurer's record, the cover's terms, or whether the policy was ever in force on a given day |
| **Periodic inspection** (the certificate) | vehicle | MM-02's `vehicle_documents` (kind `periodic_inspection`) | the certificate number as printed | the inspection record itself, the pass/fail result, or the vehicle's inspection history |
| **Driving licence** | driver | MM-01's `drivers` row (`licence_number`, `licence_expires_on`) | the licence number as printed on the card | the licence holder's record, the categories, the endorsements, or whether the card has been cancelled |
| **Residence permit (iqama)** | driver | MM-01's `drivers` row (`iqama_number`, `iqama_expires_on`), when the driver holds one | the permit number as printed | the permit holder's record, its validity, or the sponsor's standing |

Two things are worth stating plainly, because the screens must not blur them:

- **An expiry is not a verification.** The state beside a date (valid /
  expiring / expired) is arithmetic on the date we recorded; it says what the
  date says. The verification state is a separate question — *has anybody
  checked this paper, and what did they find* — and it is the only one this
  feature records.
- **A number is not a proof.** We store the number as printed. We do not
  assume a format, we do not validate one, and we do not check a checksum,
  because the formats differ by authority and none has been confirmed with one.

## The identifiers we hold, and the ones an official check would need

If an official check exists, it will key on something. What we hold today:

- **the document's own number**, as printed (`reference_number` on the
  verification record, and the number columns on `vehicle_documents` /
  `drivers`);
- **the subject**: a `vehicles.id` for a car's papers, a `drivers.id` for a
  person's;
- **the vehicle's plate and VIN** (`vehicles.plate`, `vehicles.vin`) — a plate
  is a display string and a VIN is a written-down number, so neither is an
  authority-side key on its own;
- **the dates**: the issue date and the expiry date, as recorded.

So the question that decides everything is: **for each of the five documents,
what does the authority key on — the document number we read off the paper, the
vehicle's VIN, the driver's identity, or something else entirely?** Until that
is answered, no request shape can be written, and none has been guessed.

## Open questions

1. **Which authority issues each of the five, and which of them can be checked
   by machine at all?** A registration certificate and an inspection
   certificate are issued by different bodies, and a motor insurance policy is
   issued by a private insurer — which may not be a government body at all, in
   which case it does not belong in this register and needs its own line
   (perhaps a regulated-authority row of its own).
2. **Is there a verification service at all for each one, or only a registry
   to read in person?** Some may have no query interface, in which case
   "verified" can only ever mean "a person checked the paper", and the product
   should say so rather than promise an official answer it cannot get.
3. **What is the query key, and is it the number on the paper?** If the
   authority keys on a different identifier — a VIN, a plate, a file number
   printed elsewhere, an internal id — then the workshop's copy of the number
   is not enough, and either the paper must carry that identifier too or the
   check must be done on another field.
4. **What does a response look like, and what does it *not* include?** Does an
   answer state that the document is current, or only that a document with
   that number exists? The difference decides whether `verified` can mean
   "genuine and current" or must mean "an authority recognised this number".
   A response that does not carry a validity statement must not be recorded
   as a pass.
5. **What is the cost, the rate limit and the availability window per
   document?** A check the workshop cannot afford per customer, or cannot run
   outside office hours, is a product decision before it is an integration.
6. **What consent or lawful basis covers checking a person's licence and
   residence permit against a source?** This is G-07's territory (PDPL) as
   much as G-03's: the verification record holds a person's licence number and
   a note about it, and the retention period and the erasure path for that
   record are counsel's question, not ours.
7. **May a check be performed on a document the customer has not produced
   themselves?** If a check needs the subject's consent, a garage holding a
   licence copy on a counter is already holding personal data; the record of a
   check adds to it.
8. **Who may perform and record a check?** Today the answer is "a workshop
   staff member with the `vehicles` module". A driver document rides the
   vehicle's grant because MM-01's registry entry says so; if a future
   `drivers` module is introduced, the grant for checking a person's licence
   should move with it, and that is a change to the RBAC matrix rather than to
   this feature.
9. **Should a `failed` check be kept, or only its reason?** A failed check on
   a customer's licence is a record about a person that will be read by
   somebody. Keeping it is more honest than deleting it; deleting it is
   smaller. This is a counsel question with a product answer attached.
10. **What happens to a document that the authority says no longer exists?**
    The `failed` state exists and is recorded with its reason, but whether the
    workshop may work on the vehicle while a document has failed is a policy
    decision the product does not make yet — deliberately. The screen states
    the failure; it does not block the work.

## What must not happen meanwhile

- No endpoint, service name, request shape, field name, credential or
  certificate is to be written down in code, in a test, or in a document, until
  a human has confirmed it with the authority. The `gov_api` source id and the
  `DocumentVerifier` port are the *shape* of the integration, not its content.
- No check may report `verified` without a source, a time and a reason. The
  database enforces it (`document_verifications_evidence_check`), the contract
  enforces it, and the audit trail records the act beside the change.
- The official button stays **disabled and explained** while the source is
  absent. Hiding it would make a missing capability look like a feature nobody
  built.

## Neighbours

- **MM-01** (driver master record, G-01/G-03) holds the licence and iqama as
  the workshop read them, and derives the expiry state on read. It claims no
  verification, and GV-02 does not change it. MM-01 asked whether a driver
  document should point at `drivers.id` or at `customers.id`: GV-02 now points
  at **`drivers.id`**, so the question is answered in the direction MM-01
  suggested, and nothing was written against a `customers` id.
- **MM-02** (expiry alerts, G-03) reads the dates of the same five documents
  and raises the alerts. It reads dates, never authenticity, and GV-02 adds
  nothing to its tables.
- **MM-04** (fuel log) and **MM-16** (driver app) would reuse this port if they
  ever need to know whether a document is genuine; today they read the vehicle
  identity only.
- **GV-01** (identity verification, G-01) is a different question — *is this
  person who they say they are* — and has its own port.
- **GL-11 / GV-03** (employee iqama) reuse the same five-document vocabulary
  but are about staff records, not drivers.
