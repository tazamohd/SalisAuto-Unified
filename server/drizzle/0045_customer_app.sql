-- ── BLK-013 wave 2 · pack AH1 ──
-- Customer app (Wallet, Marketplace, Notifications) and the owner's backup
-- screens (restore-drill results). Orders and Data Import/Export need no new
-- table: Orders reads the customer's own job cards / estimates / invoices
-- through the self-scope 0014 already established, and an import writes the
-- existing customers / vehicles / parts tables.
--
-- Every new table carries the universal columns and the RLS discipline since
-- 0001/0010/0014: ENABLE + FORCE, `p_tenant` permissive, `r_branch`
-- restrictive, and an `r_self` that is either a customer predicate or a flat
-- deny.

-- ─────────────────────────────────────────────────────────── payment_tokens
-- Saved payment methods, as the payment provider's OPAQUE token reference and
-- nothing else. No PAN, CVV, expiry or cardholder name has a column here, and
-- the CHECKs below refuse a 12+ digit run (spaces/dashes allowed between
-- groups — how a card number is usually typed) in every free-text column, so a
-- code path that forgot the API-side check still cannot store a card number.
-- `brand`/`last4` are whatever the tokeniser reported for the card, never
-- customer input. `mock` records that a reference came from the mock
-- tokeniser, so a dev/test row can never be mistaken for a live card.
CREATE TABLE IF NOT EXISTS "payment_tokens" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"provider" varchar(40) NOT NULL,
	"token_ref" varchar(200) NOT NULL,
	"brand" varchar(24),
	"last4" varchar(4),
	"label" varchar(60),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"mock" boolean DEFAULT false NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "payment_tokens_status_check" CHECK ("status" IN ('active','removed')),
	CONSTRAINT "payment_tokens_last4_check" CHECK ("last4" IS NULL OR "last4" ~ '^[0-9]{4}$'),
	CONSTRAINT "payment_tokens_no_pan_check" CHECK (
		"token_ref" !~ '([0-9][ -]?){12,}'
		AND "provider" !~ '([0-9][ -]?){12,}'
		AND coalesce("brand", '') !~ '([0-9][ -]?){12,}'
		AND coalesce("label", '') !~ '([0-9][ -]?){12,}'
	),
	CONSTRAINT "payment_tokens_removed_check" CHECK (("status" = 'removed') = ("removed_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_tokens" ADD CONSTRAINT "payment_tokens_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_tokens_org_ref_idx" ON "payment_tokens" ("org_id","provider","token_ref");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_tokens_customer_idx" ON "payment_tokens" ("org_id","customer_id","status");
--> statement-breakpoint
ALTER TABLE "payment_tokens" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_tokens" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "payment_tokens" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "payment_tokens" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
-- A customer reaches exactly their own tokens (0014's predicate).
CREATE POLICY r_self ON "payment_tokens" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self' OR customer_id = app_customer());
--> statement-breakpoint
-- And ONLY a customer reaches them at all. Staff hold no reason to read a
-- customer's payment token references — charging a saved card is a flow this
-- system does not have — so every non-self scope, the platform one included,
-- is refused at the database rather than trusted to the route. The route
-- refuses first (403); this is what holds if a later route forgets to.
CREATE POLICY r_holder_only ON "payment_tokens" AS RESTRICTIVE FOR ALL
  USING (app_scope() = 'self')
  WITH CHECK (app_scope() = 'self');
--> statement-breakpoint
CREATE TRIGGER payment_tokens_bump_version BEFORE UPDATE ON "payment_tokens"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ─────────────────────────────────────────────────── customer_notifications
-- The CUSTOMER's in-app inbox. A separate table rather than a nullable
-- `customer_id` on `notifications`, for three reasons:
--   1. `notifications` is the shop's staff feed. Its generic collection is
--      writable under `dashboard:e`, which every operating role holds — so a
--      customer row on it could be marked read or re-worded by any member of
--      staff, and would appear in the staff feed unless every staff read
--      remembered to filter it out. Two audiences on one table is a filter
--      someone eventually forgets.
--   2. 0023's `r_self` on `notifications` is a flat deny. Loosening it to a
--      customer predicate would widen a policy that today proves a customer
--      sees nothing of the staff feed.
--   3. The customer inbox has its own categories (no stock alerts) and its own
--      delivery future — push (B3) attaches here, not to the staff feed.
-- Push is NOT implemented. The seam is `server/src/notifications/customer-inbox.ts`,
-- where a push transport would subscribe to a filed notification; no delivery
-- table exists until a transport does, because a deliveries table with no
-- writer would be a record of sends that never happened.
CREATE TABLE IF NOT EXISTS "customer_notifications" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"category" varchar(16) DEFAULT 'message' NOT NULL,
	"title" varchar(200) NOT NULL,
	"body" text NOT NULL,
	"link" varchar(300),
	"read_at" timestamp with time zone,
	CONSTRAINT "customer_notifications_category_check"
		CHECK ("category" IN ('service','estimate','invoice','appointment','message'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_notifications" ADD CONSTRAINT "customer_notifications_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_notifications_inbox_idx" ON "customer_notifications" ("org_id","customer_id","read_at","created_at");
--> statement-breakpoint
ALTER TABLE "customer_notifications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_notifications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_notifications" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_notifications" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "customer_notifications" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self' OR customer_id = app_customer());
--> statement-breakpoint
CREATE TRIGGER customer_notifications_bump_version BEFORE UPDATE ON "customer_notifications"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ───────────────────────────────────────────────────── backup_drill_results
-- `docs/BACKUP_RESTORE.md` §4: "A drill with no recorded result did not
-- happen." This is where the result is recorded — date, operator, backup,
-- target, elapsed time, rows verified and the outcome. Nothing writes a row
-- except a person recording a drill they ran; there is no backup subsystem in
-- this repository to fabricate one from.
--
-- Append-only, like `audit_log`: a drill result is evidence, and evidence that
-- can be edited after the fact is not evidence. A failed drill is corrected by
-- recording the next one, never by rewriting this one. Statement-level
-- triggers, for 0011's reason — they refuse even when RLS hides every row.
CREATE TABLE IF NOT EXISTS "backup_drill_results" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"drilled_at" timestamp with time zone NOT NULL,
	"performed_by" varchar(26) NOT NULL,
	"performed_by_name" varchar(200),
	"backup_label" varchar(120) NOT NULL,
	"restore_target" varchar(200) NOT NULL,
	"duration_seconds" integer NOT NULL,
	"rows_verified" bigint NOT NULL,
	"outcome" varchar(8) NOT NULL,
	"notes" text,
	CONSTRAINT "backup_drill_results_outcome_check" CHECK ("outcome" IN ('pass','fail')),
	CONSTRAINT "backup_drill_results_duration_check" CHECK ("duration_seconds" >= 0),
	CONSTRAINT "backup_drill_results_rows_check" CHECK ("rows_verified" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "backup_drill_results" ADD CONSTRAINT "backup_drill_results_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "backup_drill_results_org_idx" ON "backup_drill_results" ("org_id","drilled_at");
--> statement-breakpoint
ALTER TABLE "backup_drill_results" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "backup_drill_results" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "backup_drill_results" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "backup_drill_results" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
-- A customer has no business near the shop's disaster-recovery evidence.
CREATE POLICY r_self ON "backup_drill_results" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- Drill results are the tenant's own owner's, and nobody else's. The route
-- refuses every role but `owner`; this is the database half of that rule for
-- the one role the route alone would otherwise leave cross-tenant: the
-- platform operator (`superadmin`, the only `platform`-scoped role), whom
-- `p_tenant` lets through to every org. Denied outright, reads and writes.
CREATE POLICY r_not_platform ON "backup_drill_results" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'platform')
  WITH CHECK (app_scope() <> 'platform');
--> statement-breakpoint
CREATE OR REPLACE FUNCTION backup_drill_results_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'backup_drill_results is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END
$$;
--> statement-breakpoint
CREATE TRIGGER backup_drill_results_no_update BEFORE UPDATE ON "backup_drill_results"
  FOR EACH STATEMENT EXECUTE FUNCTION backup_drill_results_is_immutable();
--> statement-breakpoint
CREATE TRIGGER backup_drill_results_no_delete BEFORE DELETE ON "backup_drill_results"
  FOR EACH STATEMENT EXECUTE FUNCTION backup_drill_results_is_immutable();
--> statement-breakpoint
CREATE TRIGGER backup_drill_results_no_truncate BEFORE TRUNCATE ON "backup_drill_results"
  FOR EACH STATEMENT EXECUTE FUNCTION backup_drill_results_is_immutable();

--> statement-breakpoint
-- ───────────────────────────────────────────── marketplace visibility flags
-- The customer marketplace browses real catalogue data: `services` (already
-- readable under `self` since 0014 — it is the workshop's list of what it does),
-- and parts and canned-job packages the shop has explicitly chosen to show.
-- Both flags default to HIDDEN, so migrating this changes nothing any customer
-- can see: an item appears only once staff switch it on.
ALTER TABLE "parts" ADD COLUMN IF NOT EXISTS "customer_visible" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "canned_jobs" ADD COLUMN IF NOT EXISTS "customer_visible" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- `r_self` on both was 0014/0020's flat deny. It becomes a narrowing to the
-- visible, live rows — and only for reading: WITH CHECK stays a flat deny, so a
-- customer can never write a part or a package whatever route is added later.
-- Cost and stock counts are not protected by this policy (it is row-level);
-- the marketplace route selects only name, price and an in-stock boolean.
DROP POLICY IF EXISTS r_self ON "parts";
--> statement-breakpoint
CREATE POLICY r_self ON "parts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_visible AND deleted_at IS NULL))
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "canned_jobs";
--> statement-breakpoint
CREATE POLICY r_self ON "canned_jobs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_visible AND active AND deleted_at IS NULL))
  WITH CHECK (app_scope() <> 'self');
