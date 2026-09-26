-- Platform administration (BLK-013 pack Q): the SuperAdmin and Organizations
-- screens, served by `src/routes/platform.ts`.
--
-- No new table and no RLS policy change, deliberately:
--
--   * Organization facts live on `organizations`, which already carries FORCE
--     RLS with `p_self` (`app_scope() = 'platform' OR id = app_org()`,
--     0001_rls.sql). A platform principal — `superadmin`, whose scope
--     `principalFromClaims` derives from the role and never reads off a token —
--     already spans every tenant through `withTenant`; a tenant sees only its
--     own row. A second "tenant directory" table would be a copy of this one
--     with a second chance to disagree.
--   * Platform audit rows reuse `audit_log` with `org_id IS NULL`. The existing
--     `p_tenant_read` admits a NULL-org row only under the platform scope
--     (`NULL = app_org()` is never true), and `p_tenant_write`'s WITH CHECK
--     refuses a NULL-org insert from any other transaction, so no tenant role
--     can read or forge one. Append-only immutability (0001, 0011) applies
--     unchanged. `src/audit/platform.ts` explains why the org is NULL rather
--     than the operator's home org or the target org.
--
-- What this adds is the status machinery the suspend/activate actions need.

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status_reason text;
--> statement-breakpoint
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status_changed_at timestamp with time zone;
--> statement-breakpoint
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status_changed_by varchar(26);
--> statement-breakpoint
-- A closed set, matching ORGANIZATION_STATUS_TRANSITIONS in
-- packages/contract/src/entities/organization.ts. Constraint validation reads
-- the heap, not through RLS, so a legacy value fails this migration loudly
-- instead of being silently rewritten; `active` is the column default and
-- `suspended` the only other value any code path has ever written
-- (tests/customer-registration.test.ts).
DO $$ BEGIN
  ALTER TABLE organizations ADD CONSTRAINT organizations_status_check
    CHECK (status IN ('active', 'suspended'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
-- Defence in depth. `p_self` lets a tenant UPDATE its own organization row (no
-- route does today, but the policy allows it), and a tenant that could write
-- its own status could un-suspend itself. The status columns therefore change
-- only under the platform scope — the platform route, the authentication plane,
-- the seed. Every other column (name, VAT number, …) is untouched by this.
CREATE OR REPLACE FUNCTION organizations_status_is_platform_only() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF (NEW.status, NEW.status_reason, NEW.status_changed_at, NEW.status_changed_by)
     IS DISTINCT FROM (OLD.status, OLD.status_reason, OLD.status_changed_at, OLD.status_changed_by)
     AND app_scope() IS DISTINCT FROM 'platform' THEN
    RAISE EXCEPTION 'organizations.status is changed only by the platform'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS organizations_status_platform_only ON organizations;
--> statement-breakpoint
CREATE TRIGGER organizations_status_platform_only BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION organizations_status_is_platform_only();
--> statement-breakpoint
-- The platform audit feed (`GET /platform/audit`) reads only org_id IS NULL
-- rows, newest first. `audit_ts_idx` leads with org_id and serves the tenant
-- feed; this partial index is the platform feed's equivalent and stays tiny,
-- because only platform actions write NULL-org rows.
CREATE INDEX IF NOT EXISTS audit_platform_ts_idx ON audit_log (ts DESC) WHERE org_id IS NULL;
