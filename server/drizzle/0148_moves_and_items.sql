-- Finance F1-04 — journal entries as Odoo moves, journal lines as move lines.
--
-- Odoo's `account.move` carries a move type, a partner, invoice and due dates,
-- a state, a payment state and the entry it reverses; `account.move.line`
-- carries the partner, a label, a maturity date, the tax, analytic split,
-- product and quantity, and the residual / matching state used to reconcile.
-- Our ledger tables are append-only once posted (`drizzle/0106`), so this
-- migration splits Odoo's single row in two:
--
--   * the facts written once at posting go on `journal_entries` and
--     `journal_lines` as new nullable / defaulted columns, written by
--     `postJournalEntry` at insert and never updated;
--   * the state Odoo keeps mutable on the same row (payment state, residual,
--     matching number) lives in two *twin* tables that refuse nothing, so the
--     frozen rows never need an UPDATE: `journal_entry_payment_state` (one row
--     per invoice / refund entry) and `journal_line_reconcile_state` (one row
--     per line on a reconcilable account). F1-07's matching engine updates the
--     twins only.
--
-- 0106 is untouched. Everything done to `journal_entries` and `journal_lines`
-- here is ADD COLUMN, ADD CONSTRAINT, CREATE INDEX or CREATE TRIGGER; no
-- existing row is updated (0106 would refuse it), so every historical row
-- keeps NULL (or the column default `move_type = 'entry'`) in the new columns
-- and stays valid. A constraint added here is checked against those NULLs and
-- the default only.
--
-- `journal_entries.state` is Odoo's word for the lifecycle. It is *derived*
-- from the `status` column by a BEFORE INSERT OR UPDATE trigger so that the
-- frozen predicate 0106 reads (`status = 'posted'`) does not move:
-- draft -> draft, posted -> posted, cancelled / reversed -> cancel, and any
-- other value (the seed fixtures' 'unposted') -> draft. The trigger only
-- writes NEW.state. On the draft -> posted UPDATE, 0106's trigger looks at
-- OLD.status (draft) and admits it, and this trigger sets NEW.state to
-- 'posted'; on an UPDATE of an already posted row 0106 raises before the row
-- is written, whatever order the two triggers fire in. Rows that existed
-- before this migration keep state NULL (no UPDATE is allowed); the presenter
-- derives it from `status` for them.
--
-- `partner_id` on both tables is a plain column until F1-05 creates `partners`
-- and adds the foreign key. Until then it holds the customers id (sales) or the
-- suppliers id (purchases).
--
-- `reversed_entry_id` is set on the *reversal* entry at insert and never on
-- the original, as a same-org composite reference to `journal_entries`.
--
-- RLS on the twins is the 0147 set in the InitPlan-safe form
-- (`tests/rls-initplan.test.ts`): `p_tenant` permissive; `r_branch`, `r_self`,
-- `r_external` restrictive. `branch_id` is copied from the entry / line so
-- `r_branch` behaves as it does on `journal_lines`. They are not org-level
-- CHECKed. Grants come from the schema's default privileges.
--
-- Lock order (`server/src/db/document-sequences.ts`) is unchanged: the twin
-- rows are inserted by the posting's own transaction after the lines, taking
-- no new lock on another table.
--
-- Down: additive only. Drop the two twin tables (policies and triggers go with
-- them), the trigger `journal_entries_state_sync` and the function
-- `journal_entry_state_sync`, the function `twin_touch_updated_at`, the index
-- `journal_lines_org_id_key`, the constraints `journal_entries_move_type_check`,
-- `journal_entries_state_check`, `journal_entries_reversed_fk`, the index
-- `journal_entries_org_partner_idx`, then the added columns of
-- `journal_lines` and `journal_entries`.

-- ───────────────────────────────────────────── journal_entries: Odoo account.move
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "move_type" varchar(16) DEFAULT 'entry' NOT NULL;
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "state" varchar(8);
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "invoice_date" date;
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "invoice_date_due" date;
--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN IF NOT EXISTS "reversed_entry_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_move_type_check"
    CHECK ("move_type" IN ('entry','out_invoice','out_refund','in_invoice','in_refund'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_state_check"
    CHECK ("state" IS NULL OR "state" IN ('draft','posted','cancel'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Every row has a NULL reversed_entry_id when this runs; MATCH SIMPLE leaves
-- those rows unchecked, so the constraint validates without reading a posted figure.
DO $$ BEGIN
  ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_reversed_fk"
    FOREIGN KEY ("org_id","reversed_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entries_org_partner_idx" ON "journal_entries" USING btree ("org_id","partner_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION journal_entry_state_sync() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  NEW.state := CASE NEW.status
    WHEN 'posted' THEN 'posted'
    WHEN 'cancelled' THEN 'cancel'
    WHEN 'reversed' THEN 'cancel'
    ELSE 'draft'
  END;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS journal_entries_state_sync ON "journal_entries";
--> statement-breakpoint
CREATE TRIGGER journal_entries_state_sync BEFORE INSERT OR UPDATE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION journal_entry_state_sync();
--> statement-breakpoint

-- ───────────────────────────────────────────── journal_lines: Odoo account.move.line
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "name" varchar(200);
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "date_maturity" date;
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "tax_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "tax_base_line_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "analytic_distribution" jsonb;
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "part_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD COLUMN IF NOT EXISTS "quantity" numeric(14,3);
--> statement-breakpoint
-- Legal composite FK target for the reconcile twin below (ADR-009).
CREATE UNIQUE INDEX IF NOT EXISTS "journal_lines_org_id_key" ON "journal_lines" USING btree ("org_id","id");
--> statement-breakpoint

CREATE OR REPLACE FUNCTION twin_touch_updated_at() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- ───────────────────────────────── journal_entry_payment_state: twin of an entry
CREATE TABLE IF NOT EXISTS "journal_entry_payment_state" (
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"journal_entry_id" varchar(26) PRIMARY KEY NOT NULL,
	"payment_state" varchar(12) DEFAULT 'not_paid' NOT NULL,
	"amount_residual_halalas" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_entry_payment_state" ADD CONSTRAINT "journal_entry_payment_state_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_entry_payment_state" ADD CONSTRAINT "journal_entry_payment_state_entry_fk"
    FOREIGN KEY ("org_id","journal_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_entry_payment_state" ADD CONSTRAINT "journal_entry_payment_state_state_check"
    CHECK ("payment_state" IN ('not_paid','partial','in_payment','paid','reversed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entry_payment_state_org_state_idx" ON "journal_entry_payment_state" USING btree ("org_id","payment_state");
--> statement-breakpoint
ALTER TABLE "journal_entry_payment_state" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "journal_entry_payment_state" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "journal_entry_payment_state" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "journal_entry_payment_state" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "journal_entry_payment_state" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "journal_entry_payment_state" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER journal_entry_payment_state_touch BEFORE UPDATE ON "journal_entry_payment_state"
  FOR EACH ROW EXECUTE FUNCTION twin_touch_updated_at();
--> statement-breakpoint

-- ───────────────────────────── journal_line_reconcile_state: twin of a line
CREATE TABLE IF NOT EXISTS "journal_line_reconcile_state" (
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"journal_line_id" varchar(26) PRIMARY KEY NOT NULL,
	"amount_residual_halalas" bigint NOT NULL,
	"matching_number" varchar(16),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_reconcile_state" ADD CONSTRAINT "journal_line_reconcile_state_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_reconcile_state" ADD CONSTRAINT "journal_line_reconcile_state_line_fk"
    FOREIGN KEY ("org_id","journal_line_id") REFERENCES "public"."journal_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_line_reconcile_state_org_matching_idx" ON "journal_line_reconcile_state" USING btree ("org_id","matching_number");
--> statement-breakpoint
ALTER TABLE "journal_line_reconcile_state" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "journal_line_reconcile_state" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "journal_line_reconcile_state" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "journal_line_reconcile_state" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "journal_line_reconcile_state" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "journal_line_reconcile_state" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER journal_line_reconcile_state_touch BEFORE UPDATE ON "journal_line_reconcile_state"
  FOR EACH ROW EXECUTE FUNCTION twin_touch_updated_at();
