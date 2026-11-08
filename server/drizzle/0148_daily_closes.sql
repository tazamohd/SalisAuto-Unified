-- Workshop Flow · finance — the branch's end-of-day cash-up.
--
-- One row per branch per business day (`daily_closes_branch_day_idx`). The
-- expected cash, card and transfer totals and the invoice count are summed by
-- `POST /daily-close` from the day's `payments` (by `paid_on` and tender)
-- inside the transaction that writes the row, and frozen here at close, so the
-- figure a cashier counted against is the server's. The client sends only the
-- counted cash. Money is integer halalas (bigint); `variance_halalas` is the
-- one signed figure (`counted − expected`, negative is a shortfall), and the
-- CHECK below holds it to that arithmetic.
--
-- `closed` is final: the route refuses a second close or a recount with 409,
-- and a closed row must carry its count, who closed it and when.
--
-- RLS is the `job_line_progress` shape (0143) without the job-card policy:
-- tenant isolation, the caller's own branch for branch-scoped roles, and
-- nothing for a technician (`own`/`assigned`), a customer (`self`) or a
-- supplier or link principal (`external`) — this is the till's record. Every
-- `app_*()` call is a scalar subquery (0078, DEF-012), which
-- `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "daily_closes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"business_date" date NOT NULL,
	"opened_by" varchar(26),
	"closed_by" varchar(26),
	"expected_cash_halalas" bigint DEFAULT 0 NOT NULL,
	"counted_cash_halalas" bigint,
	"variance_halalas" bigint,
	"card_total_halalas" bigint DEFAULT 0 NOT NULL,
	"transfer_total_halalas" bigint DEFAULT 0 NOT NULL,
	"invoice_count" integer DEFAULT 0 NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"note" varchar(500),
	"closed_at" timestamp with time zone,
	CONSTRAINT "daily_closes_status_check" CHECK ("status" IN ('open', 'closed')),
	CONSTRAINT "daily_closes_counted_check" CHECK ("counted_cash_halalas" IS NULL OR "counted_cash_halalas" >= 0),
	CONSTRAINT "daily_closes_variance_check" CHECK (
		("counted_cash_halalas" IS NULL AND "variance_halalas" IS NULL)
		OR "variance_halalas" = "counted_cash_halalas" - "expected_cash_halalas"
	),
	CONSTRAINT "daily_closes_closed_check" CHECK (
		"status" <> 'closed'
		OR ("counted_cash_halalas" IS NOT NULL AND "closed_at" IS NOT NULL AND "closed_by" IS NOT NULL)
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "daily_closes" ADD CONSTRAINT "daily_closes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "daily_closes_branch_day_idx" ON "daily_closes" USING btree ("org_id","branch_id","business_date");
--> statement-breakpoint

ALTER TABLE "daily_closes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "daily_closes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "daily_closes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "daily_closes" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "daily_closes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "daily_closes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "daily_closes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER daily_closes_bump_version BEFORE UPDATE ON "daily_closes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
