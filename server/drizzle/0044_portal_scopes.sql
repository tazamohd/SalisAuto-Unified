-- Portals (BLK-013 wave 2, pack AE). The customer, technician and supplier
-- portals each serve "my own" data, and this migration is what makes "my own"
-- a property of the database rather than of the route that happens to ask.
--
-- Three portal scopes exist (`ROLE_META` in packages/contract/src/rbac.ts):
--
--   self      the customer.   Narrowed since 0014 by `app_customer()`.
--   own       the technician. Narrowed since 0001/0002 by `app_user()`, but
--             only on job_cards / appointments / crm_tasks / user_sessions.
--   external  the supplier.   Narrowed by branch and by nothing else: until
--             now a supplier principal could read every purchase order,
--             requisition and competing network quotation in its branch, and
--             `SupplierPortal.tsx`'s "own-scope filtering is handled
--             server-side" was not true.
--
-- What this migration adds:
--
--   1. `users.supplier_id` — the link from a supplier login to the `suppliers`
--      row it *is*, the counterpart of 0014's `users.customer_id` — and
--      `app_supplier()`, resolved from the caller's own `users` row.
--   2. `r_external`, a RESTRICTIVE policy on every RLS-enabled table,
--      **denying by default**, exactly as 0014's `r_self` does for customers.
--      A table is visible to a supplier only if it is named in the map below.
--   3. `employees.user_id` — the link from a staff login to the HR record it
--      is — and `r_own` on `employees` and `timesheets`, so a technician's
--      time clock reads and writes only their own timesheet rows *without*
--      granting the `hr` module (the Productivity-Tracker decision recorded in
--      app/src/data/generated/rbac.ts). Payroll and leave are denied outright
--      under `own`: nothing a technician does may reach them.
--   4. `portal_contact_prefs` (each portal person's self-editable contact
--      preferences) and `portal_messages` (a customer <-> workshop thread,
--      optionally about a review or a job card), both narrowed per person.
--   5. `org_decisions`: portal principals may read keys in the `portal.`
--      namespace (the service-reminder interval a customer's reminders are
--      derived from) and still nothing else; they may write none.
--
-- The structural tests are `tests/customer-self-scope.test.ts` (every RLS
-- table carries `r_self`) and `tests/portal-supplier.test.ts` (every RLS table
-- carries `r_external`). A table added by a later migration without its own
-- `r_self` / `r_external` policy fails them.

--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "supplier_id" varchar(26);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_supplier_idx" ON "users" USING btree ("org_id","supplier_id");
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "user_id" varchar(26);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employees_user_idx" ON "employees" USING btree ("org_id","user_id");
--> statement-breakpoint
-- A person has at most one HR record per organization. Without this, `r_own`
-- on timesheets would resolve a login to two employees and the time clock
-- would have to guess which one it is clocking.
CREATE UNIQUE INDEX IF NOT EXISTS "employees_org_user_idx" ON "employees" ("org_id","user_id")
  WHERE "user_id" IS NOT NULL AND "deleted_at" IS NULL;

--> statement-breakpoint
-- The time clock records the instant, not only the `HH:MM` label: minutes are
-- derived from the two instants (so a shift over midnight is not negative),
-- and both are stamped by the server on the clock-in / clock-out transition,
-- never accepted as input.
ALTER TABLE "timesheets" ADD COLUMN IF NOT EXISTS "clock_in_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "timesheets" ADD COLUMN IF NOT EXISTS "clock_out_at" timestamp with time zone;
--> statement-breakpoint
-- `open` is the state between clock-in and clock-out. At most one per employee:
-- a second clock-in while one is open is a conflict, not a second shift.
CREATE UNIQUE INDEX IF NOT EXISTS "timesheets_one_open_idx" ON "timesheets" ("org_id","employee_id")
  WHERE "status" = 'open' AND "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_clock_order_ck"
  CHECK ("clock_out_at" IS NULL OR "clock_in_at" IS NULL OR "clock_out_at" >= "clock_in_at");

