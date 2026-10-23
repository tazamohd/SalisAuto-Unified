-- OC-07 (checklist item N40): support impersonation and time-limited accounts.
--
-- Three changes, one migration, because they are one feature: an identity that
-- may be used only for a while, and only by somebody the record names.
--
--   1. `impersonation_sessions` — the control record behind acting as a tenant
--      user from the platform console.
--   2. `users.expires_at` — an account that stops working on a date.
--   3. `audit_log.impersonator_id` / `_role` / `impersonation_id` — so an act
--      performed while impersonating names BOTH the person it was attributed
--      to and the operator who actually performed it.
--
-- ─────────────────────────────────── 1. impersonation_sessions ──────────────
--
-- The row is the authority, not the token. The access token an impersonated
-- session carries names this row (`imp`) and repeats its deadline (`imp_exp`)
-- so an ordinary request needs no read to refuse an expired one — but the row
-- is what a refresh re-reads, and the row is what ending an impersonation
-- writes to. A self-contained token cannot be taken back; this can, which is
-- what makes "one-click end" mean anything. The same reasoning `user_sessions`
-- is built on (`src/auth/sessions.ts`).
--
-- **Which tenant owns the row.** `org_id` is the SUBJECT's organization, not
-- the operator's: this is a record about one of that tenant's users, and the
-- audit rows the session produces are filed there too (DEF-010,
-- `src/audit/target.ts`). `actor_org_id` is kept beside it because the
-- operator's home tenant is a different fact and a row that lost it could not
-- say where the operator came from.
--
-- **Why the operator's address and name are snapshotted.** `actor_email` and
-- `actor_name` are read off the operator's `users` row when the impersonation
-- starts and stored here, rather than joined at read time. Not a cache: the
-- banner is rendered by the SUBJECT's own session, and `users` carries
-- `p_tenant` (`org_id = app_org()`), so a subject cannot read the row of an
-- operator who belongs to another organization — which a platform operator
-- normally does. Without the snapshot the banner would have had nothing to
-- show in exactly the deployment that matters, and the promise this feature
-- is built on — that the person being impersonated knows who is impersonating
-- them — would have been empty. It is also the honest record: the identity
-- that authorised the session is the one that held it then, not whatever that
-- account is renamed to later. The same shape `job_cards.customer_name` and
-- `drivers.vehicle_label` already use.
--
-- **Who may see it (the policies below).** The platform scope, and the subject
-- themselves — nobody else, not the subject's own owner. Two reasons pulling
-- the same way: pack Q settled that a platform operator's identity is not
-- disclosed to a tenant through rows the tenant's auditors read
-- (`src/audit/platform.ts`), and the person whose account is being driven is
-- entitled to know who is driving it — that is what the banner renders. So the
-- disclosure is to the one party it is about, and the platform audit feed is
-- where the rest is read. The subject's own policy is deliberately SELECT and
-- UPDATE only: there is no route that would insert one, and a row the subject
-- could insert would be a fabricated record of being impersonated.
--
-- No `r_branch`, `r_self` or `r_external` restrictive policy, unlike an
-- ordinary tenant table. The permissive pair here is already narrower than
-- any of them — platform, or this row's own subject — and a blanket `r_self`
-- denial would stop a portal user (scope `self`) from reading the banner on
-- their own impersonated session, which is the one disclosure this table
-- exists to make.

CREATE TABLE IF NOT EXISTS "impersonation_sessions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"actor_user_id" varchar(26) NOT NULL,
	"actor_org_id" varchar(26) NOT NULL,
	"actor_role" varchar(32) NOT NULL,
	"actor_email" varchar(254) NOT NULL,
	"actor_name" varchar(200) NOT NULL,
	"subject_user_id" varchar(26) NOT NULL,
	"subject_role" varchar(32) NOT NULL,
	"reason" text NOT NULL,
	"family_id" varchar(26) NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_reason" varchar(16)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "impersonation_sessions_org_idx" ON "impersonation_sessions" ("org_id","branch_id");
--> statement-breakpoint
-- The lookup every request on an impersonated session's refresh path makes:
-- "is this subject's impersonation still live". Partial, because a finished
-- impersonation is history and is read by id or by the feed, never by this.
CREATE INDEX IF NOT EXISTS "impersonation_sessions_live_idx"
  ON "impersonation_sessions" ("subject_user_id","expires_at")
  WHERE ended_at IS NULL;
