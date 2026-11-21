# Decision pack — per-user notification read state (D-NotificationCenter / F-181)

Status: **needs owner decision** — no code, no migration written. This pack is
the reviewable proposal the task rules require for a blocked item.

## The gap

`notifications` is a per-tenant feed: `GET/POST/PATCH/DELETE /notifications`
serves real rows, but `read` is a **column on the row itself**
(`server/src/db/schema.ts`, `drizzle/0089`), so one user marking a
notification read marks it read **for the whole organization**. The
Notification Center and the Notifications list screens render that column,
which means:

- a technician opening "job 44 assigned" hides it from everyone else;
- an unread badge can never mean "unread *for you*";
- counts are page-1 counts on top of that (`admin/NotificationCenter.tsx`,
  `notifications/NotificationsList.tsx` — checklist rows D-NotificationCenter
  and F-181, both `incomplete`).

## Options

1. **Per-user read ledger (recommended).** A new `notification_reads` table
   `(org_id, notification_id, user_id, read_at)` with a composite PK, RLS in
   the 0085/0086 style, and the presenter deriving `read` for the caller as
   `exists(reads where user_id = principal.userId)`. The existing column is
   kept as the org-wide "acknowledged by anyone" state (or dropped in a
   follow-up once the screen reads the ledger). Cost: one migration, the
   collection presenter becomes caller-dependent (the generic router serves
   rows per principal already, so this is a `present`-time join), and the
   unread count becomes a second query (`count(*) where not exists read by me`).
   This is the only option that makes a personal badge honest.
2. **Per-user notifications rows.** Fan out one row per recipient at
   creation. Trivially correct reads, but multiplies storage for feeds that
   are mostly org-wide (job events), and changes every writer that creates a
   notification today.
3. **Keep org-wide read, relabel honestly.** No migration; the screen copy
   says "acknowledged by anyone in the workshop". Cheapest, but the MVP
   behaviour ("review notifications") stays incomplete and personal badges
   must not be drawn.

## What the owner decides

- Which option (the recommendation is 1).
- Whether "acknowledged by anyone" retains any meaning after 1 (e.g. alerts a
  duty manager must answer) or is retired.
- Whether unread counts must cover the whole feed (server aggregate —
  recommended, same pattern as F-154/F-165/F-169) or page-local only.

## What is NOT decided here

No migration number was consumed, no schema changed, and no screen copy was
altered while the decision is open. The screens' current behaviour remains
org-wide read, and their checklist rows stay `incomplete (needs migration +
owner decision)`.
