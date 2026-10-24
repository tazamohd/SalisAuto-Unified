-- Customer part warranties and supplier/OEM warranty claims (GL-07).
--
-- Two new tables and one widened one:
--
--   customer_part_warranties  one row per part fitted on a job card: the part
--                             number as invoiced, the invoice line it was
--                             billed on, the manufacture date, the customer's
--                             warranty window and — optionally, on the same
--                             record — the labour (service) warranty
--   part_warranty_claims      a claim the workshop raises against the part's
--                             supplier or the OEM, with its own lifecycle
--   workshop_photos           gains `part_warranty_id` and two purposes,
--                             `part_new` (the new part before fitting) and
--                             `part_old` (the part that came off)
--
-- **Not `equipment_warranties`.** That table is cover on the shop's own tools
-- (a lift, a scanner); this is the cover the shop gives a customer on a part
-- it fitted to the customer's car. The two have different parties, different
-- lifecycles and different screens, and sharing a table would make every
-- reader of either filter out the other.
--
-- ## The part line
--
-- A row is born `pending` — the part is on the job card but not yet fitted —
-- and is closed once, to `fitted`, by `POST /part-warranties/:id/close`. The
-- close is where the photo rule lives: when the organization has the
-- `partWarrantyPhotosRequired` flag switched on (`feature_flags`, 0089), the
-- route refuses to close a line without at least one `part_new` and one
-- `part_old` photo. The rule is a route rule rather than a trigger on purpose:
-- the flag is the garage's own choice and can be switched on after lines were
-- already fitted without photos, and a trigger would have to decide what those
-- old rows mean. The CHECK below holds the shape that is always true — a
-- fitted line says when and by whom; a pending one says neither.
--
-- `invoice_line_id` is nullable: a part is usually fitted before the invoice
-- is raised, and the line is linked when it exists. `part_number` is stored
-- as text rather than looked up, because the warranty is on the number the
-- customer was billed for, and the catalogue may be renamed later.
--
-- ## Dates
--
-- `date`, not `timestamptz`: a warranty runs to the end of a calendar day in
-- the shop's own zone, and no instant is being recorded. `warranty_end` is
-- inclusive. A labour warranty, when there is one, starts with the part's and
-- may end before or after it — a shop that guarantees its fitting work for 30
-- days on a part with a two-year warranty is the common case — so its end is
-- only checked against the shared start. A manufacture date cannot be after
-- the warranty starts.
--
-- ## Claims
--
-- `draft → submitted → accepted → settled`, with `rejected` and `cancelled`
-- as the other ways out (the contract's `PART_WARRANTY_CLAIM_TRANSITIONS`).
-- Money is integer halalas. `recovered_halalas` is not capped at
-- `claimed_halalas`: a supplier that also pays the labour it caused recovers
-- more than the part was claimed at, and refusing that would lose the record
-- of real money. A claim names either a supplier row or an OEM by name, never
-- neither.
--
-- Policies follow 0103 (blanket denial for a customer and for an external
-- caller). Every `app_*()` call is a scalar subquery per 0078 / DEF-012, which
-- `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "customer_part_warranties" (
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
	"job_card_code" varchar(32) NOT NULL,
	"vehicle_id" varchar(26),
	"vehicle_label" varchar(160) NOT NULL,
	"customer_id" varchar(26),
	"invoice_line_id" varchar(26),
	"part_id" varchar(26),
	"supplier_id" varchar(26),
	"part_number" varchar(64) NOT NULL,
	"part_name" varchar(300) NOT NULL,
	"serial_number" varchar(80),
	"manufacture_date" date,
	"warranty_start" date NOT NULL,
	"warranty_end" date NOT NULL,
	"labour_warranty_end" date,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"fitted_at" timestamp with time zone,
	"fitted_by" varchar(26),
	"notes" text,
	CONSTRAINT "customer_part_warranties_status_check" CHECK ("status" IN ('pending','fitted')),
	CONSTRAINT "customer_part_warranties_fitted_check" CHECK (
		("status" = 'fitted' AND "fitted_at" IS NOT NULL)
		OR ("status" = 'pending' AND "fitted_at" IS NULL AND "fitted_by" IS NULL)
	),
	CONSTRAINT "customer_part_warranties_window_check" CHECK ("warranty_end" >= "warranty_start"),
	CONSTRAINT "customer_part_warranties_labour_check" CHECK ("labour_warranty_end" IS NULL OR "labour_warranty_end" >= "warranty_start"),
	CONSTRAINT "customer_part_warranties_manufacture_check" CHECK ("manufacture_date" IS NULL OR "manufacture_date" <= "warranty_start"),
	CONSTRAINT "customer_part_warranties_part_number_check" CHECK ("part_number" = btrim("part_number") AND length("part_number") > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_part_warranties" ADD CONSTRAINT "customer_part_warranties_invoice_line_id_invoice_lines_id_fk"
    FOREIGN KEY ("invoice_line_id") REFERENCES "public"."invoice_lines"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The vehicle-history read: one vehicle's cover, soonest expiry first.
CREATE INDEX IF NOT EXISTS "customer_part_warranties_vehicle_idx" ON "customer_part_warranties" USING btree ("org_id","vehicle_id","warranty_end");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_part_warranties_job_idx" ON "customer_part_warranties" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_part_warranties_org_idx" ON "customer_part_warranties" USING btree ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "part_warranty_claims" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"claim_number" varchar(32) NOT NULL,
	"part_warranty_id" varchar(26) NOT NULL,
	"claim_against" varchar(16) NOT NULL,
	"supplier_id" varchar(26),
	"oem_name" varchar(200),
	"reason" text NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"claimed_halalas" bigint DEFAULT 0 NOT NULL,
	"recovered_halalas" bigint,
	"settlement_kind" varchar(16),
	"external_reference" varchar(80),
	"decision_notes" text,
	"submitted_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"settled_at" timestamp with time zone,
	CONSTRAINT "part_warranty_claims_against_check" CHECK (
		("claim_against" = 'supplier' AND "supplier_id" IS NOT NULL)
		OR ("claim_against" = 'oem' AND "oem_name" IS NOT NULL AND length(btrim("oem_name")) > 0)
	),
	CONSTRAINT "part_warranty_claims_status_check" CHECK ("status" IN ('draft','submitted','accepted','rejected','settled','cancelled')),
	CONSTRAINT "part_warranty_claims_claimed_check" CHECK ("claimed_halalas" >= 0),
	CONSTRAINT "part_warranty_claims_recovered_check" CHECK ("recovered_halalas" IS NULL OR "recovered_halalas" >= 0),
	CONSTRAINT "part_warranty_claims_settlement_check" CHECK (
		("status" = 'settled' AND "settlement_kind" IN ('replacement','credit','refund') AND "settled_at" IS NOT NULL)
		OR ("status" <> 'settled' AND "settlement_kind" IS NULL AND "settled_at" IS NULL)
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_warranty_claims" ADD CONSTRAINT "part_warranty_claims_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_warranty_claims" ADD CONSTRAINT "part_warranty_claims_part_warranty_id_customer_part_warranties_id_fk"
    FOREIGN KEY ("part_warranty_id") REFERENCES "public"."customer_part_warranties"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_warranty_claims" ADD CONSTRAINT "part_warranty_claims_supplier_id_suppliers_id_fk"
    FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "part_warranty_claims_org_number_idx" ON "part_warranty_claims" USING btree ("org_id","claim_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "part_warranty_claims_warranty_idx" ON "part_warranty_claims" USING btree ("org_id","part_warranty_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "part_warranty_claims_org_idx" ON "part_warranty_claims" USING btree ("org_id","branch_id","status");
--> statement-breakpoint

-- workshop_photos: the part photos. They keep `job_card_id` like a QC photo,
-- so they belong to the job card and travel with it into the vehicle's
-- history; `part_warranty_id` says which part line they evidence.
ALTER TABLE "workshop_photos" ADD COLUMN IF NOT EXISTS "part_warranty_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_part_warranty_id_customer_part_warranties_id_fk"
    FOREIGN KEY ("part_warranty_id") REFERENCES "public"."customer_part_warranties"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "workshop_photos" DROP CONSTRAINT IF EXISTS "workshop_photos_parent_check";
--> statement-breakpoint
ALTER TABLE "workshop_photos" ADD CONSTRAINT "workshop_photos_parent_check" CHECK (
	("purpose" = 'qc' AND "job_card_id" IS NOT NULL AND "part_warranty_id" IS NULL)
	OR ("purpose" = 'walkaround' AND "walkaround_id" IS NOT NULL AND "part_warranty_id" IS NULL)
	OR ("purpose" IN ('part_new','part_old') AND "job_card_id" IS NOT NULL AND "part_warranty_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workshop_photos_part_warranty_idx" ON "workshop_photos" USING btree ("org_id","part_warranty_id");
--> statement-breakpoint

ALTER TABLE "customer_part_warranties" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_part_warranties" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_part_warranties" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_part_warranties" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "customer_part_warranties" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "customer_part_warranties" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

ALTER TABLE "part_warranty_claims" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "part_warranty_claims" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "part_warranty_claims" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "part_warranty_claims" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "part_warranty_claims" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "part_warranty_claims" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER customer_part_warranties_bump_version BEFORE UPDATE ON "customer_part_warranties"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER part_warranty_claims_bump_version BEFORE UPDATE ON "part_warranty_claims"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
