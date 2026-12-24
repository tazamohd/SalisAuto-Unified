-- 0190 — store credit: what a workshop owes a customer who kept a refund there.
--
-- Three things:
--
--   * `company_accounting_settings.customer_credit_account_id` — the account
--     role `customerCredit` (2310 in the template), the liability every
--     movement below posts against. NULL until the workshop first uses store
--     credit; `accounting/customer-credit.ts` opens the account then, so no
--     chart is changed for a workshop that never switches it on.
--   * `customer_wallets` — one row per customer per workshop: the balance and
--     whether it is frozen. The balance can never go below zero, whatever the
--     code does. A wallet is never deleted.
--   * `wallet_movements` — the history behind the balance. Append-only on the
--     same footing as `audit_log` (0011) and `loyalty_entries` (0044). Every
--     movement names its journal entry, and one business event moves credit at
--     most once (`source`, `source_id`).
--
-- `branch_id` is NULL on both, by CHECK: credit belongs to the workshop and is
-- the same at every branch. The branch a movement happened at is
-- `at_branch_id`, which the day-end close reads for pay-outs; it is a fact
-- about the movement, not a scope, so it does not narrow who may read it.

ALTER TABLE "company_accounting_settings" ADD COLUMN IF NOT EXISTS "customer_credit_account_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "company_accounting_settings" ADD CONSTRAINT "cas_customer_credit_account_fk"
  FOREIGN KEY ("org_id","customer_credit_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_wallets" (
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
	"balance_halalas" bigint DEFAULT 0 NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	CONSTRAINT "customer_wallets_org_level" CHECK ("branch_id" IS NULL),
	CONSTRAINT "customer_wallets_balance_non_negative" CHECK ("balance_halalas" >= 0),
	CONSTRAINT "customer_wallets_status_check" CHECK ("status" IN ('active','frozen')),
	CONSTRAINT "customer_wallets_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "customer_wallets" ADD CONSTRAINT "customer_wallets_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_wallets_org_id_key" ON "customer_wallets" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_wallets_org_customer_idx" ON "customer_wallets" USING btree ("org_id","customer_id");
--> statement-breakpoint
ALTER TABLE "customer_wallets" ADD CONSTRAINT "customer_wallets_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_movements" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"wallet_id" varchar(26) NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"balance_after_halalas" bigint NOT NULL,
	"journal_entry_id" varchar(26) NOT NULL,
	"source" varchar(32) NOT NULL,
	"source_id" varchar(26) NOT NULL,
	"reversed_movement_id" varchar(26),
	"business_date" date NOT NULL,
	"at_branch_id" varchar(26),
	"document_code" varchar(64),
	"method" varchar(40),
	"note" text,
	CONSTRAINT "wallet_movements_org_level" CHECK ("branch_id" IS NULL),
	CONSTRAINT "wallet_movements_kind_check" CHECK ("kind" IN ('refund_credit','spend','cash_out','reversal')),
	CONSTRAINT "wallet_movements_sign_check" CHECK (
		("kind" IN ('refund_credit','reversal') AND "amount_halalas" > 0)
		OR ("kind" IN ('spend','cash_out') AND "amount_halalas" < 0)
	),
	CONSTRAINT "wallet_movements_balance_non_negative" CHECK ("balance_after_halalas" >= 0),
	CONSTRAINT "wallet_movements_reversal_link" CHECK (("kind" = 'reversal') = ("reversed_movement_id" IS NOT NULL)),
	CONSTRAINT "wallet_movements_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "wallet_movements" ADD CONSTRAINT "wallet_movements_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_movements_org_id_key" ON "wallet_movements" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_movements_org_source_idx" ON "wallet_movements" USING btree ("org_id","source","source_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_movements_one_reversal_idx" ON "wallet_movements" USING btree ("org_id","reversed_movement_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_movements_wallet_idx" ON "wallet_movements" USING btree ("org_id","wallet_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_movements_day_idx" ON "wallet_movements" USING btree ("org_id","at_branch_id","business_date");
--> statement-breakpoint
ALTER TABLE "wallet_movements" ADD CONSTRAINT "wallet_movements_wallet_fk"
  FOREIGN KEY ("org_id","wallet_id") REFERENCES "public"."customer_wallets"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "wallet_movements" ADD CONSTRAINT "wallet_movements_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "wallet_movements" ADD CONSTRAINT "wallet_movements_journal_entry_fk"
  FOREIGN KEY ("org_id","journal_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "wallet_movements" ADD CONSTRAINT "wallet_movements_reversed_fk"
  FOREIGN KEY ("org_id","reversed_movement_id") REFERENCES "public"."wallet_movements"("org_id","id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "customer_wallets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_wallets" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_wallets" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_wallets" AS RESTRICTIVE FOR ALL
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
-- A customer reads their own rows and writes none.
CREATE POLICY r_self ON "customer_wallets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()))
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "customer_wallets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
ALTER TABLE "wallet_movements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "wallet_movements" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "wallet_movements" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "wallet_movements" AS RESTRICTIVE FOR ALL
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
-- A customer reads their own rows and writes none.
CREATE POLICY r_self ON "wallet_movements" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()))
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "wallet_movements" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER customer_wallets_bump_version BEFORE UPDATE ON "customer_wallets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER customer_wallets_no_delete BEFORE DELETE ON "customer_wallets"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER customer_wallets_no_truncate BEFORE TRUNCATE ON "customer_wallets"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER wallet_movements_append_only BEFORE UPDATE OR DELETE ON "wallet_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER wallet_movements_no_truncate BEFORE TRUNCATE ON "wallet_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
