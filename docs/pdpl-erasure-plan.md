# PDPL erasure plan — field by field

**Task:** OC-03 (checklist N50). **Written:** 2026-10-19.
**Code this document describes:** `server/src/pdpl/anonymise.ts`.
**Proved by:** `server/tests/pdpl.test.ts`.

> **Nothing in this document has been confirmed with legal counsel.** It records
> what the code does and why, and the open questions a lawyer still has to
> answer. See `docs/gov-access/REGISTER.md`, row G-07.

---

## 1. Erasure here means anonymisation, and the reason is specific

A data subject's erasure request does **not** delete their rows. It overwrites
the personal fields and keeps the records the law requires. Three reasons, in
descending order of how hard they are to argue with:

1. **The ZATCA document hash chain is derived from the buyer name.**
   `server/src/zatca/chain.ts` computes the pre-Phase-2 document hash as
   `sha256(hash_prev | id | code | customer_name | total | tax)` — and
   `verifyChain` **re-derives it from the row** every time it walks the org's
   documents. Overwrite `invoices.customer_name` on an issued invoice and the
   chain breaks at that invoice and stays broken for every document issued
   after it. The tenant's whole e-invoicing history becomes unverifiable.
   `server/tests/pdpl.test.ts` asserts the chain's head and length are
   unchanged across an erasure, so this is a test and not a hope.
2. **A Phase-2 buyer name cannot be changed at all.** It is inside XML signed
   under a CSID. This product has no way to re-sign a cleared document, and
   should not have one.
3. **A tax invoice is a statutory record.** Retention of invoices and the
   accounting entries behind them is an obligation independent of PDPL, and
   PDPL contemplates exactly this kind of carve-out. The exact article and the
   exact retention period are **question Q1 below** — not something this
   document decides.

A `customers` row is therefore never deleted either, and could not be:
`invoices.customer_id` references it `ON DELETE restrict`, so a delete would
either fail or take the invoice with it.

### What a field is overwritten with

| | |
|---|---|
| Most text fields | the literal marker `[erased]` (`ERASED_PERSONAL_FIELD` in `packages/contract/src/entities/pdpl.ts`) — not a fabricated name; it reads the same in Arabic and English, so a screen that has not been taught about erasure still shows something truthful |
| Nullable fields | `NULL` |
| `customers.phone` | `erased<customer id>` (`erasedPhoneToken`). The column is `NOT NULL` and `UNIQUE (org_id, phone)`, so it can be neither nulled nor set to a shared marker; the token is unique by construction, fits the column's 32 characters, and cannot be mistaken for a telephone number |
| `users.email` | `erased+<user id>@invalid`. Also `NOT NULL` and `UNIQUE (org_id, email)`. `.invalid` is reserved by RFC 2606 precisely so that it can never resolve or be delivered to |

Screens that know about erasure read `customers.anonymised_at` and show a
translated "name erased" label instead of printing the marker where a person's
name goes. `GET /pdpl/requests` and `GET /pdpl/consent-register` report an
erased subject's `subjectLabel` as `null` for the same reason.

---

## 2. Anonymised — the fifteen tables the customer anonymiser writes

In the order `anonymiseCustomer` runs them. All fifteen run in **one
transaction** with the request's own status change, so either the whole erasure
happened or none of it did.