--> statement-breakpoint
-- The supplier a login is. Resolved from the caller's own `users` row rather
-- than carried as a token claim: a SQL function without SECURITY DEFINER runs
-- under the caller's RLS, so it can only ever read the caller's own row (the
-- `r_external` predicate on `users` below is `id = app_user()`). NULL when the
-- account carries no link, and NULL matches no row — an unlinked supplier sees
-- an empty portal, never a full one. The same shape 0002 used to resolve a
-- technician through `technicians.user_id`.
CREATE OR REPLACE FUNCTION app_supplier() RETURNS text
  LANGUAGE sql STABLE AS
$$ SELECT supplier_id FROM users WHERE id = app_user() AND deleted_at IS NULL LIMIT 1 $$;

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "portal_contact_prefs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"phone" varchar(32),
	"preferred_language" varchar(2),
	"notify_sms" boolean DEFAULT false NOT NULL,
	"notify_email" boolean DEFAULT false NOT NULL,
	"notify_whatsapp" boolean DEFAULT false NOT NULL,
	CONSTRAINT "portal_contact_prefs_language_ck" CHECK ("preferred_language" IS NULL OR "preferred_language" IN ('ar','en'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_contact_prefs" ADD CONSTRAINT "portal_contact_prefs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_contact_prefs" ADD CONSTRAINT "portal_contact_prefs_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "portal_contact_prefs_org_user_idx" ON "portal_contact_prefs" ("org_id","user_id");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "portal_messages" (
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
	"feedback_id" varchar(26),
	"job_card_id" varchar(26),
	"author_kind" varchar(16) NOT NULL,
	"author_user_id" varchar(26) NOT NULL,
	"author_name" varchar(200) NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "portal_messages_author_kind_ck" CHECK ("author_kind" IN ('customer','staff')),
	CONSTRAINT "portal_messages_body_ck" CHECK (length(btrim("body")) > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_feedback_id_customer_feedback_id_fk"
    FOREIGN KEY ("feedback_id") REFERENCES "public"."customer_feedback"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "portal_messages" ADD CONSTRAINT "portal_messages_job_card_id_job_cards_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "portal_messages_customer_idx" ON "portal_messages" ("org_id","customer_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "portal_messages_feedback_idx" ON "portal_messages" ("org_id","feedback_id");

--> statement-breakpoint
-- RLS for the two new tables, written out literally (see 0025).
--
-- portal_contact_prefs: the row is the person's own, under every portal scope.
-- Staff with branch or organization scope see their branch's rows (none reads
-- them yet; the call centre will want a customer's preferred channel).
ALTER TABLE "portal_contact_prefs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "portal_contact_prefs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "portal_contact_prefs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "portal_contact_prefs" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "portal_contact_prefs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_own ON "portal_contact_prefs" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_external ON "portal_contact_prefs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'external' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER portal_contact_prefs_bump_version BEFORE UPDATE ON "portal_contact_prefs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- portal_messages: a customer reads and writes only the thread stamped with
-- their own `customer_id`. The staff reply side is gated on `crm` by the
-- route; a technician (`own`) and a supplier (`external`) are denied outright
-- — a customer's conversation with the service desk is neither of theirs.
ALTER TABLE "portal_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "portal_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "portal_messages" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "portal_messages" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "portal_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self' OR customer_id = app_customer());
--> statement-breakpoint
CREATE POLICY r_own ON "portal_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned'))
  WITH CHECK (app_scope() NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_external ON "portal_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER portal_messages_bump_version BEFORE UPDATE ON "portal_messages"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- The technician's own HR record and own timesheets. `r_own` is RESTRICTIVE,
-- so for every other scope it is `true` and changes nothing; under `own` it
-- narrows `employees` to the caller's own row and `timesheets` to the rows of
-- that employee. The subquery runs under the caller's RLS, so it resolves only
-- through the employee row the caller could already see — their own.
CREATE POLICY r_own ON "employees" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_own ON "timesheets" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('own','assigned')
    OR employee_id IN (SELECT id FROM employees WHERE user_id = app_user())
  )
  WITH CHECK (
    app_scope() NOT IN ('own','assigned')
    OR employee_id IN (SELECT id FROM employees WHERE user_id = app_user())
  );
--> statement-breakpoint
-- Payroll and leave: nothing under `own` reaches them. Serving a technician
-- their own clock rows must not become a path to anybody's pay.
CREATE POLICY r_own ON "payroll_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned'))
  WITH CHECK (app_scope() NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own ON "payroll_lines" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned'))
  WITH CHECK (app_scope() NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own ON "leave_requests" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned'))
  WITH CHECK (app_scope() NOT IN ('own','assigned'));

--> statement-breakpoint
-- org_decisions. 0029 denied both portal scopes outright under the name
-- `r_external`, and carried no `r_self` — which `customer-self-scope.test.ts`
-- (every RLS table carries `r_self`) has flagged since. Restated here as two
-- policies with one change: a portal principal may *read* a key in the
-- `portal.` namespace, because a customer's service reminders are derived from
-- one. Writes stay denied to both: `WITH CHECK` is unchanged, and a separate
-- restrictive DELETE policy keeps a `portal.` row from being deleted through
-- the `USING` leg. `IF EXISTS` because another pack may restate `r_self` here.
DROP POLICY IF EXISTS r_external ON "org_decisions";
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "org_decisions";
--> statement-breakpoint
DROP POLICY IF EXISTS r_portal_delete ON "org_decisions";
--> statement-breakpoint
CREATE POLICY r_self ON "org_decisions" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR key LIKE 'portal.%')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "org_decisions" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR key LIKE 'portal.%')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_portal_delete ON "org_decisions" AS RESTRICTIVE FOR DELETE
  USING (app_scope() NOT IN ('self','external'));

--> statement-breakpoint
-- `r_external`, deny by default, on every other RLS-enabled table.
DO $$
DECLARE
  -- What a supplier may reach, and how the row is tied to them. The network
  -- tables narrow through the supplier's own directory entry: a request is
  -- visible when it is addressed to them or broadcast to the whole network
  -- (an outgoing request naming no member), a quotation or an order only when
  -- it is theirs — never a competitor's price. A purchase order is theirs once
  -- it has been sent to them: a `draft` or merely `approved` order is still the
  -- workshop's internal paperwork. The subqueries run under the
  -- caller's own RLS, so `parts_network_members` resolves to the supplier's own
  -- entry and `purchase_orders` to its own orders.
  external_predicates jsonb := '{
    "users":                    "id = app_user()",
    "user_sessions":            "user_id = app_user()",
    "suppliers":                "id = app_supplier()",
    "purchase_orders":          "supplier_id = app_supplier() AND status IN (''sent'',''receiving'',''received'',''closed'')",
    "purchase_order_lines":     "purchase_order_id IN (SELECT id FROM purchase_orders)",
    "parts_network_members":    "supplier_id = app_supplier()",
    "parts_network_requests":   "member_id IN (SELECT id FROM parts_network_members) OR (direction = ''outgoing'' AND member_id IS NULL)",
    "parts_network_quotations": "member_id IN (SELECT id FROM parts_network_members)",
    "parts_network_orders":     "member_id IN (SELECT id FROM parts_network_members)"
  }'::jsonb;
  -- The same plumbing 0014 exempted from `r_self`: the audit row and the
  -- idempotency record a supplier's own quotation writes, and the organization
  -- row the request path reads back.
  plumbing text[] := ARRAY['audit_log','idempotency_keys','organizations'];
  t text;
  predicate text;
BEGIN
  FOR t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relrowsecurity
       AND c.relkind = 'r'
       AND n.nspname = current_schema()
       AND NOT (c.relname = ANY (plumbing))
       AND NOT EXISTS (
         SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'r_external')
     ORDER BY c.relname
  LOOP
    predicate := format('app_scope() <> %L OR (%s)', 'external',
                        coalesce(external_predicates ->> t, 'false'));
    EXECUTE format(
      'CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL USING (%s) WITH CHECK (%s)',
      t, predicate, predicate);
  END LOOP;
END $$;
