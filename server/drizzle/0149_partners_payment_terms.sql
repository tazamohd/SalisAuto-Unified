-- Finance F1-05 — partners and payment terms.
--
-- Until now a counterparty was either a `customers` row (sales) or a
-- `suppliers` row (purchases), and neither carried what accounting needs: a
-- VAT or commercial registration number, a National Address, a receivable or
-- payable account of its own, payment terms, a credit limit. Odoo keeps every
-- counterparty in one table (`res.partner`) and the due-date rules in
-- `account.payment.term`. This migration adds both and maps every existing
-- customer and supplier onto exactly one partner.
--
-- What this adds:
--   * `payment_terms` — Odoo's `account.payment.term`, org-level
--     (`branch_id IS NULL` CHECK): bilingual name, `lines` as a JSON array of
--     `{ valueType: balance | percent | fixed, valueHalalas?, percent?, days,
--     endOfMonth }` (the contract's `paymentTermLines` validates the shape;
--     the CHECK here only insists on an array), `active`, `odoo_external_id`.
--     Names are unique per organization among live rows.
--   * `partners` — Odoo's `res.partner`, org-level like Odoo's (a partner is
--     the company's, not one branch's): `kind` (customer / vendor / both),
--     identification (VAT, CR, e-mail, phone, website, language and the Saudi
--     National Address as structured, bilingual columns), customer accounting
--     (`customer_kind`, a receivable account override, credit limit, payment
--     term) and vendor accounting (a payable account override, a supplier
--     payment term, bank and IBAN, Odoo's customer / supplier ranks). Every
--     reference is a same-org composite foreign key in the
--     `journal_lines_account_fk` shape (0141): `(org_id, customer_id) →
--     customers`, `(org_id, supplier_id) → suppliers`, the two account
--     overrides → `chart_of_accounts`, the two terms → `payment_terms`.
--     `customer_id` and `supplier_id` are each unique per organization where
--     set, so a customer or supplier maps to at most one partner.
--   * The backfill: one partner per `customers` row and per `suppliers` row
--     (a soft-deleted one gets an archived partner, `active = false`, so a
--     legacy ledger line that names it still resolves to a name).
--   * Sync triggers: AFTER INSERT on `customers` / `suppliers` creates the
--     partner; AFTER UPDATE of the mirrored columns copies name, phone,
--     e-mail (and the supplier's Arabic name) and the soft delete
--     (`active = deleted_at IS NULL`) onto it. Both are upserts on
--     `(org_id, customer_id)` / `(org_id, supplier_id)`, so a replay or a row
--     whose partner went missing heals rather than fails. Neither table has a
--     VAT column today, so there is no VAT to mirror; the partner's VAT number
--     is the partner's own.
--
-- `journal_entries.partner_id` and `journal_lines.partner_id` are NOT
-- rewritten and get no foreign key: F1-04 stored the `customers` / `suppliers`
-- id there, posted rows refuse UPDATE (0106), and a foreign key to `partners`
-- would not validate against those ids. Readers resolve a stored id through
-- `partners.id`, else `partners.customer_id`, else `partners.supplier_id`
-- (the journal-entries presenter does); postings from F1-05 on write the
-- partner's own id.
--
-- The backfill runs under the platform scope. FORCE RLS applies to the
-- migrator (the migration owner is not a superuser, see 0029, 0034 and 0146):
-- without a scope the SELECT over `customers` / `suppliers` would see no row
-- on a populated database and "succeed" having mapped nothing. The scope is
-- raised for the backfill only and reset straight after, as 0034 and 0146 do.
--
-- The triggers run with the caller's RLS context, which already admits its
-- organization's rows: a staff caller (any scope but `self` / `external`)
-- sees and writes the org-level partner; the auth plane runs as `platform`.
-- A customer editing their own phone in the portal (`self`) reaches their own
-- partner through `r_self`, which admits the partner whose `customer_id` is
-- `app_customer()` — the same row the `customers` policy already admits.
--
-- RLS is the 0147 set in the InitPlan-safe form (`tests/rls-initplan.test.ts`):
-- `p_tenant` permissive; `r_branch`, `r_self`, `r_external` restrictive. Both
-- tables are org-level, so `r_branch` admits every branch to them (Odoo's
-- partners and terms are company-wide). Grants come from the schema's default
-- privileges, as for every table since 0001.
--
-- Every function pins `search_path = pg_catalog` and schema-qualifies what it
-- calls.
--
-- Down: additive only. Drop the triggers `customers_partner_sync_insert`,
-- `customers_partner_sync_update`, `suppliers_partner_sync_insert`,
-- `suppliers_partner_sync_update`, the functions
-- `partners_sync_from_customer`, `partners_sync_from_supplier` and
-- `mint_ulid`, then the tables `partners` and `payment_terms` (their
-- policies, indexes and the bump_version triggers go with them).

-- ──────────────────────────────────────────── a ULID minted inside the database
-- The sync triggers create a partner from SQL, so they need an id of the shape
-- every reader expects: 26 characters of Crockford base32, the 48-bit
-- millisecond timestamp first (0109 used the same construction as a pg_temp
-- helper for its one-off backfill).
CREATE OR REPLACE FUNCTION public.mint_ulid() RETURNS varchar
  LANGUAGE plpgsql VOLATILE
  SET search_path = pg_catalog
AS $$
DECLARE
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  ts bigint := pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) * 1000)::bigint;
  tsrev text := '';
  rnd text := '';
  i int;
