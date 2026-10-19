# Impersonation audit rows and PDPL retention — open questions

**Raised by:** OC-07 (support impersonation and time-limited accounts), 2026-10-19
**Register ref:** sits under G-07 (PDPL / SDAIA obligations). No new register row.
**Status:** open. Nothing in the code depends on an answer; this file exists so the
question is not lost, and so nobody later reads the absence of an answer as a decision.

## What changed

`audit_log` gained three columns (`drizzle/0103_impersonation_and_account_expiry.sql`):

- `impersonator_id` — the platform operator who actually performed the act
- `impersonator_role` — the role that authorised it at the time
- `impersonation_id` — the `impersonation_sessions` row, which carries the reason

`actor_id` keeps its existing meaning: the identity the act was attributed to.
So a row written while impersonating names **two** people, where every row
before it named one.

## Why that is a question and not just a column

`audit_log` is append-only at the database level (`drizzle/0001_rls.sql`,
`0011`) and has no retention policy expressed anywhere in this repository — rows
are kept. That was defensible while every row named one person acting inside
their own employer's system. An impersonated row is different in two ways:

1. It is personal data about the **operator** as well as about the subject, and
   the operator does not work for the tenant whose log holds the row. The
   tenant's own owner, manager and accountant read `/audit-log`.
2. The reason text (`impersonation_sessions.reason`) is written by the operator
   and is mandatory. It is a free-text field that will in practice name a
   support ticket, and may name a person or a complaint.

Both are deliberate — the whole point of OC-07 is that a tenant can see who
reached into their data and why. The question is how long that disclosure is
allowed to last, and under whose lawful basis.

## Open questions for a human

1. **Retention.** Is there a maximum period for which an audit row naming a
   platform operator may be kept in a tenant's own log? If so, does erasure
   mean deleting the row, or nulling the three new columns and keeping the act?
   (Nulling would leave the log saying the subject acted alone, which is worse
   than silence. Deleting conflicts with append-only. Neither has been chosen.)
2. **Subject access.** If the operator exercises a data-subject request, does a
   tenant's audit log fall inside it? The rows are not the operator's employer's
   records.
3. **The reason field.** Should it be constrained to a ticket reference rather
   than free text, so a mandatory field cannot become a place where a
   complainant's name is recorded in someone else's tenant? Today it is free
   text with a ten-character floor and a 500-character ceiling.
4. **Notification.** Must the subject be told an impersonation happened, beyond
   the banner being visible while it is happening? OC-07 shows the banner live
   and files an audit row; it sends no notification after the fact.

## What was deliberately not done

- No retention or erasure behaviour was built for these columns. They inherit
  `audit_log`'s existing append-only treatment, which is what every other
  column there already does — the change is a column, not a new policy.
- No notification was added on start or end of an impersonation. OC-03's
  data-subject work and MM-08's notification consent are the places that would
  decide what "told" means here; inventing a channel for it in this task would
  have been a guess.
- The reason field was not constrained beyond a length floor. Narrowing it to a
  ticket format would be a decision about a support process that does not exist
  in this repository yet.
