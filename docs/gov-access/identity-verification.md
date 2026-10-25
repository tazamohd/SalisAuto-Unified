# Identity verification — open questions

Register row: **G-01** (identity verification — Nafath / Yakeen / Absher-style).
Port built by **OC-03** (consent and data-subject erasure); the row was `PLANNED` and is now real.

This file records what the identity check and the erasure-request feature do
**not** know. Everything here is a question for a human — counsel, or an
authority — and none of it is answered in code. Nothing in this document is
legal advice, and nothing in the product is either.

## What was built, and where it stops

| Thing | Where |
|---|---|
| `IdentityVerifier` port | `server/src/gov/ports/identity-verifier.ts` |
| `manual` adapter (the only one) | `server/src/gov/adapters/manual-identity-verifier.ts` |
| Registry (`gov_api` deliberately absent) | `server/src/gov/adapters/registry.ts` |
| Erasure-request engine | `server/src/retention/erasure-request-service.ts` |
| Routes, including the refused official check | `server/src/routes/erasure-requests.ts` |
| Tables | `server/drizzle/0105_erasure_requests.sql` |
| Screen | `app/src/screens/admin/DataSubjectRequests.tsx` |
| Tests | `server/tests/erasure-requests.test.ts` |

**The boundary is `POST /erasure-requests/:id/verify-identity-official`.** It
exists, it is routed, and it answers 503 `external_dependency_unavailable`
with a localized message, because no government access is configured. It makes
the real call — `identityVerifierFor('gov_api').verify(subject, null, context)`
— so the day an adapter is registered, the route runs it without being edited;
today the lookup throws `GovAccessNotConfigured`. Nothing calls, or guesses at,
a government endpoint, a field name, or a signing scheme.

The working path is `manual`: a staff member asks for an iqama, a national id
or a licence, compares it with the customer record, and writes down what they
saw. That is a first-class adapter with its own source value, not a fallback,
so a request verified that way is distinguishable for ever from one verified
against an authority.

## The questions, most consequential first

### 1. What counts as having verified an identity?

This is the question the whole feature turns on, and the product does not
answer it. Today `manual` accepts any non-empty note from an authenticated
staff member with `admin:e`. That is deliberately permissive about *what* was
checked and deliberately strict about *recording* it — the adapter's own
comment explains why it does not compare names and refuse on a mismatch (a
married name, a transliteration, a company account held in one person's name
would all fail a string comparison, and staff would route around the control).

**Questions for counsel:**

- Is a staff member's recorded inspection of a physical document sufficient
  under PDPL to authorize erasure, or must the identity be established against
  an authoritative source?
- If a document is sufficient, which documents? Must the kind be recorded as a
  field rather than left inside the free-text note?
- Is there a waiting period, or a second-person approval, before an erasure may
  be carried out? The product has neither; adding either is a small change to
  the route and a column, and nobody here knows whether they are required.

### 2. What must the response to the data subject actually say?

This is the gap flagged when retention was built, and OC-03 narrows it without
closing it. The product now assembles a per-class answer — erased, nothing
held, already erased, kept because the law requires it, cannot be linked to one
person, or failed — and for the exempt classes it reports the obligation
straight out of the `DATA_CLASSES` taxonomy.

That is the product reporting **its own register**. It is not a claim that this
is a complete or sufficient answer in law.

**Questions for counsel:**

- Is "this record is retained because the law requires tax records to be kept"
  an adequate response to an erasure request, or must it cite the instrument
  and the period?
- Must the response be sent to the requester in a particular form, within a
  particular time? The product records the response and does not send it;
  there is no outbound message on completion, deliberately, because nobody has
  said what it should contain.
- `not_linkable` is the most uncomfortable answer the system can give: "this
  kind of record carries no link to a person, so your rows cannot be told apart
  from anyone else's." It is true of `leads` (see below). Is it acceptable?

### 3. The classes that cannot be reached by subject

`DataClassEraser.subjectColumn` is the schema fact that decides whether a class
can be acted on for one person:

| Class | Link | Reachable by a request? |
|---|---|---|
| `customer_contact` | `customers.id` | yes |
| `vehicle_owner` | `vehicles.customer_id` | yes |
| `call_log_contact` | `call_logs.customer_id` | yes |
| `lead_contact` | **none** | **no** |

