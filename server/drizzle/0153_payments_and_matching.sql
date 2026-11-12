-- Finance F1-07 — payments, payment method lines and the matching engine.
--
-- Until now a payment was a row in `payments` / `receipts` (or a debit-note
-- payment, a bill payment, a credit-note refund) plus an entry that moved the
-- cash and the receivable, and an invoice's payment state followed its own
-- `paid_halalas`. Odoo keeps a payment as a record of its own
-- (`account.payment`), says per journal and method where the money waits
-- (`account.payment.method.line`: the cash box at once, an outstanding account
-- for a card or a transfer until the bank statement), and settles a document
-- by *matching* the payment's receivable or payable line against the
-- document's (`account.partial.reconcile`, `account.full.reconcile`). The
-- document's payment state is then read off what is left open on its lines.
-- This migration adds the three records; the code that writes them is
-- `server/src/accounting/payment-methods.ts`, `account-payments.ts` and
-- `reconcile.ts`.
--
-- What this adds:
--   * `payment_method_lines` — Odoo's `account.payment.method.line`: a
--     journal, a method code (the counter's tender list plus `manual`), a
--     direction (`inbound` / `outbound`), a bilingual name, the account the
--     money lands on (NULL = the outstanding account of that direction), a
--     nullable branch (a branch line wins over the organization's line for the
--     same journal, method and direction), `sequence`, `active`,
--     `odoo_external_id`. Unique among live rows on (journal, method,
--     direction, branch) by two partial unique indexes, one for the
--     organization's lines (branch NULL) and one for a branch's, which
--     drizzle-kit can describe without an expression index.
--   * `account_payments` — Odoo's `account.payment`: direction, partner type
--     (customer / supplier), the partner (nullable, as in Odoo: a walk-in
--     invoice has no customer and so no partner), the journal, the method line, a
--     positive amount, the date, memo and reference, the state (`draft`,
--     `in_process`, `paid`, `canceled`, `rejected`), the payment's own entry
--     (`move_id`) and the entry that reversed it on cancel
--     (`reversal_move_id`), and the counter row it mirrors (`source` /
--     `source_id`, convention only, like `journal_entries.source_id`).
--   * `journal_line_partial_reconciles` — Odoo's `account.partial.reconcile`:
--     a debit line, a credit line and the amount matched between them, and
--     the group's matching number (`full_reconcile_number`) once every line
--     of the group has nothing left open. Two partials between the same pair
--     of lines can exist (after an unreconcile), so the pair is not unique.
--   * Reconcilable accounts. Matching needs every account a payment or a
--     credit note leaves open to be `reconcile = true`. The receivables and
--     the payable are (0147), and so are the template's outstanding receipts
--     and outstanding payments accounts; the customer refunds account a
--     credit note credits for the money owed back is now too (the template
--     marks it). For every organization, the accounts its settings map to the
--     outstanding receipts, outstanding payments and customer refunds roles
--     are marked reconcilable, and each posted line on them that has no
--     reconcile-state row gets one with residual = debit − credit, as
--     `postJournalEntry` writes for a new line. This writes the mutable twin
--     table and `chart_of_accounts`, never a posted `journal_entries` /
--     `journal_lines` row (0106 is untouched).
--
-- No backfill of `account_payments` for historic `payments`, `receipts` or
-- other counter rows: Odoo history comes in with the importer (F1-08) and a
-- later package owns the local history. Historic lines stay open in their
-- reconcile state until someone matches them.
--
-- RLS is the 0148 set in the InitPlan-safe form (`tests/rls-initplan.test.ts`):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive, FORCE
-- RLS. `r_branch` is the `journal_entries` one: a branch-scoped caller sees
-- the organization's rows and its own branch's. Every reference is a same-org
-- composite foreign key ON DELETE RESTRICT (`tests/fk-tenant-references.test.ts`).
--
-- Down: additive apart from the reconcile flags. Drop the tables
-- `journal_line_partial_reconciles`, `account_payments` and
-- `payment_method_lines` (their policies, indexes and bump_version triggers go
-- with them). The reconcile-state rows added for historic lines can stay (an
-- unmatched twin changes no figure); `chart_of_accounts.reconcile` may be set
-- back to false on the three role accounts only once no partial names their
-- lines.

-- ───────────────────────────── payment_method_lines: account.payment.method.line
CREATE TABLE IF NOT EXISTS "payment_method_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"journal_id" varchar(26) NOT NULL,
	"method_code" varchar(32) NOT NULL,
	"payment_type" varchar(16) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"payment_account_id" varchar(26),
	"sequence" integer DEFAULT 10 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_method_lines" ADD CONSTRAINT "payment_method_lines_org_id_organizations_id_fk" 
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_method_lines" ADD CONSTRAINT "payment_method_lines_payment_type_check" CHECK ("payment_type" IN ('inbound','outbound'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_method_lines" ADD CONSTRAINT "payment_method_lines_method_code_check" CHECK ("method_code" IN ('Cash','Mada','Visa','Mastercard','Bank transfer','Bank Transfer','Cheque','Credit','manual'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Legal composite FK target for account_payments (ADR-009).
CREATE UNIQUE INDEX IF NOT EXISTS "payment_method_lines_org_id_key" ON "payment_method_lines" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_method_lines_org_level_unique_idx" ON "payment_method_lines" USING btree ("org_id","journal_id","method_code","payment_type") WHERE "payment_method_lines"."deleted_at" is null and "payment_method_lines"."branch_id" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_method_lines_branch_unique_idx" ON "payment_method_lines" USING btree ("org_id","journal_id","method_code","payment_type","branch_id") WHERE "payment_method_lines"."deleted_at" is null and "payment_method_lines"."branch_id" is not null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_method_lines_org_method_idx" ON "payment_method_lines" USING btree ("org_id","method_code","payment_type");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_method_lines" ADD CONSTRAINT "payment_method_lines_journal_fk" 
    FOREIGN KEY ("org_id","journal_id") REFERENCES "public"."account_journals"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_method_lines" ADD CONSTRAINT "payment_method_lines_payment_account_fk" 
    FOREIGN KEY ("org_id","payment_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "payment_method_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_method_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "payment_method_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "payment_method_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "payment_method_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "payment_method_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER payment_method_lines_bump_version BEFORE UPDATE ON "payment_method_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ─────────────────────────────────────────── account_payments: account.payment
CREATE TABLE IF NOT EXISTS "account_payments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"payment_type" varchar(16) NOT NULL,
	"partner_type" varchar(16) NOT NULL,
	"partner_id" varchar(26),
	"journal_id" varchar(26) NOT NULL,
	"payment_method_line_id" varchar(26),
	"amount_halalas" bigint NOT NULL,
	"payment_date" date NOT NULL,
	"memo" text,
	"reference" varchar(64),
	"state" varchar(16) DEFAULT 'in_process' NOT NULL,
	"move_id" varchar(26),
	"reversal_move_id" varchar(26),
	"source" varchar(32),
	"source_id" varchar(26),
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_org_id_organizations_id_fk" 
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_payment_type_check" CHECK ("payment_type" IN ('inbound','outbound'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_partner_type_check" CHECK ("partner_type" IN ('customer','supplier'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_state_check" CHECK ("state" IN ('draft','in_process','paid','canceled','rejected'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_amount_positive" CHECK ("amount_halalas" > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_payments_org_id_key" ON "account_payments" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_partner_idx" ON "account_payments" USING btree ("org_id","partner_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_journal_idx" ON "account_payments" USING btree ("org_id","journal_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_state_idx" ON "account_payments" USING btree ("org_id","state");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_date_idx" ON "account_payments" USING btree ("org_id","payment_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_move_idx" ON "account_payments" USING btree ("org_id","move_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "account_payments_org_source_idx" ON "account_payments" USING btree ("org_id","source","source_id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_partner_fk" 
    FOREIGN KEY ("org_id","partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_journal_fk" 
    FOREIGN KEY ("org_id","journal_id") REFERENCES "public"."account_journals"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_method_line_fk" 
    FOREIGN KEY ("org_id","payment_method_line_id") REFERENCES "public"."payment_method_lines"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_move_fk" 
    FOREIGN KEY ("org_id","move_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "account_payments" ADD CONSTRAINT "account_payments_reversal_move_fk" 
    FOREIGN KEY ("org_id","reversal_move_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "account_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "account_payments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "account_payments" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "account_payments" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "account_payments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "account_payments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER account_payments_bump_version BEFORE UPDATE ON "account_payments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ─────────────────────── journal_line_partial_reconciles: account.partial.reconcile
CREATE TABLE IF NOT EXISTS "journal_line_partial_reconciles" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"debit_line_id" varchar(26) NOT NULL,
	"credit_line_id" varchar(26) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"full_reconcile_number" varchar(16)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_partial_reconciles" ADD CONSTRAINT "journal_line_partial_reconciles_org_id_organizations_id_fk" 
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_partial_reconciles" ADD CONSTRAINT "journal_line_partial_reconciles_amount_positive" CHECK ("amount_halalas" > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_partial_reconciles" ADD CONSTRAINT "journal_line_partial_reconciles_distinct_lines" CHECK ("debit_line_id" <> "credit_line_id");
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "journal_line_partial_reconciles_org_id_key" ON "journal_line_partial_reconciles" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_line_partial_reconciles_debit_idx" ON "journal_line_partial_reconciles" USING btree ("org_id","debit_line_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_line_partial_reconciles_credit_idx" ON "journal_line_partial_reconciles" USING btree ("org_id","credit_line_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_line_partial_reconciles_full_idx" ON "journal_line_partial_reconciles" USING btree ("org_id","full_reconcile_number");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_partial_reconciles" ADD CONSTRAINT "journal_line_partial_reconciles_debit_line_fk" 
    FOREIGN KEY ("org_id","debit_line_id") REFERENCES "public"."journal_lines"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "journal_line_partial_reconciles" ADD CONSTRAINT "journal_line_partial_reconciles_credit_line_fk" 
    FOREIGN KEY ("org_id","credit_line_id") REFERENCES "public"."journal_lines"("org_id","id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "journal_line_partial_reconciles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "journal_line_partial_reconciles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "journal_line_partial_reconciles" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "journal_line_partial_reconciles" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "journal_line_partial_reconciles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "journal_line_partial_reconciles" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER journal_line_partial_reconciles_bump_version BEFORE UPDATE ON "journal_line_partial_reconciles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ───────────────────────── reconcilable role accounts, under the platform scope
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE "chart_of_accounts" a SET "reconcile" = true
  FROM "company_accounting_settings" cas
 WHERE cas."org_id" = a."org_id"
   AND cas."deleted_at" IS NULL
   AND a."id" IN (cas."outstanding_receipts_account_id", cas."outstanding_payments_account_id", cas."customer_refunds_account_id")
   AND a."reconcile" = false;
--> statement-breakpoint
INSERT INTO "journal_line_reconcile_state" ("org_id","branch_id","journal_line_id","amount_residual_halalas","matching_number","updated_at")
SELECT l."org_id", l."branch_id", l."id", l."debit_halalas" - l."credit_halalas", NULL, now()
  FROM "journal_lines" l
  JOIN "journal_entries" e ON e."org_id" = l."org_id" AND e."id" = l."journal_entry_id"
  JOIN "chart_of_accounts" a ON a."org_id" = l."org_id" AND a."id" = l."account_id"
 WHERE a."reconcile" = true
   AND e."status" = 'posted'
   AND l."deleted_at" IS NULL
   AND NOT EXISTS (SELECT 1 FROM "journal_line_reconcile_state" s WHERE s."journal_line_id" = l."id")
   AND EXISTS (
     SELECT 1 FROM "company_accounting_settings" cas
      WHERE cas."org_id" = l."org_id" AND cas."deleted_at" IS NULL
        AND l."account_id" IN (cas."outstanding_receipts_account_id", cas."outstanding_payments_account_id", cas."customer_refunds_account_id")
   );
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
