-- Internal transfers between cash and bank — Phase 2 of
-- docs/plans/FINANCE_ODOO_PARITY_PLAN.md, and the smallest thing in it.
--
-- Odoo gives an internal transfer a journal picker, a payment method, a
-- "destination journal" and an outstanding-payments account, because it models
-- a transfer as two payments that meet in a holding account. Here it is one
-- posting: Dr the account receiving the money, Cr the account it left. The
-- holding account exists to carry a transfer that is in flight across a
-- statement date, which is a bank-reconciliation concern and belongs to Phase
-- 3 if it turns out to be needed at all.
--
--                                             why this is a table at all
--
-- The journal entry already records the movement, so a table is not needed to
-- know the books are right. It is needed to answer "which transfers have we
-- made, with what reference, and who authorised them?" without reading
-- narrations out of `journal_lines` and parsing them — the thing every report
-- that has ever tried it has got wrong. `journal_entry_id` on the row links
-- the two directions, and `source`/`source_id` on the entry links them back.
--
--                                            which accounts may be touched
--
-- Both must be live Asset accounts in the organization's liquid-funds block:
-- the four-digit codes from 1000 to 1099, which is where the seeded chart puts
-- `1000 Cash & Bank` and below `1100 Accounts Receivable`. That is enforced in
-- the route, against the live chart, because the question "is 1010 an Asset
-- account that still exists?" is a row in `chart_of_accounts` and not a string
-- pattern. The pattern IS pinned here, as a cheap second line: a transfer row
-- naming 4000 Service Revenue would be a posting that moves revenue into cash
-- and still balances, which is the worst shape an accounting error can take
-- (0146 says so about re-classing an account, for the same reason).
--
-- Out of the box a tenant has exactly one account in that block, so a transfer
-- is refused until they open a bank account of their own. That is honest:
-- Phase 1 made `accounting/coa` writable precisely so they can, and the
-- route's refusal names the range. Inventing a second cash account in the seed
-- would also shift every row of the chart-of-accounts fixture comparison that
-- `seed-fidelity.test.ts` pins by index.
CREATE TABLE IF NOT EXISTS "internal_transfers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"transfer_date" date NOT NULL,
	"from_account_code" varchar(10) NOT NULL,
	"to_account_code" varchar(10) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"reference" varchar(64),
	"note" text,
	"journal_entry_id" varchar(26) NOT NULL,
	CONSTRAINT "internal_transfers_amount_check" CHECK ("amount_halalas" > 0),
	CONSTRAINT "internal_transfers_distinct_check"
	  CHECK ("from_account_code" <> "to_account_code"),
	CONSTRAINT "internal_transfers_liquid_check"
	  CHECK (
	    "from_account_code" ~ '^10[0-9]{2}$' AND "to_account_code" ~ '^10[0-9]{2}$'
	  )
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "internal_transfers" ADD CONSTRAINT "internal_transfers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "internal_transfers_org_code_idx"
  ON "internal_transfers" ("org_id","code");
--> statement-breakpoint
-- One transfer per journal entry, in both directions. The entry carries
-- `source = 'internal_transfer'` and `source_id` = this row's id, which
-- `journal_entries_source_uniq` (0048) already makes unique; this is the other
-- half of the same statement, so neither side can hold two of the other.
CREATE UNIQUE INDEX IF NOT EXISTS "internal_transfers_entry_idx"
  ON "internal_transfers" ("org_id","journal_entry_id");
--> statement-breakpoint
-- The list the Bank screen shows: most recent first, within the caller's
-- branch scope.
CREATE INDEX IF NOT EXISTS "internal_transfers_date_idx"
  ON "internal_transfers" ("org_id","branch_id","transfer_date")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER internal_transfers_bump_version BEFORE UPDATE ON "internal_transfers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
--                                                            row security
--
-- As 0148 and 0150: ENABLE + FORCE, `p_tenant` permissive, `r_branch`
-- restrictive, `r_self` and `r_external` denying outright. Every `app_*()`
-- call wrapped in a SELECT, which `tests/rls-initplan.test.ts` requires.
ALTER TABLE "internal_transfers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "internal_transfers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "internal_transfers" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "internal_transfers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "internal_transfers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "internal_transfers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
