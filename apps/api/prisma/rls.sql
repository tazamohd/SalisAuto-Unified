-- Row-level security for SALIS AUTO.
--
-- handoff/RBAC.md defines five data scopes: platform, all (org), branch, own
-- and self. The API sets three GUCs per transaction (see src/db/prisma.ts):
--
--   salis.org_id     the tenant
--   salis.branch_id  the signed-in user's branch ('' when org-wide)
--   salis.scope      one of platform | all | branch | own | self | external
--   salis.user_id    the signed-in user
--
-- Enforcing here rather than only in application code means a missing WHERE
-- clause in a handler leaks nothing. handoff/README.md §"Enforce on both
-- sides" — the API re-checks permissions, the database enforces scope.
--
-- FORCE is required because the API connects as the table owner, and owners
-- bypass RLS by default.

CREATE OR REPLACE FUNCTION salis_setting(key text) RETURNS text
  LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting(key, true), '')
$$;

-- A row is visible when the tenant matches, or the caller is platform-scoped.
CREATE OR REPLACE FUNCTION salis_org_visible(row_org_id text) RETURNS boolean
  LANGUAGE sql STABLE AS $$
    SELECT
      salis_setting('salis.scope') = 'platform'
      OR (row_org_id IS NOT NULL AND row_org_id = salis_setting('salis.org_id'))
$$;

-- Branch-scoped roles additionally only see their own branch. A NULL branch on
-- the row means org-wide, which stays visible to everyone in the org.
CREATE OR REPLACE FUNCTION salis_branch_visible(row_branch_id text) RETURNS boolean
  LANGUAGE sql STABLE AS $$
    SELECT
      salis_setting('salis.scope') IS DISTINCT FROM 'branch'
      OR row_branch_id IS NULL
      OR row_branch_id = salis_setting('salis.branch_id')
$$;

DO $$
DECLARE
  -- Tables carrying org_id only.
  org_tables text[] := ARRAY[
    'customers','vehicles','fleets','estimates','invoices','receipts','parts',
    'purchase_orders','suppliers','leads','opportunities','campaigns','segments',
    'crm_tasks','accounts','journal_entries','expenses','notifications','files',
    'approval_requests','diagnostic_sessions','diagnostic_reports','parts_rfqs',
    'parts_orders','support_tickets','subscription_requests','role_permissions',
    'inventory_levels','inventory_movements','technicians','departments',
    'feedback','payments','audit_log','teams','notification_preferences'
  ];
  -- Tables carrying both org_id and branch_id.
  branch_tables text[] := ARRAY['jobs','appointments'];
  t text;
BEGIN
  FOREACH t IN ARRAY org_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS salis_org_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY salis_org_isolation ON %I USING (salis_org_visible("orgId")) WITH CHECK (salis_org_visible("orgId"))',
      t
    );
  END LOOP;

  FOREACH t IN ARRAY branch_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS salis_org_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY salis_org_isolation ON %I USING (salis_org_visible("orgId") AND salis_branch_visible("branchId")) WITH CHECK (salis_org_visible("orgId"))',
      t
    );
  END LOOP;
END $$;

-- Users: an org member sees their colleagues; a `self`-scoped principal
-- (customer, supplier) sees only their own row.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS salis_org_isolation ON users;
CREATE POLICY salis_org_isolation ON users
  USING (
    salis_setting('salis.scope') = 'platform'
    OR (
      salis_setting('salis.scope') IN ('self', 'external')
      AND id = salis_setting('salis.user_id')
    )
    OR ("orgId" IS NOT NULL AND "orgId" = salis_setting('salis.org_id'))
  )
  WITH CHECK (
    salis_setting('salis.scope') = 'platform'
    OR ("orgId" IS NOT NULL AND "orgId" = salis_setting('salis.org_id'))
  );

-- Branches scope on their own id, not a branchId column: a branch-scoped user
-- sees exactly their own branch, everyone else sees the whole org.
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS salis_org_isolation ON branches;
CREATE POLICY salis_org_isolation ON branches
  USING (salis_org_visible("orgId") AND salis_branch_visible(id))
  WITH CHECK (salis_org_visible("orgId"));

-- Organizations: your own tenant, unless you are platform-scoped.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS salis_org_isolation ON organizations;
CREATE POLICY salis_org_isolation ON organizations
  USING (salis_setting('salis.scope') = 'platform' OR id = salis_setting('salis.org_id'))
  WITH CHECK (salis_setting('salis.scope') = 'platform' OR id = salis_setting('salis.org_id'));

-- Child rows reached only through an already-filtered parent (estimate_lines,
-- invoice_lines, job_transitions, mileage_entries, parts_quotes,
-- diagnostic_codes, purchase_order_lines, journal_lines, …) inherit isolation
-- through their FK, so they are deliberately not policied — adding an orgId to
-- each purely for RLS would denormalise the schema without improving the
-- guarantee. They carry no orgId column, which is why they are absent above.

-- Fail loudly if a policied table is missing its anchor column, rather than
-- silently leaving the table unprotected.
DO $$
DECLARE
  t text;
  missing text[] := '{}';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'customers','vehicles','fleets','estimates','invoices','receipts','parts',
    'purchase_orders','suppliers','leads','opportunities','campaigns','segments',
    'crm_tasks','accounts','journal_entries','expenses','notifications','files',
    'approval_requests','diagnostic_sessions','diagnostic_reports','parts_rfqs',
    'parts_orders','support_tickets','subscription_requests','role_permissions',
    'inventory_levels','inventory_movements','technicians','departments',
    'feedback','payments','audit_log','teams','notification_preferences',
    'jobs','appointments','branches'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t AND column_name = 'orgId'
    ) THEN
      missing := missing || t;
    END IF;
  END LOOP;

  IF array_length(missing, 1) > 0 THEN
    RAISE EXCEPTION 'RLS anchor column "orgId" missing on: %', array_to_string(missing, ', ');
  END IF;
END $$;
