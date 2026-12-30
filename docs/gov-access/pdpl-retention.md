# PDPL data retention — open questions

Register row: **G-07** (PDPL / SDAIA obligations). Built by **V5-04** (checklist P0-16).

This file records what the retention feature does **not** know. Everything here
is a question for a human — counsel, or an authority — and none of it is
answered in code. Nothing in this document is legal advice, and nothing in the
product is either: the one position SALIS AUTO takes on retention periods is
that it does not have one, which is why `RETENTION_COUNSEL_NOTICE`
(`packages/contract/src/entities/retention.ts`) is rendered beside every period
on the admin screen and returned by the API.

## What was built, and where it stops

| Thing | Where |
|---|---|
| The data-class taxonomy | `packages/contract/src/entities/retention.ts` (`DATA_CLASSES`) |
| The erasure port | `server/src/retention/ports/eraser.ts` (`DataClassEraser`) |
| The erasers (4 classes) | `server/src/retention/erasers/index.ts` |
| The registry | `server/src/retention/registry.ts` |
| The run engine | `server/src/retention/service.ts` |
| The scheduled job | `server/src/jobs/retention.ts` |
| The routes | `server/src/routes/retention.ts` |
| The tables | `server/drizzle/0104_retention.sql` |
| The admin screen | `app/src/screens/admin/DataRetention.tsx` |
| The tests | `server/tests/retention.test.ts` |

**No government or regulated-authority endpoint is called, and none is needed.**
Retention is this system acting on its own database: it reads the tenant's own
rows and overwrites columns in them. There is no authority to ask whether a
record may be erased — that is a question about Saudi law, answered by counsel
and recorded by an administrator as a confirmation on the policy, not an API
call. So this work added **no** adapter under `server/src/gov/adapters/` and no
row to the register's table; it extends the existing **G-07** row, which is
already marked "Counsel to confirm" and whose blocker is a legal deadline
rather than an integration.

## The questions, in the order they matter

### 1. The periods themselves — the whole point of the "confirm with counsel" marking

No period ships, and the database will not let one be defaulted
(`retention_months` is nullable with no default; `enabled` defaults to false;
`counsel_confirmed_at` starts null; the engine needs all three). What counsel
has to settle, per class:

- **Customer contact details** — how long after a customer's last visit may a
  workshop keep their name, phone and email? PDPL's data-minimisation duty says
  "no longer than necessary"; what "necessary" is for a garage that honours
  warranties years later is the question.
- **Vehicle owner details and VIN** — same question, and it interacts with the
  warranty and recall obligations a workshop may be under.
- **Marketing leads** — a lead who never became a customer, and never consented
  to anything. The shortest period of the four, presumably.
- **Call logs** — a recorded phone number and a note. Whether the call-centre
  record is "communications metadata" with its own rule is unknown here.

### 2. Is a vehicle plate personal data?

The `vehicle_owner` eraser clears the owner name and the VIN and **keeps the
plate**, deliberately, and this is the judgement in the feature most worth
challenging. The reasoning in the eraser's own header: a plate identifies a car
rather than a person, it is visible on the street, and it is the key the
workshop's job history, warranties and parts fitments are filed under — so
clearing it would orphan every job card that names it.

The counter-argument is real: a plate linked to a named owner in the same
database is arguably personal data about that owner, and PDPL does not obviously
carve out "identifiers that are publicly visible". **Question for counsel:** if
the owner name is erased but the plate and the job history remain, is the
remaining record still personal data about the former owner? If it is, the
`vehicle_owner` class needs a second action that re-keys the job history, which
is a much larger change than this task.

### 3. What the exempt list should actually contain

Four classes are exempt in code — `marketing_consent`, `audit_trail`,
`tax_invoice`, `accounting_ledger` — and the exemption is a property of the
class, not a tenant setting, so there is no checkbox that can switch it off.
The list is pinned in three places (the contract's `DATA_CLASSES`, the CHECK in
`0104_retention.sql`, and the route) and `tests/retention.test.ts` asserts the
first two are identical rather than merely similar.

**Questions:**

- Is the list right? It was derived from what the schema plainly shows — an
  invoice that has been cleared by ZATCA, an entry the ledger's own balance
  trigger will not let you alter, the evidence of a consent, the audit trail —
  not from a reading of the statutes. Something may be missing.
- **How long must the exempt records themselves be kept, and what happens at
  the end of that?** This is the gap in the feature, and it is deliberate: a
  statutory record is exempt from *this tenant's* retention policy, which is
  not the same as "kept forever". Nobody here knows the retention period for
  Saudi tax or accounting records, so the product keeps them indefinitely and
  says so, rather than implementing a period it guessed.

### 4. The archive