| Table | Columns overwritten | Reached by | Note |
|---|---|---|---|
| `customers` | `name`, `phone`, `email`, `notes`, `anonymised_at` | `id` | The row stays. `vehicle_count`, `total_spent_halalas` and the last-visit fields are counts of the workshop's own trade, not personal data, and are left so the retained invoices still reconcile against the row they point at. |
| `users` | `name`, `name_ar`, `email`, `password_hash` | `customer_id` | The portal login that *is* this customer. Emptied rather than deleted: `audit_log` rows reference the user id, and deleting it would orphan the record of what that account did. A null `password_hash` can never authenticate (`verifyPassword` returns false for one), so the account cannot be signed in to. `status` is deliberately untouched — this codebase's user-status vocabulary is `pending` and `active`, there is no word in it for "erased", and inventing one would put a value on the column that no screen renders. |
| `vehicles` | `owner_name` | `customer_id` | `plate` and `vin` retained — see §3. |
| `job_cards` | `customer_name` | `customer_id` | The job itself (what was done to which car) is the workshop's own record and stays. |
| `appointments` | `customer_name` | `customer_id` | |
| `appointment_series` | `customer_name` | `customer_id` | |
| `estimates` | `customer_name`, `notes` | `customer_id` | An estimate is **not** a tax document: no ZATCA hash, not part of the statutory record. So unlike an invoice both its name copy and its free text go. |
| `declined_jobs` | `customer_name`, `reason_notes`, `follow_up_notes` | `customer_id` | The follow-up notes are about the person — why they said no and what was said to them afterwards — not about the work. |
| `customer_feedback` | `customer_name` | `customer_id` | The rating and comment body are **not** cleared; see question Q3. |
| `call_logs` | `customer_name`, `phone`, `notes` | `customer_id` | The dialled number is the personal datum itself, not a copy of one. |
| `tow_requests` | `contact_name`, `contact_phone`, `notes` | `customer_id` | The pickup and drop coordinates are **not** cleared; see question Q4. |
| `loaner_agreements` | `customer_name`, `notes` | `customer_id` | |
| `stored_items` | `notes` | `customer_id` | |
| `gate_passes` | `customer_name` | `job_cards.customer_id` (the table carries the name but no customer id) | |
| `portal_messages` | `body` | `customer_id` | Correspondence. The thread is kept — that the workshop and this customer exchanged messages is part of the service record — and emptied of what was said. |

---

## 3. Retained — and why, for each one

Returned with every erasure report (`RETAINED_TABLES`), so the exceptions
travel with the record of the erasure rather than living only in this file. An
erasure whose exceptions are undocumented is not one anybody can rely on.

| Table / column | Why it is kept |
|---|---|
| `invoices` | Statutory record, **and** `customer_name` is an input to the pre-Phase-2 document hash that `verifyChain` re-derives from the row. Rewriting it breaks the chain from that invoice onwards. A Phase-2 buyer name is inside CSID-signed XML that cannot be re-signed. |
| `credit_notes` | Chained and signed exactly as invoices are, and part of the same statutory record of the tax position. |
| `debit_notes` | Chained and signed exactly as invoices are. |
| `receipts` | Evidence of a payment against a retained invoice. Anonymising the payer while keeping the invoice would leave the accounting records unreconcilable. |
| `journal_entries` / `journal_lines` | The accounting record. It carries no personal field of its own — it references the invoice — so there is nothing here to anonymise. |
| `audit_log` | Append-only at the database (`drizzle/0011`). It is the record of what was done to this data, **the erasure included**, so an erasure that could rewrite it could hide itself. |
| `marketing_consent_records`, `consent_records` | Append-only (`drizzle/0091`, `drizzle/0103`). The consent history is the evidence that the workshop had a lawful basis for the contact it made, and it names a customer id rather than a person — whose name this erasure has already removed. |
| `loyalty_entries` | Append-only (`drizzle/0044`). A points ledger carries a customer id and an amount, not a personal field. |
| `approval_evidence` | The signature and signatory name behind an approved estimate — the evidence that the work was authorised. **Question Q2.** |
| `vehicles.plate`, `vehicles.vin` | They identify an asset the workshop has a service record for, and the retained invoices reference that work. **Question Q5.** |
| `otp_challenges` | Holds the phone number or address a one-time code was sent to, and **cannot be rewritten from an application route**: `server/scripts/migrate.ts` revokes `UPDATE` from the application role and grants it back for only the two columns the OTP flow needs (`attempts`, `verified_at`). That is correct least privilege — a role that could redirect `destination` could redirect an authentication code — and the rows are short-lived, bounded by `expires_at`. **Question Q6.** |
| `message_deliveries` | Already stores only a hash and a masked form of the recipient rather than the address itself, by design. There is no plain personal field here to anonymise. |

---

## 4. Idempotence, and what a second request does

