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
| Asynchronous half of the port (`AsyncIdentityVerifier`) | `server/src/gov/ports/identity-verifier.ts` |
| Callback ordering and replay protection | `server/src/gov/identity-callbacks.ts` |
| Erasure-request engine | `server/src/retention/erasure-request-service.ts` |
| Routes, including the refused official check | `server/src/routes/erasure-requests.ts` |
| Tables | `server/drizzle/0105_erasure_requests.sql` |
| Screen | `app/src/screens/admin/DataSubjectRequests.tsx` |
| Tests | `server/tests/erasure-requests.test.ts`, `tests/identity-verifier-port.test.ts`, `tests/identity-callbacks.test.ts` |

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

**The second boundary is the callback.** `manual` answers at the counter, so
asking and answering are one moment. No authority works that way: a
Nafath-style check pushes a prompt to the person's phone and answers when they
approve it. `AsyncIdentityVerifier` is that shape — `startVerification`,
`getResult`, and the pair `verifySignature` / `readDelivery` — kept as a
*separate optional* interface, because `manual` has no callback and should not
stub one out. `asyncIdentityVerifierFor` refuses when no adapter implements it,
which today is always, and refuses to fall back to `manual`: `manual` has no
signature to check, so anything reaching it would be accepted on no evidence.

`gov/identity-callbacks.ts` holds the part that is ours rather than the
provider's, written and tested now so the eventual endpoint is twenty lines:
resolve the adapter, verify the signature **over the raw bytes**, only then
parse, then claim the delivery id in `webhook_events` — the same table and the
same `onConflictDoNothing` claim `routes/payments.ts` uses, where the insert is
the claim so two concurrent deliveries cannot both win. A replay is
acknowledged and not re-applied: re-applying an `established` result would
re-date a verification that already happened, and the note on it is the audit
trail for an irreversible erasure.

There is deliberately **no route**. A public endpoint accepting callbacks that
nobody can sign is attack surface for no benefit, and its path and headers are
the provider's to dictate — see question 8.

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

**What changed with 0169 (the customer app's "Delete account", D-CustomerApp.Profile):**
the subject can now *file* their own request — `POST /customer-app/erasure-requests`
in `server/src/routes/pdpl.ts` — without anyone reading anything. 0169 rewrote
`erasure_requests.r_self` from one FOR ALL policy into per-operation policies and
widened exactly one: INSERT, `WITH CHECK (… OR customer_id = app_customer())`,
with the subject stamped from the principal and never from the body. SELECT,
UPDATE and DELETE keep 0014's refusal, so the paragraph above still holds and the
app's honest answer after filing is "request submitted" and no more. The request
lands `identity_pending` — the state a staff-logged request with a known customer
starts in — so the identity question is not prejudged: nothing is erased until
the manual (or, one day, official) check is recorded, and 0105's CHECK still
refuses a `completed` request that has no verified identity behind it.

Open, for the same counsel/product conversation this section records:

- **Does filing from an authenticated session contribute anything to identity
  establishment?** Our default says no: the app proves the person holds the
  login, not that they are the person in the record, so the verifier step runs
  in full exactly as it does for a request a staff member logs. If counsel ever
  rules that an authenticated filing counts toward establishment, that changes
  the queue's first step, not the database's fence.
- **May the subject follow their request to an answer?** Still the access
  question §7 opens with. Filing was built because the subject can ask today
  (App Store 5.1.1(v) and Google Play's account-deletion policy both expect a
  self-serve path); reading mid-flight stays unbuilt until someone answers who
  may see the verification note and the per-class outcomes.
- **Duplicate filings are accepted, not deduplicated.** The subject cannot read
  their requests, so the route cannot check "one open request already exists"
  without widening SELECT — the wrong trade. Two filings from one person land
  as two queue rows for staff to resolve; if that proves noisy, the honest fix
  is a partial unique index on open requests per subject, which would also bind
  staff-filed requests (they have no dedup today either).

### 8. The callback mechanics — every one of these is the provider's to state

The asynchronous path above is built to our side of the line. None of what
follows can be written until an authority or an approved intermediary says so,
and none of it is guessed anywhere in the code:

- **Which header carries the signature, and what exactly is signed** — the raw
  body, the body plus a timestamp, or some canonical subset. The port takes raw
  bytes and raw headers precisely so this can be answered later without
  reshaping anything.
- **The signing algorithm and key, and how the key rotates** — including
  whether there is an overlap window where both the old and new key verify.
  Without one, rotation is an outage.
- **Whether each delivery carries an id that is stable across retries.** Our
  replay protection needs one; `webhook_events.event_id` is `varchar(160)` and
  a longer id is refused rather than truncated, because a shortened id would
  de-duplicate against the wrong deliveries.
- **The retry schedule, and what response the provider treats as success.** We
  answer a replay 200, on the reasoning that a provider told "error" retries
  for ever — worth confirming that is how theirs behaves.
- **The acceptable timestamp window** before a delivery should be treated as
  stale. `IdentityCallbackSignatureInvalid` already has a `stale` reason with
  nowhere to be raised from until this number exists.
- **The callback URL we register, and whether it may differ per environment.**
  We will state the exact path once we know whether more than one is allowed.
- **Whether the check is asynchronous at all.** The port assumes it is, because
  that is the general case; a synchronous provider fits inside it, but the
  reverse would not.
- **Whether a declined check is distinguishable from an unanswered one.** Our
  `closed` status carries a reason and is explicitly not a verification; if the
  provider reports an actual "this is not that person", that is a different
  thing and we need to know which we are being told.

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
