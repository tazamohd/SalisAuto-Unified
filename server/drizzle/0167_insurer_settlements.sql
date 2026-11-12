-- Partner Portals · insurer - settlements, the insurer's own settings and its
-- watch-list of workshops.
--
-- TWO KINDS OF OWNER in one file, on purpose:
--
--   * `insurer_payment_batches`, `insurer_settings`, `insurer_workshop_watch`
--     are the INSURER'S OWN data. `org_id` is its home organization and the
--     policy is `p_tenant` only - a batch spans many workshops, so no workshop
--     may read it, and the insurer's internal "under observation" note is none
--     of a workshop's business.
--   * `insurer_batch_items` is one claim inside a batch. It sits in the
--     WORKSHOP'S tenant (`org_id` = workshop) so the workshop can read that
--     its claim was batched and paid, with `p_partner` for the insurer.
--
-- A batch is created by one member and approved by a DIFFERENT one (the route
-- holds it; the CHECK below pins that an approved batch names an approver other
-- than its creator). Nothing here moves money. "Paid" is a person recording the
-- bank reference of a transfer made elsewhere; releasing a file to a bank goes
-- through the `PayoutRail` port, which raises GovAccessNotConfigured today.

CREATE TABLE IF NOT EXISTS "insurer_payment_batches" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"batch_number" varchar(24) NOT NULL,
	"status" varchar(12) DEFAULT 'draft' NOT NULL,
	"total_halalas" bigint NOT NULL,
	"created_by_member_id" varchar(26) NOT NULL,
	"created_by_name" varchar(200),
	"approved_by_member_id" varchar(26),
	"approved_by_name" varchar(200),
	"approved_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"paid_on" date,
	"payment_reference" varchar(80),
	CONSTRAINT "insurer_payment_batches_status_check" CHECK ("status" IN ('draft', 'approved', 'paid', 'cancelled')),
	CONSTRAINT "insurer_payment_batches_total_check" CHECK ("total_halalas" >= 0),
	CONSTRAINT "insurer_payment_batches_approved_check" CHECK ("status" NOT IN ('approved', 'paid') OR ("approved_by_member_id" IS NOT NULL AND "approved_at" IS NOT NULL AND "approved_by_member_id" <> "created_by_member_id")),
	CONSTRAINT "insurer_payment_batches_paid_check" CHECK (("status" = 'paid') = ("paid_at" IS NOT NULL AND "payment_reference" IS NOT NULL AND "paid_on" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_payment_batches" ADD CONSTRAINT "insurer_payment_batches_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_payment_batches" ADD CONSTRAINT "insurer_payment_batches_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_payment_batches_number_idx" ON "insurer_payment_batches" USING btree ("partner_org_id","batch_number");
--> statement-breakpoint
ALTER TABLE "insurer_payment_batches" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_payment_batches" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_payment_batches" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_payment_batches" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_payment_batches" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_payment_batches" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_payment_batches" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_payment_batches_bump_version BEFORE UPDATE ON "insurer_payment_batches"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "insurer_batch_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"batch_id" varchar(26) NOT NULL,
	"review_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"paid_at" timestamp with time zone,
	"payment_reference" varchar(80),
	CONSTRAINT "insurer_batch_items_amount_check" CHECK ("amount_halalas" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_batch_items" ADD CONSTRAINT "insurer_batch_items_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_batch_items" ADD CONSTRAINT "insurer_batch_items_batch_id_fk"
    FOREIGN KEY ("batch_id") REFERENCES "public"."insurer_payment_batches"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_batch_items" ADD CONSTRAINT "insurer_batch_items_review_id_fk"
    FOREIGN KEY ("review_id") REFERENCES "public"."insurer_claim_reviews"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A claim is in at most one live batch; cancelling a batch soft-deletes its
-- items, which frees the claim for the next one.
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_batch_items_review_idx" ON "insurer_batch_items" USING btree ("review_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_batch_items_batch_idx" ON "insurer_batch_items" USING btree ("batch_id");
--> statement-breakpoint
ALTER TABLE "insurer_batch_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_batch_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_batch_items" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "insurer_batch_items" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_batch_items" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_batch_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_batch_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_batch_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_batch_items_bump_version BEFORE UPDATE ON "insurer_batch_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "insurer_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"estimate_decision_hours" integer DEFAULT 4 NOT NULL,
	"survey_hours" integer DEFAULT 24 NOT NULL,
	"payment_terms_days" integer DEFAULT 7 NOT NULL,
	CONSTRAINT "insurer_settings_hours_check" CHECK ("estimate_decision_hours" BETWEEN 1 AND 168 AND "survey_hours" BETWEEN 1 AND 336 AND "payment_terms_days" BETWEEN 0 AND 90)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_settings" ADD CONSTRAINT "insurer_settings_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_settings" ADD CONSTRAINT "insurer_settings_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_settings_partner_idx" ON "insurer_settings" USING btree ("partner_org_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "insurer_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_settings" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_settings_bump_version BEFORE UPDATE ON "insurer_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "insurer_workshop_watch" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"workshop_org_id" varchar(26) NOT NULL,
	"note" varchar(500),
	"review_scheduled_for" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_workshop_watch" ADD CONSTRAINT "insurer_workshop_watch_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_workshop_watch" ADD CONSTRAINT "insurer_workshop_watch_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_workshop_watch" ADD CONSTRAINT "insurer_workshop_watch_workshop_org_id_fk"
    FOREIGN KEY ("workshop_org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_workshop_watch_pair_idx" ON "insurer_workshop_watch" USING btree ("partner_org_id","workshop_org_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "insurer_workshop_watch" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_workshop_watch" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_workshop_watch" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_workshop_watch" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_workshop_watch" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_workshop_watch" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_workshop_watch" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_workshop_watch_bump_version BEFORE UPDATE ON "insurer_workshop_watch"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