`customers.anonymised_at` is the marker. A second completed erasure for the
same customer returns a report with **every count at zero** and changes
nothing — the truthful answer to "what did this run change", rather than a
refusal the caller would have to special-case. A retry is therefore safe, and a
duplicated request cannot look like a second erasure in the record.

`data_subject_requests_one_open_idx` (a partial unique index) allows only one
*open* request of a kind per subject, so a double submit is one ask and two open
erasures cannot race each other through the anonymiser. A closed request does
not block a later, genuine second ask.

---

## 5. Employees and other subjects are NOT covered

Only the **customer** anonymiser exists. `PATCH /pdpl/requests/:id` refuses to
mark an erasure complete for an `employee` or `organization` subject with a 422
saying it must be handled by hand and the request closed with the outcome
stated. Silently marking it complete would be this product claiming to have done
work nobody has written.

An employee erasure is a materially harder problem and is not merely "the same
code with a different id": payroll, GOSI/Qiwa submissions, attendance records
and the audit trail of what that person did in the system all have their own
retention arguments, and `users` rows are referenced by `created_by` /
`updated_by` across most of the schema. **Question Q7.**

---

## 6. Open questions for counsel

These are the questions, not guesses at their answers. Nothing below is
implemented one way or the other on the strength of a hunch.

- **Q1 — Retention period and legal basis for the invoice carve-out.** Which
  provision permits (or requires) retaining an issued invoice bearing the
  subject's name after an erasure request, and for how long? The code retains
  indefinitely today because no period is configured anywhere.
- **Q2 — `approval_evidence`.** A customer's signature and typed name against an
  approved estimate. Is that evidence of a transaction that survives erasure, or
  personal data that must go? If it must go, the estimate loses its proof of
  authorisation, which has its own consequences.
- **Q3 — `customer_feedback` body and rating.** The name copy is erased. The
  review text is left, on the view that a published review is the workshop's
  record of its own service quality once detached from the person. Is that right,
  or is an unattributed review still the subject's personal data?
- **Q4 — `tow_requests` pickup and drop coordinates.** Location data about a
  person, kept on the view that it describes where a vehicle was recovered from
  and to. Does it have to go, and if so does the tow record remain useful?
- **Q5 — Is a plate or a VIN personal data in this context?** Both identify a
  vehicle, and a vehicle usually identifies its owner. They are retained because
  the retained invoices and service records are *about* that vehicle. If they
  must be erased, the retained statutory records lose the thing they describe,
  and the carve-out in Q1 may not survive.
- **Q6 — `otp_challenges.destination`.** Clearing it needs a privileged role, by
  deliberate design. Should there be an operational procedure (a scheduled sweep
  of expired challenges, run by a role that holds the grant) rather than an
  erasure-route write? The rows expire on their own, so the question is whether
  "expires soon" is good enough.
- **Q7 — Employee erasure.** Which employment records survive an employee's
  erasure request, under which labour-law retention obligation, and what happens
  to `created_by` / `updated_by` references across the schema and to the audit
  trail of that person's actions?
- **Q8 — The response period itself.** The product holds **no** default (see
  `pdpl_request_settings.response_days`, nullable with no default). What is the
  statutory period, from which event does it run, and is it the same for access,
  correction and erasure?
- **Q9 — Identity verification.** `verifying` means a human satisfied themselves
  by other means. Verification against an authority is a boundary this product
  stops at (`docs/gov-access/REGISTER.md`, G-01). What standard of verification
  is required before an erasure is carried out?
- **Q10 — Notifying third parties.** If data was shared with an insurer, a fleet
  customer or a parts-network member, does an erasure oblige the workshop to
  pass the request on? Nothing in the product does so today.

---

## 7. Where the code and this document are held together

`server/tests/pdpl.test.ts` asserts that the stored erasure report lists exactly
the tables in `ANONYMISED_TABLES` and exactly the exceptions in
`RETAINED_TABLES`. So a table added to the anonymiser without being added to the
report fails the suite. It does **not** parse this Markdown: keeping §2 and §3
in step with those two exported lists is a human obligation, and the lists in
`server/src/pdpl/anonymise.ts` are the authority if the two ever disagree.
