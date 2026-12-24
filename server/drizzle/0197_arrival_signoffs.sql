-- 0197 — the customer's signature on the car's condition at arrival (BOARD-005).
--
-- The check-in board has the customer sign for the condition the car was left
-- in. Delivery has had a signature since 0019; arrival had none, so a dispute
-- about a scratch or a missing key had only the workshop's word on one side.
--
-- One live row per job card, inserted in the same transaction as the
-- `checkin → inspection` move (`modules/workshop/workshop.service.ts`), so a
-- refused check-in leaves no signature and a completed one never loses it.
--
--   - `condition` is a copy of what the card said when it was signed: the
--     odometer, fuel, belongings, reported issues, damage marks and photo
--     count. The card can be corrected afterwards; what was agreed cannot.
--   - `signature_svg_path` is the drawing as the shared pad emits it, the same
--     artefact `approval_evidence` keeps, rather than an uploaded image: it
--     travels in the check-in request itself. Null only after the customer's
--     personal data is erased (`arrival_signature`), which also overwrites
--     `signed_by_name`; the row and its condition stay as the work's record.
--
-- No route updates or deletes a row. It is not under the append-only trigger
-- because the erasure above has to reach it.
--
-- RLS follows `delivery_signoffs` (0019, in the scalar-subquery form of 0078):
-- tenant, branch, and own/assigned/self narrowed through `job_cards`' own
-- policies, so a customer reads the signature on their own car alone. Suppliers
-- (`external`) read none.

CREATE TABLE "arrival_signoffs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"signed_by_name" varchar(200) NOT NULL,
	"signature_svg_path" text,
	"agreed_at" timestamp with time zone NOT NULL,
	"condition" jsonb NOT NULL,
	CONSTRAINT "arrival_signoffs_condition_object" CHECK (jsonb_typeof("condition") = 'object'),
	CONSTRAINT "arrival_signoffs_signature_length" CHECK (char_length("signature_svg_path") <= 40000)
);
--> statement-breakpoint
ALTER TABLE "arrival_signoffs" ADD CONSTRAINT "arrival_signoffs_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "arrival_signoffs" ADD CONSTRAINT "arrival_signoffs_job_card_fk"
  FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "arrival_signoffs_job_idx" ON "arrival_signoffs" ("org_id","job_card_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "arrival_signoffs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "arrival_signoffs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "arrival_signoffs" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "arrival_signoffs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_own ON "arrival_signoffs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_self ON "arrival_signoffs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_external ON "arrival_signoffs" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER arrival_signoffs_bump_version BEFORE UPDATE ON "arrival_signoffs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
