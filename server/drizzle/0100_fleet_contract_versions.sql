-- Fleet contract extras (MM-06) — the three things a fleet contract file has
-- and a plain `fleets` row cannot hold: a **price list**, a **service
-- promise**, and the **history** of both.
--
-- ── Four tables ──
--
-- `fleet_contract_versions` is one proposed revision of a fleet's contract: the
-- terms it carries, the price list it proposes, the downtime it promises.
-- `fleet_contract_version_tiers` is one band of a version's price list.
-- `fleet_sla_targets` is one repair class's downtime promise on a version.
-- `fleet_contract_version_decisions` is the approval on a version.
--
-- ── The history is immutable, and the database says so ──
--
-- A version is written once. Re-pricing a contract, moving its end date or
-- changing a downtime target is a **new version**, never an edit of the old
-- one — so what was offered, by whom and when, and who approved it, cannot be
-- rewritten after the fact. That is enforced here rather than in the route,
-- because a route is only as strong as the next writer: the statement-level
-- triggers below refuse UPDATE, DELETE and TRUNCATE on all four tables for
-- every role, the table owner included, exactly as `audit_log` does in 0011.
-- A refusal that a caller can tell from a no-op is the point — 0011's note on
-- row-level triggers says why the refusal is raised per statement and not per
-- row.
--
-- The decision is a **separate row** for the same reason. A version's state
-- could have been a `status` column, but writing a verdict means updating the
-- version, and an immutable row cannot carry the one field that is expected to
-- arrive later. So the state is derived: no decision row is a draft, one
-- decision row is approved or rejected. `fleet_contract_version_decisions`
-- takes at most one row per version (a unique index), so a version has one
-- answer and not two.
--
-- ── The price list tiles ──
--
-- A band is half-open — `from_units` inclusive, `to_units` exclusive — so a
-- volume list covers the boundary unit exactly once. A null `to_units` is the
-- open-ended top band, which is a real answer and not the same as zero.
--
-- ── The promise is the contract's word ──
--
-- `repair_class` is `standard` or `major` because that is the vocabulary a
-- fleet contract uses. A job card records a `service` and a `priority`, and
-- neither is a repair class, so nothing here maps a job onto one: a target is
-- measured against the fleet's oldest live job instead, which is a fact the
-- records carry.
--
-- RLS: the same four policies every tenant table carries — `p_tenant`
-- permissive, `r_branch` narrowing, `self` denied (a customer portal shows a
-- customer their own invoices, not a workshop's fleet price list), and
-- `external` denied by default (a supplier reads no fleet contract). The
-- `app_*()` calls are scalar subqueries, the wrapped form 0078 introduced and
-- `tests/rls-initplan.test.ts` requires of every policy written after it.

CREATE TABLE IF NOT EXISTS "fleet_contract_versions" (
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
	"version_no" integer NOT NULL,
	"contract_type" varchar(32),
	"contract_value_halalas" bigint,
	"contract_start_date" date,
	"contract_end_date" date,
	"renewal_date" date,
	"summary" text,
	"proposed_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_fleet_id_fleets_id_fk"
    FOREIGN KEY ("fleet_id") REFERENCES "public"."fleets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A version is numbered from 1 within its fleet, and the number is what the
-- history list shows. A zero or a negative number is not a position in a
-- sequence.
ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_version_no_check" CHECK (
  version_no >= 1
);
--> statement-breakpoint
-- Money is halalas and never negative, like every other money column.
ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_value_check" CHECK (
  contract_value_halalas IS NULL OR contract_value_halalas >= 0
);
--> statement-breakpoint
-- The contract type is the same vocabulary the fleet row uses.
ALTER TABLE "fleet_contract_versions" ADD CONSTRAINT "fleet_contract_versions_contract_type_check" CHECK (
  contract_type IS NULL OR contract_type IN ('standard', 'premium', 'enterprise', 'custom')
);
--> statement-breakpoint
-- One version number per fleet. The unique index is the concurrency guard: two
-- versions proposed at once would both take the next number, and the second
-- one loses here rather than overwriting the first.
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_contract_versions_fleet_no_idx" ON "fleet_contract_versions" ("org_id","fleet_id","version_no");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_contract_versions_fleet_idx" ON "fleet_contract_versions" ("org_id","fleet_id","version_no");
--> statement-breakpoint
ALTER TABLE "fleet_contract_versions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_contract_versions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_contract_versions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_contract_versions" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fleet_contract_versions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_contract_versions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "fleet_contract_version_tiers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"version_id" varchar(26) NOT NULL,
	"code" varchar(40) NOT NULL,
	"label" varchar(120) NOT NULL,
	"basis" varchar(24) NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"from_units" integer,
	"to_units" integer,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_tiers" ADD CONSTRAINT "fleet_contract_version_tiers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_tiers" ADD CONSTRAINT "fleet_contract_version_tiers_version_id_fleet_contract_versions_id_fk"
    FOREIGN KEY ("version_id") REFERENCES "public"."fleet_contract_versions"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The unit is part of the price: a "per hour" band and a "per visit" band with