`action: 'archive'` snapshots the whole source row into
`retention_erasures.snapshot` (append-only) and then anonymises the source. That
makes `archive` honestly different from `anonymise`, and it is implementable
today without inventing anything — but it leaves the archive **in the same
database as the data it was taken from**.

**Questions:**

- Should the archive live off-box (object storage, or a separate database with
  its own access control)? An archive in the same cluster is a weaker boundary
  than the word "archive" suggests to a non-technical reader.
- **How long is the archive itself kept?** There is no policy for the archive,
  so today it is kept indefinitely. A retention feature whose archive grows
  forever has moved the problem rather than solved it.
- Who may read it? No route exposes it today — deliberately, because "who may
  read the pre-erasure copy of data a customer asked to have erased" is an
  access question nobody has answered.

### 5. Erasure on request (OC-03), and why the port exists

This task built the taxonomy and the `DataClassEraser` port in a shape that
serves **both** triggers, because they are the same erasure over the same
classes:

- **Retention** (this task) asks "which rows are older than the policy" —
  `ErasureSelector.olderThan`.
- **A data-subject erasure request** (OC-03) asks "which rows belong to this
  person" — `ErasureSelector.subjectIds`, which is declared and documented and
  which **no caller passes yet**.

**Built, 2026-10-19.** OC-03 now implements the request side against this port
— see `docs/gov-access/identity-verification.md`. `subjectIds` is honoured by
three of the four erasers (`leads` holds no link to a person and reports
`not_linkable` rather than matching on a name), and the two features share
`retention_erasures`, so they are idempotent with respect to each other: a row
the nightly job already anonymised comes back to a request as `already_erased`
rather than being erased twice. The identity check it needed is the
`IdentityVerifier` port, and the question in the last paragraph below — what a
subject request does to an exempt class — is narrowed but still open there
(§2 and §4 of that file).

What OC-03 needed and this task did not build:

- The request record itself (who asked, when, how they were identified, what
  was decided, when it was done).
- The identity check before acting — see register row **G-01**; the register
  already names "OC-03 data-subject identity check" as a reuser of
  `IdentityVerifier`.
- The decision about what a subject request does to an **exempt** class. This is
  the hardest question in the privacy work and it is not answered here: a
  customer may ask for erasure of data sitting inside a tax invoice the law
  requires the workshop to keep. The retention side can refuse cleanly because
  "the law requires this" is a complete answer to a *schedule*; it is not
  obviously a complete answer to a *person*, who may be entitled to a reasoned
  response naming the obligation. **Question for counsel.**

### 6. The scheduler, for a multi-replica deployment

**Closed on the duplicate-run question (2026-11-14).** The job is an in-process
`setInterval`, like the approval-reminder worker, but the tick now takes a
**lease** before it does anything: `server/src/jobs/lease.ts` takes a
PostgreSQL advisory lock inside a transaction that stays open for the length of
the work, so a second API replica asks for the same lock and is refused, and a
tick that outlives its interval is not joined by the next one. PostgreSQL
releases the lock when the transaction ends — including when the process is
killed, because the connection dies with it — so there is no lease row to
expire and no stale holder to reap. The same lease covers the approval-reminder
worker (`server/src/jobs/approval-link-reminders.ts`) and the expiry sweep
(`server/src/jobs/document-expiry.ts`).

The unique index on `retention_erasures` remains the second line of defence:
`tests/retention.test.ts` proves by running the engine twice that a second
pass claims nothing and anonymises nothing. The lease means the second pass
does not happen in the first place, and the admin screen shows one
`retention_runs` row per night rather than one per replica.

**Still open — operational, not correctness.** Moving the worker out of the API
process into a separate job-runner is still an operational item; the engine
would not change. The lease makes a multi-replica deployment correct today; it
does not make the API the right place to run a nightly job.

### 7. The classes added to close the coverage gap, and the two limits they hit

V5-04 shipped four anonymising classes — `customers`, `vehicles`, `leads`,
`call_logs`. That left the customer's name readable in ten more tables, because
this product denormalises it onto operational records so a screen can render
without a join: `job_cards`, `appointments`, `appointment_series`, `estimates`,
`declined_jobs`, `customer_feedback`, `loaner_agreements`, `gate_passes`, plus
their correspondence in `portal_messages`, their recovery telephone number and
pickup address in `tow_requests`, their driving licence number in
`insurance_incident_parties`, the incident narrative in `insurance_incidents`,
and their portal account in `users`. A completed erasure reported success with
all of it intact.

Fourteen classes now cover them, and `tests/retention-coverage.test.ts` sweeps
every text column of every table in `public` for the subject's name, telephone
number and licence number after a subject erasure, so a table that gains a copy
later fails a test rather than waiting for an audit.