`leads` has no `customer_id` and no path to one — a lead that was never
converted is not linked to a customer record at all. The eraser refuses rather
than matching on a name, because matching on a name would erase a stranger's
row. A request therefore reports `not_linkable` for that class, and the lead
ages out on the retention clock instead.

**Questions:**

- Should `leads` gain a nullable `customer_id`, set when a lead is converted
  and when a lead is matched to an existing customer? That would make the class
  reachable. It is a change to another task's table and was not made here.
- A call logged against no customer (`call_logs.customer_id` null) is also
  unreachable, for the same reason: the phone number may belong to someone else
  by now. Same question.

### 4. What a request does to an exempt class — still open

The nightly retention job may pass over `tax_invoice` in silence, because a
schedule is owed no explanation. A person is. So a request records
`retained_by_law` with the obligation, and it is impossible for a request to
complete without that line in its response.

What the product does **not** do is decide whether that is the end of the
matter. A data subject may be entitled to more than a statement that the record
is kept — an objection route, a restriction of processing short of erasure, a
review. None of that exists here. **Question for counsel.**

### 5. The rest of the data-subject rights

OC-03 as first built covered **erasure**. Its consent half (#156) has since
added **access** and **correction** requests: they can be submitted from the
portal and are tracked in a staff queue (`data_subject_requests`; questions in
`pdpl-consent-requests.md`). The product records them but does not compile the
answer. The notes below describe the rights as they stood before #156:

- **Access / subject access request** — "send me what you hold about me". The
  `DATA_CLASSES` taxonomy is the right foundation for it (it already enumerates
  what is held and where), and the `ErasureSelector.subjectIds` path already
  resolves a person's rows per class, so an access request would reuse both.
- **Correction** — "this is wrong, fix it".
- **Portability** — a machine-readable export. `docs/customer/data-portability-guide.md`
  describes rights including erasure (Art. 8) and should be reconciled with
  what now exists.
- **Restriction / objection to processing** — nothing in the schema expresses
  "hold this but do not use it".

These are separate tasks. The point of recording them here is that the register
row and this file should not be read as "identity verification is done, so the
privacy work is done."

### 6. Consent — what OC-03 did and did not do

OC-03 is "consent and erasure". The erasure half is built. The consent half
**reuses what already exists** rather than adding a second store: the request
screen reads MM-08's append-only `marketing_consent_records` (the latest
decision per channel is the standing one, because the log is append-only) and
the customer's notification preferences, and shows them beside the request.

Deliberately not built, and worth a decision:

- **No consent is written here.** A person asking for erasure has usually also
  withdrawn consent, and it is tempting to withdraw it for them on completion.
  The product does not, because a withdrawal is the customer's own recorded
  decision (`source: 'portal_toggle'`) and manufacturing one on their behalf
  would put a decision in the log that they did not make. Whether erasure
  *should* imply withdrawal is a question for counsel; if it should, the honest
  implementation is a new `source` value naming who did it and why.
- **Org-level AI consent (OC-14)** and the PDPL consent columns on the
  organization settings row are a different subject — the tenant consenting to
  a sub-processor, not a customer consenting to marketing — and are untouched.

### 7. Who may read a request

The RLS policies on `erasure_requests` deny `self` and `external` outright, so
no portal or supplier login reads one. A data subject has a right to *ask*, and
the portal would be where they ask — but a request record holds the staff's
identity-verification note and the per-class refusals, which are the workshop's
own handling of the matter rather than the requester's to read mid-flight.

So today a request arrives through a channel a human records (`channel`, which
is why `portal` is a channel value rather than a route). A customer-facing "what
happened to my request" view is a separate surface with its own access question.
**Opening these policies is not the way to build it.**

## What a reviewer should check first

1. That nothing can be erased without a verified identity. There are two
   fences — the route and the `erasure_requests_completion_check` CHECK — and
   `tests/erasure-requests.test.ts` tests both, including by writing straight
   to the table past the route.
2. That re-matching a request to a different customer clears the verification.
   This is the subtle one: a verification says "this requester is the person in
   *that* record", and leaving it in place after a re-match would let a request
   verified against one customer erase another.
3. That a request anonymises and never archives, whatever the class's retention
   policy says. Keeping a full snapshot of the row somebody asked you to erase
   is the kind of thing that reads as compliance and is not —
   `SUBJECT_ERASURE_ACTION` in `erasure-request-service.ts`, with a test.