-- the same halalas are different commitments, so the basis is a closed set.
ALTER TABLE "fleet_contract_version_tiers" ADD CONSTRAINT "fleet_contract_version_tiers_basis_check" CHECK (
  basis IN ('per_visit', 'per_vehicle', 'per_vehicle_month', 'per_hour', 'per_km')
);
--> statement-breakpoint
-- A band ends after it starts, and a band that ends at or before it starts
-- would read as "never applies" — a price list with a hole in it.
ALTER TABLE "fleet_contract_version_tiers" ADD CONSTRAINT "fleet_contract_version_tiers_band_check" CHECK (
  unit_price_halalas >= 0
  AND (from_units IS NULL OR from_units >= 0)
  AND (to_units IS NULL OR to_units >= 1)
  AND (from_units IS NULL OR to_units IS NULL OR to_units > from_units)
);
--> statement-breakpoint
-- Two bands may not share a code within one version: the code is how a screen
-- and an invoice line name a band.
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_contract_version_tiers_version_code_idx" ON "fleet_contract_version_tiers" ("org_id","version_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_contract_version_tiers_version_idx" ON "fleet_contract_version_tiers" ("org_id","version_id","position");
--> statement-breakpoint
ALTER TABLE "fleet_contract_version_tiers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_contract_version_tiers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_contract_version_tiers" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_contract_version_tiers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fleet_contract_version_tiers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_contract_version_tiers" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "fleet_sla_targets" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"version_id" varchar(26) NOT NULL,
	"repair_class" varchar(16) NOT NULL,
	"max_downtime_hours" integer NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_sla_targets" ADD CONSTRAINT "fleet_sla_targets_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_sla_targets" ADD CONSTRAINT "fleet_sla_targets_version_id_fleet_contract_versions_id_fk"
    FOREIGN KEY ("version_id") REFERENCES "public"."fleet_contract_versions"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The contract's own vocabulary for repair classes.
ALTER TABLE "fleet_sla_targets" ADD CONSTRAINT "fleet_sla_targets_repair_class_check" CHECK (
  repair_class IN ('standard', 'major')
);
--> statement-breakpoint
-- A promise of zero hours is not a promise, and a year is already longer than
-- any repair takes.
ALTER TABLE "fleet_sla_targets" ADD CONSTRAINT "fleet_sla_targets_max_downtime_hours_check" CHECK (
  max_downtime_hours BETWEEN 1 AND 8760
);
--> statement-breakpoint
-- One promise per repair class per version.
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_sla_targets_version_class_idx" ON "fleet_sla_targets" ("org_id","version_id","repair_class");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_sla_targets_version_idx" ON "fleet_sla_targets" ("org_id","version_id");
--> statement-breakpoint
ALTER TABLE "fleet_sla_targets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_sla_targets" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_sla_targets" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_sla_targets" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fleet_sla_targets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_sla_targets" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "fleet_contract_version_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"version_id" varchar(26) NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"decision" varchar(16) NOT NULL,
	"reason" text,
	"decided_by" varchar(26),
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_version_id_fleet_contract_versions_id_fk"
    FOREIGN KEY ("version_id") REFERENCES "public"."fleet_contract_versions"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_fleet_id_fleets_id_fk"
    FOREIGN KEY ("fleet_id") REFERENCES "public"."fleets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "fleet_contract_version_decisions" ADD CONSTRAINT "fleet_contract_version_decisions_decision_check" CHECK (
  decision IN ('approved', 'rejected')
);
--> statement-breakpoint
-- A version has one answer. Two decisions on one version would be two answers
-- to one question, and which of them counts would be a question the history
-- must not leave open.
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_contract_version_decisions_version_idx" ON "fleet_contract_version_decisions" ("org_id","version_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_contract_version_decisions_fleet_idx" ON "fleet_contract_version_decisions" ("org_id","fleet_id","decided_at");
--> statement-breakpoint
ALTER TABLE "fleet_contract_version_decisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_contract_version_decisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_contract_version_decisions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_contract_version_decisions" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "fleet_contract_version_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_contract_version_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

-- ── the immutability ──
--
-- One function, four tables. It names the table so the refusal says which
-- one, and it refuses for the table owner too — `FORCE ROW LEVEL SECURITY`
-- already subjects the owner to the policies above, and the same is wanted
-- here.
--
-- The triggers are per statement, not per row, for the reason 0011 gives: a
-- row-level trigger fires once per affected row and not at all when none are
-- affected, so a caller outside the tenant context would see a no-op where a
-- refusal belongs. A statement-level trigger fires either way, so the refusal
-- does not depend on RLS state, on the grant table, or on who is connected.
--
-- TRUNCATE is refused on the same footing: it is neither an UPDATE nor a
-- DELETE, and it removes every row without producing one for a row-level
-- trigger to see. An append-only table that can be emptied in one statement is
-- not append-only.
CREATE OR REPLACE FUNCTION fleet_contract_version_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'fleet contract history is append-only: % on % is not permitted', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER fleet_contract_versions_no_update BEFORE UPDATE ON "fleet_contract_versions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_versions_no_delete BEFORE DELETE ON "fleet_contract_versions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_versions_no_truncate BEFORE TRUNCATE ON "fleet_contract_versions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_tiers_no_update BEFORE UPDATE ON "fleet_contract_version_tiers"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_tiers_no_delete BEFORE DELETE ON "fleet_contract_version_tiers"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_tiers_no_truncate BEFORE TRUNCATE ON "fleet_contract_version_tiers"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_sla_targets_no_update BEFORE UPDATE ON "fleet_sla_targets"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_sla_targets_no_delete BEFORE DELETE ON "fleet_sla_targets"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_sla_targets_no_truncate BEFORE TRUNCATE ON "fleet_sla_targets"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_decisions_no_update BEFORE UPDATE ON "fleet_contract_version_decisions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_decisions_no_delete BEFORE DELETE ON "fleet_contract_version_decisions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
--> statement-breakpoint
CREATE TRIGGER fleet_contract_version_decisions_no_truncate BEFORE TRUNCATE ON "fleet_contract_version_decisions"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_contract_version_is_immutable();