The notes staff write on a customer's profile (0220) have a class of their own too,
`customer_note`.

A customer's name on a car's roles (`vehicle_parties.party_name`) is cleared by `customer_contact`.
A transfer of ownership (0224) leaves the previous owner there after the car has moved on.

Both signatures on a job card have classes of their own: `arrival_signature` (0199)
and `delivery_signature` (0200). The second is an image file, so its erasure also
deletes the file — see `docs/gov-access/object-storage.md`. The signature a customer
draws to approve an estimate (`approval_evidence`) is append-only evidence of that
approval and no class reaches it. *Question: may that record be kept against an
erasure request, and for how long?*

Four judgements in there are open rather than settled:

**a. Live sessions are revoked; push tokens cannot be.** A password is one way
into the portal of several. A code texted to `users.phone` signs in without it,
and so do a PIN on a trusted device and a passkey, whose rows are their owner's
alone under row-level security and out of the engine's reach. So `portal_login`
clears the phone too and gives the account an end date of now, which is checked
wherever a session is opened or renewed and on every request. Accounts erased
before this rule were brought under it by `drizzle/0228`. The class also ends a
login for age alone, when a tenant sets a period for it; that customer is still
on file, and staff give them a new login by granting portal access again.
Clearing a password
does not sign anyone out — `auth/service.ts`'s refresh path checks the account's
status and the session row, never the hash — so `portal_login` stamps
`user_sessions.revoked_at` and clears the `user_agent` and `ip` with it.
`device_tokens` is a different matter: its `r_user` policy is RESTRICTIVE and
unconditional (`user_id = app_user()` or the caller presents that token), so
under row-level security no principal can see another user's push tokens, and
the retention engine runs on the application role precisely so RLS applies to
it. **An erased customer's device may therefore still receive a push until the
token is pruned.** Widening `r_user` would expose every tenant's push tokens to
any org-scoped caller, which is a security decision in its own right and was not
taken as a side effect of closing a coverage gap. *Question: should the platform
plane be allowed to prune push tokens, or should erasure instead schedule a
device-side invalidation?*

**b. A pickup address is cleared; a pickup coordinate is kept.**
`tow_requests.pickup_location` is free text and in practice it is where the
person was or lives, so it is overwritten. The latitude/longitude pair beside it
is kept, on the same reasoning §2 applies to a plate — it describes where a
vehicle was recovered from. *Question: is that distinction defensible, or should
the coordinates go too?*

**c. A review survives its author.** `feedback_contact` clears the name against
a review and keeps the rating and the comment, on the view that an unattributed
review is the workshop's record of its own service quality. *Question: is an
unattributed review still the subject's personal data?*

**d. What staff wrote about a job is kept, and may name the customer.**
`job_card_contact` clears the customer's name on the card and keeps the work.
The free text beside it is kept with the work: the complaint on the card, the
note on a work line (`job_line_progress.note`) and the notes on the card
(`job_card_notes`, 0201). Any of them can hold a name or a telephone number
somebody typed, and the coverage test cannot see that, because it seeds the
subject's details only where the product itself copies them. **Decided by the
product owner, 2026-12-24:** erasure keeps the text of the notes on the card, as
the workshop's record of the job. The complaint and the work-line note behave the
same way today. A booking's note (`appointments.notes`, 0204) is the other kind,
like an estimate's: what the customer asked for before any work, so
`appointment_contact` clears it with the name. So is a note written on the
customer's own profile (`customer_notes`, 0220): it is about the person and not
about a job, so `customer_note` clears its text and keeps who wrote it and when.
*Question for counsel: is keeping that text defensible when it
names the customer?*

Also recorded for completeness: `otp_challenges.destination` holds the address a
one-time code was sent to and is unreachable for the same shape of reason as the
push tokens — `scripts/migrate.ts` grants the application role `UPDATE` on
`attempts` and `verified_at` only, deliberately, since a role that could
redirect `destination` could redirect an authentication code. Those rows are
short-lived (`expires_at`), so the question is whether "expires soon" is a good
enough answer or whether a privileged sweep is wanted.

## What a reviewer should check first

1. That no period is defaulted anywhere. `grep -n "retentionMonths" ` across the
   contract, the migration and the screen; every default should be null, empty
   or absent.
2. That the exempt list in `0104_retention.sql`'s
   `retention_policies_not_exempt_check` matches `EXEMPT_DATA_CLASSES`. The test
   `'agrees with the database CHECK about which classes are exempt'` asserts it,
   but it is worth reading once by eye.
3. That each eraser's "kept" list is defensible. They are stated in the erasers'
   own headers, and §2 above is the one the author is least sure of.
