-- Document expiry (MM-02) — the dates this workshop was told about, and the
-- alerts raised from them.
--
-- Three tables, and each of them is deliberately smaller than the feature it
-- serves:
--
--   vehicle_documents          a registration, an insurance or a periodic
--                              inspection, with the date it runs out
--   document_expiry_settings   a tenant's lead times, when it has chosen its
--                              own; no row means the contract defaults
--   expiry_alerts              what the daily job raised, one row per subject
--                              per document per lead time
--
-- **The unique index on `expiry_alerts` is the "fires once per threshold"
-- guarantee.** (org, subject kind, subject, document kind, expiry date, lead
-- time) is unique, so a threshold cannot be raised twice for the same document.
-- That covers the four ways a job runs twice — a second sweep on the same day,
-- a retried tick, two servers sharing one database — without any of them
-- needing to know about the others.
--
-- `expiry_date` is part of the key on purpose: a renewed registration gets a
-- new date, and the 60-day alert must be free to fire again for the new one.
-- Keying on the subject alone would silence every alert for a document that
-- was renewed, which is the opposite of what a renewal should do.
--
-- **No legal rule is encoded here.** No CHECK says a document must have a
-- certain span, and no column records what an expired registration permits.
-- `kind` is checked against the names the contract declares because a name the
-- application cannot render is a real defect, but nothing more is asserted
-- about what any of these documents is for. Which authority issues which of
-- them, and what they require, is `docs/gov-access/REGISTER.md` G-03 — open,
-- and unconfirmed with anyone.
--
-- Policies follow 0082 (blanket denial for a customer and for an external
-- caller) rather than 0087's read-permissive shape: none of these three is
-- read by the authorization path, so there is no resolver to blind and no
-- default that could fail open. Every `app_*()` call is a scalar subquery per
-- 0078 / DEF-012, which `tests/rls-initplan.test.ts` enforces.

CREATE TABLE IF NOT EXISTS "vehicle_documents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"vehicle_id" varchar(26) NOT NULL,
	"kind" varchar(32) NOT NULL,
	"reference" varchar(80),
	"issue_date" date,
	"expiry_date" date NOT NULL,
	"notes" text,
	CONSTRAINT "vehicle_documents_kind_check" CHECK ("kind" IN ('registration','insurance','periodic_inspection','driving_licence','iqama'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_documents" ADD CONSTRAINT "vehicle_documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One current document per vehicle per kind. A superseded registration is
-- soft-deleted rather than replaced, so the history of what the car carried is
-- still there; the partial index keeps the live one single either way.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_documents_live_kind_idx" ON "vehicle_documents" USING btree ("org_id","vehicle_id","kind") WHERE "vehicle_documents"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_documents_expiry_idx" ON "vehicle_documents" USING btree ("org_id","expiry_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_documents_org_idx" ON "vehicle_documents" USING btree ("org_id","branch_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "document_expiry_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"lead_times" integer[] DEFAULT '{60,30,7}'::integer[] NOT NULL,
	CONSTRAINT "document_expiry_settings_lead_times_check" CHECK (
		"lead_times" IS NOT NULL
		AND cardinality("lead_times") <= 12
		AND 365 >= ALL ("lead_times")
		AND 0 <= ALL ("lead_times")
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_expiry_settings" ADD CONSTRAINT "document_expiry_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One row per tenant. The absence of a row is a real answer — "this tenant has
-- configured nothing" — and is why the defaults live in the contract rather
-- than being copied into a row on first write.
CREATE UNIQUE INDEX IF NOT EXISTS "document_expiry_settings_org_idx" ON "document_expiry_settings" USING btree ("org_id") WHERE "document_expiry_settings"."deleted_at" is null;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "expiry_alerts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"subject_kind" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"subject_label" varchar(200) NOT NULL,
	"document_id" varchar(26) NOT NULL,
	"kind" varchar(32) NOT NULL,
	"expiry_date" date NOT NULL,
	"threshold_days" integer NOT NULL,
	"days_left_at_fire" integer NOT NULL,
	"severity" varchar(16) NOT NULL,
	"notification_id" varchar(26),
	"acknowledged_at" timestamp with time zone,
	CONSTRAINT "expiry_alerts_subject_kind_check" CHECK ("subject_kind" IN ('vehicle','driver')),
	CONSTRAINT "expiry_alerts_kind_check" CHECK ("kind" IN ('registration','insurance','periodic_inspection','driving_licence','iqama')),
	CONSTRAINT "expiry_alerts_threshold_check" CHECK ("threshold_days" >= 0 AND "threshold_days" <= 365),
	CONSTRAINT "expiry_alerts_severity_check" CHECK ("severity" IN ('info','warning','critical'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "expiry_alerts" ADD CONSTRAINT "expiry_alerts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The fires-once guarantee. Deliberately NOT partial on `deleted_at`: an alert
-- that was acknowledged and later archived must still block a re-raise for the
-- same document at the same lead time.
CREATE UNIQUE INDEX IF NOT EXISTS "expiry_alerts_once_idx" ON "expiry_alerts" USING btree ("org_id","subject_kind","subject_id","kind","expiry_date","threshold_days");
--> statement-breakpoint
-- The outstanding list is org + unacknowledged, soonest expiry first.
CREATE INDEX IF NOT EXISTS "expiry_alerts_outstanding_idx" ON "expiry_alerts" USING btree ("org_id","expiry_date") WHERE "expiry_alerts"."acknowledged_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expiry_alerts_org_idx" ON "expiry_alerts" USING btree ("org_id","branch_id");
--> statement-breakpoint

-- Row-level security. Tenant isolation permissive, branch narrowing and both
-- narrow scopes restrictive — the three policies 0037 established, plus the
-- `r_external` denial `tests/portal-supplier.test.ts` requires of every
-- RLS-enabled table. A customer (`self`) and an unauthenticated intake caller
-- (`external`) read no document, no lead-time setting and no alert.
ALTER TABLE "vehicle_documents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_documents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_documents" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_documents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vehicle_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

ALTER TABLE "document_expiry_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_expiry_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "document_expiry_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "document_expiry_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "document_expiry_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "document_expiry_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

ALTER TABLE "expiry_alerts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "expiry_alerts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "expiry_alerts" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "expiry_alerts" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "expiry_alerts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "expiry_alerts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER vehicle_documents_bump_version BEFORE UPDATE ON "vehicle_documents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER document_expiry_settings_bump_version BEFORE UPDATE ON "document_expiry_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER expiry_alerts_bump_version BEFORE UPDATE ON "expiry_alerts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();