BEGIN
  FOR i IN 1..10 LOOP
    tsrev := tsrev || pg_catalog.substr(alphabet, (ts % 32)::int + 1, 1);
    ts := ts / 32;
  END LOOP;
  FOR i IN 1..16 LOOP
    rnd := rnd || pg_catalog.substr(alphabet, pg_catalog.floor(pg_catalog.random() * 32)::int + 1, 1);
  END LOOP;
  RETURN pg_catalog.reverse(tsrev) || rnd;
END;
$$;
--> statement-breakpoint

-- ───────────────────────────────────────────── payment_terms: account.payment.term
CREATE TABLE IF NOT EXISTS "payment_terms" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"lines" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"odoo_external_id" varchar(128)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_terms" ADD CONSTRAINT "payment_terms_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_terms" ADD CONSTRAINT "payment_terms_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "payment_terms" ADD CONSTRAINT "payment_terms_lines_array" CHECK (jsonb_typeof("lines") = 'array');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_terms_org_name_idx" ON "payment_terms" USING btree ("org_id","name") WHERE "payment_terms"."deleted_at" is null;
--> statement-breakpoint
-- Legal composite FK target for the partners' term references (ADR-009).
CREATE UNIQUE INDEX IF NOT EXISTS "payment_terms_org_id_key" ON "payment_terms" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "payment_terms" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_terms" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "payment_terms" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "payment_terms" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "payment_terms" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "payment_terms" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER payment_terms_bump_version BEFORE UPDATE ON "payment_terms"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ───────────────────────────────────────────────────────── partners: res.partner
CREATE TABLE IF NOT EXISTS "partners" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"kind" varchar(16) NOT NULL,
	"is_company" boolean DEFAULT false NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"ref" varchar(32),
	"active" boolean DEFAULT true NOT NULL,
	"odoo_external_id" varchar(128),
	"customer_id" varchar(26),
	"supplier_id" varchar(26),
	"vat_number" varchar(15),
	"cr_number" varchar(10),
	"email" varchar(254),
	"phone" varchar(32),
	"website" varchar(254),
	"lang" varchar(2),
	"building_number" varchar(4),
	"street" varchar(200),
	"street_ar" varchar(200),
	"district" varchar(200),
	"district_ar" varchar(200),
	"city" varchar(200),
	"city_ar" varchar(200),
	"postal_code" varchar(5),
	"additional_number" varchar(4),
	"unit_number" varchar(16),
	"short_address" varchar(8),
	"customer_kind" varchar(16) DEFAULT 'individual' NOT NULL,
	"receivable_account_id" varchar(26),
	"credit_limit_halalas" bigint,
	"payment_term_id" varchar(26),
	"payable_account_id" varchar(26),
	"supplier_payment_term_id" varchar(26),
	"bank_name" varchar(200),
	"iban" varchar(24),
	"customer_rank" integer DEFAULT 0 NOT NULL,
	"supplier_rank" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_org_level" CHECK (branch_id IS NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_kind_check" CHECK ("kind" IN ('customer','vendor','both'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_lang_check" CHECK ("lang" IS NULL OR "lang" IN ('ar','en'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_customer_kind_check"
    CHECK ("customer_kind" IN ('individual','corporate','insurer','fleet'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A credit limit is a ceiling in halalas; NULL means none is set.
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_credit_limit_nonneg"
    CHECK ("credit_limit_halalas" IS NULL OR "credit_limit_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_ranks_nonneg"
    CHECK ("customer_rank" >= 0 AND "supplier_rank" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_supplier_fk"
    FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."suppliers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_receivable_account_fk"
    FOREIGN KEY ("org_id","receivable_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_payable_account_fk"
    FOREIGN KEY ("org_id","payable_account_id") REFERENCES "public"."chart_of_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_payment_term_fk"
    FOREIGN KEY ("org_id","payment_term_id") REFERENCES "public"."payment_terms"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partners" ADD CONSTRAINT "partners_supplier_payment_term_fk"
    FOREIGN KEY ("org_id","supplier_payment_term_id") REFERENCES "public"."payment_terms"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partners_org_id_key" ON "partners" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partners_org_customer_idx" ON "partners" USING btree ("org_id","customer_id") WHERE "partners"."customer_id" is not null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partners_org_supplier_idx" ON "partners" USING btree ("org_id","supplier_id") WHERE "partners"."supplier_id" is not null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partners_org_ref_idx" ON "partners" USING btree ("org_id","ref") WHERE "partners"."ref" is not null and "partners"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partners_org_kind_idx" ON "partners" USING btree ("org_id","kind");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partners_org_vat_idx" ON "partners" USING btree ("org_id","vat_number");
--> statement-breakpoint
ALTER TABLE "partners" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partners" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partners" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "partners" AS RESTRICTIVE FOR ALL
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
-- A self-scoped principal (a customer in the portal) reaches only the partner
-- of its own customer row, as `customers`' own self policy admits only that row.
CREATE POLICY r_self ON "partners" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));
--> statement-breakpoint
CREATE POLICY r_external ON "partners" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER partners_bump_version BEFORE UPDATE ON "partners"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─────────────────────────────────────────── backfill, under the platform scope
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
INSERT INTO "partners" (
  "id","org_id","branch_id","created_at","updated_at","created_by","updated_by","version",
  "kind","is_company","name","phone","email","active","customer_id","customer_kind","customer_rank"
)
SELECT
  public.mint_ulid(), c."org_id", NULL, now(), now(), c."created_by", c."updated_by", 1,
  'customer', c."type" = 'fleet', c."name", c."phone", c."email", c."deleted_at" IS NULL, c."id",
  CASE WHEN c."type" = 'fleet' THEN 'fleet' ELSE 'individual' END, 1
FROM "customers" c
ON CONFLICT ("org_id","customer_id") WHERE "customer_id" IS NOT NULL DO NOTHING;
--> statement-breakpoint
INSERT INTO "partners" (
  "id","org_id","branch_id","created_at","updated_at","created_by","updated_by","version",
  "kind","is_company","name","name_ar","phone","email","active","supplier_id","supplier_rank"
)
SELECT
  public.mint_ulid(), s."org_id", NULL, now(), now(), s."created_by", s."updated_by", 1,
  'vendor', true, s."name", s."name_ar", s."contact_phone", s."contact_email", s."deleted_at" IS NULL, s."id", 1
FROM "suppliers" s
ON CONFLICT ("org_id","supplier_id") WHERE "supplier_id" IS NOT NULL DO NOTHING;
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
--> statement-breakpoint

-- ──────────────────────────────────── sync: customers / suppliers → their partner
-- Insert and update share one function per table: an upsert keyed on the
-- back-reference, so the partner exists after either. The UPDATE triggers fire
-- only when a mirrored column moved (not on every spend or visit counter).
CREATE OR REPLACE FUNCTION public.partners_sync_from_customer() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  INSERT INTO public.partners (
    id, org_id, branch_id, created_at, updated_at, created_by, updated_by, version,
    kind, is_company, name, phone, email, active, customer_id, customer_kind, customer_rank
  ) VALUES (
    public.mint_ulid(), NEW.org_id, NULL, pg_catalog.now(), pg_catalog.now(), NEW.created_by, NEW.updated_by, 1,
    'customer', NEW.type = 'fleet', NEW.name, NEW.phone, NEW.email, NEW.deleted_at IS NULL, NEW.id,
    CASE WHEN NEW.type = 'fleet' THEN 'fleet' ELSE 'individual' END, 1
  )
  ON CONFLICT (org_id, customer_id) WHERE customer_id IS NOT NULL DO UPDATE SET
    name = EXCLUDED.name,
    phone = EXCLUDED.phone,
    email = EXCLUDED.email,
    active = EXCLUDED.active,
    updated_by = EXCLUDED.updated_by;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.partners_sync_from_supplier() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  INSERT INTO public.partners (
    id, org_id, branch_id, created_at, updated_at, created_by, updated_by, version,
    kind, is_company, name, name_ar, phone, email, active, supplier_id, supplier_rank
  ) VALUES (
    public.mint_ulid(), NEW.org_id, NULL, pg_catalog.now(), pg_catalog.now(), NEW.created_by, NEW.updated_by, 1,
    'vendor', true, NEW.name, NEW.name_ar, NEW.contact_phone, NEW.contact_email, NEW.deleted_at IS NULL, NEW.id, 1
  )
  ON CONFLICT (org_id, supplier_id) WHERE supplier_id IS NOT NULL DO UPDATE SET
    name = EXCLUDED.name,
    name_ar = EXCLUDED.name_ar,
    phone = EXCLUDED.phone,
    email = EXCLUDED.email,
    active = EXCLUDED.active,
    updated_by = EXCLUDED.updated_by;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS customers_partner_sync_insert ON "customers";
--> statement-breakpoint
CREATE TRIGGER customers_partner_sync_insert AFTER INSERT ON "customers"
  FOR EACH ROW EXECUTE FUNCTION public.partners_sync_from_customer();
--> statement-breakpoint
DROP TRIGGER IF EXISTS customers_partner_sync_update ON "customers";
--> statement-breakpoint
CREATE TRIGGER customers_partner_sync_update AFTER UPDATE ON "customers"
  FOR EACH ROW
  WHEN (
    OLD.name IS DISTINCT FROM NEW.name
    OR OLD.phone IS DISTINCT FROM NEW.phone
    OR OLD.email IS DISTINCT FROM NEW.email
    OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at
  )
  EXECUTE FUNCTION public.partners_sync_from_customer();
--> statement-breakpoint
DROP TRIGGER IF EXISTS suppliers_partner_sync_insert ON "suppliers";
--> statement-breakpoint
CREATE TRIGGER suppliers_partner_sync_insert AFTER INSERT ON "suppliers"
  FOR EACH ROW EXECUTE FUNCTION public.partners_sync_from_supplier();
--> statement-breakpoint
DROP TRIGGER IF EXISTS suppliers_partner_sync_update ON "suppliers";
--> statement-breakpoint
CREATE TRIGGER suppliers_partner_sync_update AFTER UPDATE ON "suppliers"
  FOR EACH ROW
  WHEN (
    OLD.name IS DISTINCT FROM NEW.name
    OR OLD.name_ar IS DISTINCT FROM NEW.name_ar
    OR OLD.contact_phone IS DISTINCT FROM NEW.contact_phone
    OR OLD.contact_email IS DISTINCT FROM NEW.contact_email
    OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at
  )
  EXECUTE FUNCTION public.partners_sync_from_supplier();
