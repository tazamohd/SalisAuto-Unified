-- A fleet manager's decision on an estimate over the fleet's auto-approval
-- limit: approve, decline, or a question for the workshop.
--
-- The decision is the CUSTOMER's side of an estimate. It deliberately does not
-- touch `estimates.status`: `approved` means the shop authorised the spend,
-- which `POST /estimates/:id/approve` gates on the role's ceiling and
-- segregation of duties (see the header of routes/estimate-otp.ts). The fleet
-- saying yes is a fact beside that decision, not a substitute for it.
--
-- Replay safety is the schema's job, not the route's: one FINAL decision
-- (`approved` or `declined`) per estimate, by a partial unique index. A second
-- approve or decline loses the race at the index, whatever the two requests
-- did before it. `question` rows are unlimited and never final.
--
-- `total_halalas` snapshots the estimate total at decision time so the month's
-- budget arithmetic does not move if the estimate is later revised.
--
-- Row security, the style of 0157/0158 (0085/0086 discipline): ENABLE + FORCE,
-- `p_tenant` permissive, `r_branch` restrictive, every `app_*()` a scalar
-- subquery. Unlike those tables `r_self` is not a blanket denial: a fleet
-- manager is a self-scoped login and sees exactly their own fleet's rows
-- (`fleet_id = app_fleet()`, defined in 0162). A self login with no fleet
-- context has `app_fleet()` NULL, which matches nothing. `r_external` denies
-- supplier logins outright.

CREATE TABLE IF NOT EXISTS "fleet_estimate_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"estimate_id" varchar(26) NOT NULL,
	"decision" varchar(12) NOT NULL,
	"note" text,
	"total_halalas" bigint NOT NULL,
	"decided_by" varchar(26) NOT NULL,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fleet_estimate_decisions_decision_check"
	  CHECK ("decision" IN ('approved','declined','question')),
	CONSTRAINT "fleet_estimate_decisions_total_check"
	  CHECK ("total_halalas" >= 0),
	-- A question says what it asks.
	CONSTRAINT "fleet_estimate_decisions_question_note_check"
	  CHECK ("decision" <> 'question' OR length(btrim(coalesce("note", ''))) > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_decisions" ADD CONSTRAINT "fleet_estimate_decisions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_decisions" ADD CONSTRAINT "fleet_estimate_decisions_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_decisions" ADD CONSTRAINT "fleet_estimate_decisions_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_estimate_decisions_final_idx"
  ON "fleet_estimate_decisions" ("org_id","estimate_id")
  WHERE decision in ('approved','declined');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_estimate_decisions_fleet_idx"
  ON "fleet_estimate_decisions" ("org_id","fleet_id","decided_at");
--> statement-breakpoint
CREATE TRIGGER fleet_estimate_decisions_bump_version BEFORE UPDATE ON "fleet_estimate_decisions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "fleet_estimate_decisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_estimate_decisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_estimate_decisions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_estimate_decisions" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fleet_estimate_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR fleet_id = (SELECT app_fleet()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR fleet_id = (SELECT app_fleet()));
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_estimate_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