--> statement-breakpoint
-- The platform feed's own order: who did support act as, most recent first.
CREATE INDEX IF NOT EXISTS "impersonation_sessions_actor_idx"
  ON "impersonation_sessions" ("actor_user_id","started_at");
--> statement-breakpoint
-- One live impersonation per subject, enforced here rather than by the check
-- the route makes (reviewer finding on #154).
--
-- `resolveTarget` refuses a subject who already has one, but a check and an
-- insert are two statements: two operators starting at the same moment both
-- read "none live" and both insert, and the invariant the audit trail depends
-- on — exactly one person driving an identity at any instant — is gone at the
-- one moment it matters. A partial unique index decides it in the one place
-- that cannot race itself, and the second insert gets a 23505 the route maps
-- to the same 409 the check would have produced.
--
-- Partial on `ended_at IS NULL` rather than on the window, because a UNIQUE
-- index cannot read the clock. A row whose deadline has passed but which
-- nothing has swept yet would therefore block a fresh start, so
-- `startImpersonation` closes any lapsed row for that subject inside the same
-- transaction as the insert.
CREATE UNIQUE INDEX IF NOT EXISTS "impersonation_sessions_one_live_idx"
  ON "impersonation_sessions" ("subject_user_id")
  WHERE ended_at IS NULL;
--> statement-breakpoint
-- The impersonation is tied to the refresh **family**, not to one session row.
-- A family id survives every rotation (`src/auth/sessions.ts`), so the link
-- holds for the whole impersonation instead of going stale on the first
-- refresh, and ending one is `revokeFamily` — the same mechanism a stolen
-- token already triggers. Unique, so ending one impersonation ends exactly one
-- chain of sessions and no record can claim a family another one owns.
CREATE UNIQUE INDEX IF NOT EXISTS "impersonation_sessions_family_idx"
  ON "impersonation_sessions" ("family_id");
--> statement-breakpoint
-- The ceiling, enforced where it cannot be forgotten. `impersonationStart`
-- checks it on the way in and the refresh path re-reads the window on every
-- rotation, but a row is the thing that outlives both, so the four hours
-- (`IMPERSONATION_MAX_MINUTES`) are a constraint and not only a schema.
DO $$ BEGIN
  ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_window_check"
    CHECK (expires_at > started_at AND expires_at <= started_at + interval '240 minutes');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The mandatory reason, with a floor the database agrees with rather than
-- trusts the route about. Ten characters is the shortest thing that can name
-- a ticket or a caller.
DO $$ BEGIN
  ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_reason_check"
    CHECK (length(btrim(reason)) >= 10);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The vocabulary, pinned where the contract pins it
-- (`impersonationEndReason`), and the two halves of "ended" kept together: a
-- row with one of them and not the other describes nothing.
DO $$ BEGIN
  ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_ended_check"
    CHECK (
      (ended_at IS NULL AND ended_reason IS NULL)
      OR (ended_at IS NOT NULL AND ended_reason IN ('ended','expired','revoked'))
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An operator may not act as itself: an impersonation of one's own account
-- records nothing and would let the `superadmin` column of the matrix be
-- escaped by acting as a role nobody granted it.
DO $$ BEGIN
  ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_distinct_check"
    CHECK (actor_user_id <> subject_user_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, in the wrapped call form 0078 settled and 0086 applied
-- to every policy: each app_*() is wrapped so PostgreSQL evaluates it once per
-- statement instead of once per row, which tests/rls-initplan.test.ts checks.
ALTER TABLE "impersonation_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "impersonation_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_platform ON "impersonation_sessions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY p_subject_read ON "impersonation_sessions" AS PERMISSIVE FOR SELECT
  USING (subject_user_id = (SELECT app_user()));
--> statement-breakpoint
-- The one-click end, from inside the impersonated session. UPDATE and not ALL:
-- the subject ends the impersonation of themselves and can reach nothing else.
CREATE POLICY p_subject_end ON "impersonation_sessions" AS PERMISSIVE FOR UPDATE
  USING (subject_user_id = (SELECT app_user()))
  WITH CHECK (subject_user_id = (SELECT app_user()));
--> statement-breakpoint
-- The deny-by-default pair every table RLS is enabled on must carry, asserted
-- by tests/customer-self-scope.test.ts and tests/portal-supplier.test.ts: a
-- self- or external-scoped principal is refused unless the table names the one
-- case that admits them.
--
-- Both carry that admitting clause, in the `<> scope OR own-row` form 0018 and
-- 0019 established, and the reason is the same for each: `resolveTarget`
-- refuses a platform operator and nobody else, so the subject of an
-- impersonation may be a **customer** (scope `self`) or a **supplier**
-- (scope `external`) — support acting as a portal user is the ordinary case,
-- not an edge one. A flat refusal would leave exactly those people with a
-- banner that cannot name who is driving their session and an end button that
-- closes nothing, which is the opposite of what a visible banner is for.
--
-- The clause is the subject's own row and nothing else: a portal user still
-- cannot see that anybody *else* is being impersonated, which is what the
-- restrictive half is protecting.
CREATE POLICY r_self ON "impersonation_sessions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR subject_user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR subject_user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_external ON "impersonation_sessions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR subject_user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) <> 'external' OR subject_user_id = (SELECT app_user()));
--
-- No policy for the owning tenant, deliberately, and it was tried: a tenant
-- administrator cutting an account off cannot close that account's
-- impersonation record itself. An UPDATE with RETURNING needs a SELECT policy
-- for the rows it reports, and giving the tenant one would undo the whole
-- non-disclosure arrangement above. So the correction is made by the one
-- party that may already read these rows — the operator's own feed sweeps a
-- record whose subject has been cut off and marks it `revoked`
-- (`listImpersonations`). The access itself is stopped long before that, on
-- the next request, by the per-request checks in `app.ts`.
--> statement-breakpoint
CREATE TRIGGER impersonation_sessions_bump_version BEFORE UPDATE ON "impersonation_sessions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─────────────────────────────────────── 2. users.expires_at ────────────────
--
-- The day an account stops working. NULL — every existing row — means it does
-- not, so this column changes nothing about any account that already exists.
--
-- Deliberately not folded into `status`. A status is a state somebody put the
-- account in and has to take it out of; this is a decision made once, when the
-- account is created, that takes effect without anybody remembering. The two
-- are enforced side by side at login, and an account can be both suspended and
-- expired without the record losing either fact.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;
--> statement-breakpoint
-- The sweep an operations job would run — "which accounts lapse this week" —
-- and the per-tenant staff list's own ordering. Partial: an account with no
-- expiry is the overwhelming majority and is never the answer to either.
CREATE INDEX IF NOT EXISTS "users_expires_idx" ON "users" ("org_id","expires_at")
  WHERE expires_at IS NOT NULL;
--> statement-breakpoint

-- ──────────────────────────────── 3. audit_log impersonation columns ────────
--
-- `actor_id` keeps meaning exactly what it meant: the identity the act was
-- performed AS, which is what every reader of the log and every existing query
-- already assumes. What was missing is the other half — who was actually at
-- the keyboard — so it is added beside it rather than overwriting it.
--
-- NULL on every row written outside an impersonation, which is every row that
-- exists today and almost every row that ever will be. A reader therefore has
-- a sharp test: `impersonator_id IS NOT NULL` is exactly the set of acts a
-- platform operator performed while wearing somebody else's identity.
--
-- The table is append-only (0001, 0011) — adding columns is a change to its
-- definition, not to any row in it, and no existing row is rewritten.
ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "impersonator_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "impersonator_role" varchar(32);
--> statement-breakpoint
-- The `impersonation_sessions` row, so a reviewer can go from one audited act
-- to the reason the whole session was authorised under. Not a foreign key:
-- `audit_log` references nothing, by design — a log that could be made to fail
-- an insert by the state of another table is a log that stops recording.
ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "impersonation_id" varchar(26);
--> statement-breakpoint
-- "Everything support did while acting as somebody" — the review this feature
-- exists to make possible. Partial, so it indexes only the impersonated rows
-- and costs nothing on the ordinary ones.
CREATE INDEX IF NOT EXISTS "audit_impersonator_idx" ON "audit_log" ("impersonator_id","ts")
  WHERE impersonator_id IS NOT NULL;
