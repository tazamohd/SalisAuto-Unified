-- ZATCA Phase 2 (Z2, Z3): the signed document on the row, the chain position
-- (ICV) beside the hash chain, per-org EGS units (CSIDs), and a durable
-- submission queue for clearance and reporting.
-- Design: docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md.
--
-- 1. THE CHAIN, MIGRATED FORWARD, NOT REWRITTEN.
--    Every invoice issued before this migration carries a "v1" hash_self:
--    sha256-hex over `hash_prev|id|code|customer_name|total|tax`. Those rows
--    are immutable tax documents and are left exactly as they are; they get
--    `hash_scheme = 'v1'` so a verifier knows which recipe re-derives them,
--    and an `icv` — their position in the org's chain, in the order the
--    chain was built (issued_at, then id). `document_sequences` INV-CHAIN
--    `last_value` already counts them (0029's resync), so the next ICV the
--    head hands out continues this numbering with no gap and no overlap.
--    A document signed under Phase 2 has `hash_scheme = 'zatca'`: hash_self
--    is the base64 ZATCA invoice hash, and its PIH is the previous
--    document's hash_self — when that previous document is a v1 invoice, the
--    same 32 digest bytes re-encoded from hex to base64 (`chain.ts`
--    `pihOf`). So the first Phase-2 document is cryptographically bound to
--    the last v1 invoice, and a verifier walks one unbroken chain across the
--    change of recipe.
--
-- 2. CREDIT NOTES JOIN THE CHAIN under Phase 2. ZATCA numbers every document
--    an EGS unit signs — invoices, credit and debit notes — in one ICV/PIH
--    sequence, so an onboarded org's credit note takes the same INV-CHAIN
--    head (0029 left `credit_notes.hash_prev/hash_self` reserved for exactly
--    this decision). A not-yet-onboarded org's credit notes stay outside the
--    chain as before. ICVs are unique per org within each table; across the
--    two tables uniqueness is guaranteed by the one locked head that
--    allocates them.
--
-- 3. `invoices.status` widens to varchar(20) for `pending_clearance`. The new
--    payment-lifecycle states (`pending_clearance`, `rejected`) and the
--    authority's own states (`zatca_status`) are declared in the contract's
--    transition tables (entities/invoice.ts).
--
-- 4. SECRETS. `zatca_egs_units` holds the EGS private key and the CSID
--    secrets only as AES-256-GCM ciphertext (`*_sealed`), bound to the org
--    and the column's purpose; the key-encryption key is an environment
--    secret and never touches the database. Certificates and the
--    binarySecurityToken are not secret (the certificate is embedded in every
--    signed invoice).

ALTER TABLE "invoices" ALTER COLUMN "status" TYPE varchar(20);
--> statement-breakpoint
ALTER TABLE "invoices"
  ADD COLUMN IF NOT EXISTS "hash_scheme" varchar(8),
  ADD COLUMN IF NOT EXISTS "icv" bigint,
  ADD COLUMN IF NOT EXISTS "zatca_status" varchar(20),
  ADD COLUMN IF NOT EXISTS "zatca_profile" varchar(10),
  ADD COLUMN IF NOT EXISTS "zatca_uuid" varchar(36),
  ADD COLUMN IF NOT EXISTS "signed_xml" text,
  ADD COLUMN IF NOT EXISTS "cleared_xml" text,
  ADD COLUMN IF NOT EXISTS "zatca_messages" jsonb,
  ADD COLUMN IF NOT EXISTS "zatca_settled_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "buyer_address" jsonb;
--> statement-breakpoint
ALTER TABLE "credit_notes"
  ADD COLUMN IF NOT EXISTS "qr_code" text,
  ADD COLUMN IF NOT EXISTS "hash_scheme" varchar(8),
  ADD COLUMN IF NOT EXISTS "icv" bigint,
  ADD COLUMN IF NOT EXISTS "zatca_status" varchar(20),
  ADD COLUMN IF NOT EXISTS "zatca_profile" varchar(10),
  ADD COLUMN IF NOT EXISTS "zatca_uuid" varchar(36),
  ADD COLUMN IF NOT EXISTS "signed_xml" text,
  ADD COLUMN IF NOT EXISTS "cleared_xml" text,
  ADD COLUMN IF NOT EXISTS "zatca_messages" jsonb,
  ADD COLUMN IF NOT EXISTS "zatca_settled_at" timestamp with time zone;
--> statement-breakpoint
-- The backfill reads and writes every tenant's invoices, so it needs the
-- platform scope under FORCE RLS (0029's discipline), reset afterwards.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
-- `invoices_bump_version` would bump every legacy row's version for a column
-- that is metadata about the row, not an edit to it; the backfill is the one
-- write that should not look like one.
ALTER TABLE "invoices" DISABLE TRIGGER USER;
--> statement-breakpoint
-- Chain order is the hash linkage itself, not the clock: `depth` walks
-- hash_prev → hash_self from each org's genesis (hash_prev IS NULL). issued_at
-- is a JS clock read on whichever instance served the request, so two
-- neighbours can be out of order by it; the linkage cannot. issued_at (then
-- id) only breaks ties — siblings at a pre-0029 fork, which share a depth —
-- and orders rows whose parent is missing, which go last. A depth cap stops a
-- (theoretically impossible) hash cycle from recursing for ever.
WITH RECURSIVE walk AS (
  SELECT id, org_id, hash_self, 1 AS depth
    FROM "invoices"
   WHERE hash_self IS NOT NULL AND hash_prev IS NULL
  UNION ALL
  SELECT child.id, child.org_id, child.hash_self, walk.depth + 1
    FROM "invoices" AS child
    JOIN walk ON child.org_id = walk.org_id AND child.hash_prev = walk.hash_self
   WHERE child.hash_self IS NOT NULL AND walk.depth < 10000000
),
first_seen AS (
  SELECT id, min(depth) AS depth FROM walk GROUP BY id
),
ordered AS (
  SELECT i.id,
         row_number() OVER (
           PARTITION BY i.org_id
           ORDER BY f.depth NULLS LAST, i.issued_at NULLS LAST, i.id
         ) AS position
    FROM "invoices" AS i
    LEFT JOIN first_seen AS f ON f.id = i.id
   WHERE i.hash_self IS NOT NULL
)
UPDATE "invoices" AS i
   SET "hash_scheme" = 'v1',
       "icv" = ordered.position
  FROM ordered
 WHERE i.id = ordered.id;
--> statement-breakpoint
ALTER TABLE "invoices" ENABLE TRIGGER USER;
--> statement-breakpoint
-- The head must hand out an ICV above every one just assigned, or the next
-- issue collides on invoices_org_icv_idx. 0029's resync set last_value to the
-- count of hashed invoices, which equals max(icv) here; GREATEST keeps it
-- monotonic (the trigger refuses a decrease) and repairs any drift upward.
--
-- And the head's hash must be the chain-order tip. 0029's resync seeded it
-- from the latest issued_at, which under clock skew is not the last link — the
-- next issue would then have forked the chain from an interior invoice. The
-- tip is the row with the highest ICV just assigned (the deepest link).
UPDATE "document_sequences" AS ds
   SET last_value = GREATEST(ds.last_value, tip.icv),
       chain_hash = tip.hash_self,
       updated_at = now()
  FROM (
    SELECT DISTINCT ON (org_id) org_id, icv, hash_self
      FROM "invoices"
     WHERE icv IS NOT NULL
     ORDER BY org_id, icv DESC
  ) AS tip
 WHERE ds.org_id = tip.org_id AND ds.doc_type = 'INV-CHAIN' AND ds.period = 0
   AND (ds.last_value < tip.icv OR ds.chain_hash IS DISTINCT FROM tip.hash_self);
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_hash_scheme_known"
    CHECK (hash_scheme IS NULL OR hash_scheme IN ('v1', 'zatca'));
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_hash_scheme_with_hash"
    CHECK ((hash_scheme IS NULL) = (hash_self IS NULL));
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_icv_positive" CHECK (icv IS NULL OR icv > 0);
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_zatca_status_known"
    CHECK (zatca_status IS NULL OR zatca_status IN
      ('pending_clearance', 'cleared', 'pending_reporting', 'reported', 'rejected'));
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_zatca_profile_known"
    CHECK (zatca_profile IS NULL OR zatca_profile IN ('standard', 'simplified'));
  -- A Phase-2 document is exactly one that was signed: the status, the
  -- scheme, the XML and the UUID arrive together.
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_zatca_signed"
    CHECK ((zatca_status IS NULL) = (signed_xml IS NULL)
       AND (zatca_status IS NULL) = (zatca_uuid IS NULL)
       AND (zatca_status IS NULL OR hash_scheme = 'zatca'));
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_pending_clearance_is_standard"
    CHECK (status NOT IN ('pending_clearance', 'rejected') OR zatca_profile = 'standard');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_hash_scheme_known"
    CHECK (hash_scheme IS NULL OR hash_scheme = 'zatca');
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_icv_positive" CHECK (icv IS NULL OR icv > 0);
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_zatca_status_known"
    CHECK (zatca_status IS NULL OR zatca_status IN
      ('pending_clearance', 'cleared', 'pending_reporting', 'reported', 'rejected'));
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_zatca_profile_known"
    CHECK (zatca_profile IS NULL OR zatca_profile IN ('standard', 'simplified'));
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_zatca_signed"
    CHECK ((zatca_status IS NULL) = (signed_xml IS NULL)
       AND (zatca_status IS NULL) = (zatca_uuid IS NULL)
       AND (zatca_status IS NULL) = (hash_scheme IS NULL)
       AND (hash_scheme IS NULL) = (hash_self IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_org_icv_idx" ON "invoices" ("org_id", "icv") WHERE icv IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_notes_org_icv_idx" ON "credit_notes" ("org_id", "icv") WHERE icv IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_org_zatca_uuid_idx" ON "invoices" ("org_id", "zatca_uuid") WHERE zatca_uuid IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_notes_org_zatca_uuid_idx" ON "credit_notes" ("org_id", "zatca_uuid") WHERE zatca_uuid IS NOT NULL;
--> statement-breakpoint
-- A chained document's place in the chain, and a signed document's content,
-- are immutable once written: nothing — not the application role, not a
-- mistaken UPDATE — may rewrite hash_self, hash_prev, icv, the recipe, the
-- signed XML, its UUID, profile or QR. A trigger, not a REVOKE: migrate.ts
-- re-GRANTs update on every table after each run. The authority's answer
-- (zatca_status, cleared_xml, messages) stays writable: it arrives later.
CREATE OR REPLACE FUNCTION zatca_chained_document_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF OLD.hash_self IS NOT NULL AND (
       NEW.hash_self IS DISTINCT FROM OLD.hash_self
    OR NEW.hash_prev IS DISTINCT FROM OLD.hash_prev
    OR NEW.icv IS DISTINCT FROM OLD.icv
    OR NEW.hash_scheme IS DISTINCT FROM OLD.hash_scheme) THEN
    RAISE EXCEPTION '%: % is chained; its hash, parent, ICV and recipe are immutable', TG_TABLE_NAME, OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.signed_xml IS NOT NULL AND (
       NEW.signed_xml IS DISTINCT FROM OLD.signed_xml
    OR NEW.zatca_uuid IS DISTINCT FROM OLD.zatca_uuid
    OR NEW.zatca_profile IS DISTINCT FROM OLD.zatca_profile
    OR NEW.qr_code IS DISTINCT FROM OLD.qr_code) THEN
    RAISE EXCEPTION '%: % is signed; its document, UUID, profile and QR are immutable', TG_TABLE_NAME, OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoices_zatca_immutable BEFORE UPDATE ON "invoices"
  FOR EACH ROW EXECUTE FUNCTION zatca_chained_document_immutable();
--> statement-breakpoint
CREATE TRIGGER credit_notes_zatca_immutable BEFORE UPDATE ON "credit_notes"
  FOR EACH ROW EXECUTE FUNCTION zatca_chained_document_immutable();
--> statement-breakpoint

-- ------------------------------------------------------------ EGS units
-- One live unit per org: the solution instance ZATCA issued a CSID to. The
-- onboarding moves it csr_generated → compliance_issued → compliance_checked
-- → active; `revoked` retires it (a new unit is onboarded beside it).
CREATE TABLE IF NOT EXISTS "zatca_egs_units" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"status" varchar(20) NOT NULL,
	"environment" varchar(12) NOT NULL,
	"common_name" varchar(200) NOT NULL,
	"egs_serial" varchar(200) NOT NULL,
	"invoice_type" varchar(4) NOT NULL,
	"seller_name" varchar(200) NOT NULL,
	"vat_number" varchar(15) NOT NULL,
	"cr_number" varchar(20) NOT NULL,
	"street" varchar(200) NOT NULL,
	"building_number" varchar(4) NOT NULL,
	"district" varchar(120) NOT NULL,
	"city" varchar(120) NOT NULL,
	"postal_code" varchar(5) NOT NULL,
	"additional_number" varchar(4),
	"private_key_sealed" text NOT NULL,
	"csr" text NOT NULL,
	"compliance_request_id" varchar(64),
	"compliance_token" text,
	"compliance_secret_sealed" text,
	"compliance_checks" jsonb,
	"production_token" text,
	"production_secret_sealed" text,
	"certificate" text,
	"certificate_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "zatca_egs_units_status_known" CHECK (status IN
	  ('csr_generated', 'compliance_issued', 'compliance_checked', 'active', 'revoked')),
	CONSTRAINT "zatca_egs_units_environment_known" CHECK (environment IN
	  ('mock', 'sandbox', 'simulation', 'production')),
	CONSTRAINT "zatca_egs_units_vat_shape" CHECK (vat_number ~ '^3[0-9]{13}3$'),
	CONSTRAINT "zatca_egs_units_building_shape" CHECK (building_number ~ '^[0-9]{4}$'),
	CONSTRAINT "zatca_egs_units_postal_shape" CHECK (postal_code ~ '^[0-9]{5}$'),
	CONSTRAINT "zatca_egs_units_active_has_csid" CHECK (status <> 'active'
	  OR (production_token IS NOT NULL AND production_secret_sealed IS NOT NULL AND certificate IS NOT NULL)),
	CONSTRAINT "zatca_egs_units_secrets_sealed" CHECK (
	  private_key_sealed LIKE 'v1:%'
	  AND (compliance_secret_sealed IS NULL OR compliance_secret_sealed LIKE 'v1:%')
	  AND (production_secret_sealed IS NULL OR production_secret_sealed LIKE 'v1:%'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "zatca_egs_units" ADD CONSTRAINT "zatca_egs_units_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "zatca_egs_units_one_live_idx" ON "zatca_egs_units" ("org_id") WHERE status <> 'revoked';
--> statement-breakpoint
ALTER TABLE "zatca_egs_units" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "zatca_egs_units" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Org-level, like document_sequences: the CSID belongs to the organization,
-- and a branch-narrowed view of it would let a branch sign under nothing.
CREATE POLICY p_tenant ON "zatca_egs_units" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_self ON "zatca_egs_units" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- The sealed key is written once, at CSR generation, and never changed: a
-- new key means a new unit and a new CSID.
CREATE OR REPLACE FUNCTION zatca_egs_units_key_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF NEW.private_key_sealed IS DISTINCT FROM OLD.private_key_sealed
     OR NEW.csr IS DISTINCT FROM OLD.csr
     OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN
    RAISE EXCEPTION 'zatca_egs_units: the key, CSR and owner of a unit are immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'revoked' THEN
    RAISE EXCEPTION 'zatca_egs_units: a revoked unit is final' USING ERRCODE = 'check_violation';
  END IF;
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER zatca_egs_units_key_immutable BEFORE UPDATE ON "zatca_egs_units"
  FOR EACH ROW EXECUTE FUNCTION zatca_egs_units_key_immutable();
--> statement-breakpoint
-- A unit is retired by revoking it, never deleted: its certificate is what
-- every document it signed must still verify against.
CREATE OR REPLACE FUNCTION zatca_egs_units_no_delete() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'zatca_egs_units rows are permanent; revoke a unit instead' USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER zatca_egs_units_no_delete BEFORE DELETE ON "zatca_egs_units"
  FOR EACH ROW EXECUTE FUNCTION zatca_egs_units_no_delete();
--> statement-breakpoint

-- ------------------------------------------------------ submission queue
-- One row per signed document. Clearance (standard, synchronous at issue)
-- and reporting (simplified, within 24h) both go through it, so a failed or
-- unanswered call is retried from durable state instead of being lost with
-- the request that made it.
CREATE TABLE IF NOT EXISTS "zatca_submissions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"document_type" varchar(12) NOT NULL,
	"document_id" varchar(26) NOT NULL,
	-- The unit that signed the document: it is submitted under that unit's
	-- CSID even if another unit has been onboarded since.
	"egs_unit_id" varchar(26) NOT NULL REFERENCES "zatca_egs_units"("id") ON DELETE RESTRICT,
	"mode" varchar(10) NOT NULL,
	"status" varchar(10) NOT NULL DEFAULT 'pending',
	"attempts" integer NOT NULL DEFAULT 0,
	"next_attempt_at" timestamp with time zone NOT NULL DEFAULT now(),
	"deadline_at" timestamp with time zone NOT NULL,
	"last_http_status" integer,
	"last_error" text,
	"response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zatca_submissions_type_known" CHECK (document_type IN ('invoice', 'credit_note')),
	CONSTRAINT "zatca_submissions_mode_known" CHECK (mode IN ('clearance', 'reporting')),
	CONSTRAINT "zatca_submissions_status_known" CHECK (status IN ('pending', 'done', 'rejected')),
	CONSTRAINT "zatca_submissions_attempts_non_negative" CHECK (attempts >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "zatca_submissions" ADD CONSTRAINT "zatca_submissions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "zatca_submissions_document_idx" ON "zatca_submissions" ("org_id", "document_type", "document_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "zatca_submissions_due_idx" ON "zatca_submissions" ("org_id", "next_attempt_at") WHERE status = 'pending';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "zatca_submissions_recent_idx" ON "zatca_submissions" ("org_id", "created_at");
--> statement-breakpoint
ALTER TABLE "zatca_submissions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "zatca_submissions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "zatca_submissions" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_self ON "zatca_submissions" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- A settled submission is history: it may not be reopened or deleted.
CREATE OR REPLACE FUNCTION zatca_submissions_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'zatca_submissions rows are permanent' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status <> 'pending' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'zatca_submissions: a % submission is final', OLD.status USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.document_id IS DISTINCT FROM OLD.document_id OR NEW.org_id IS DISTINCT FROM OLD.org_id
     OR NEW.document_type IS DISTINCT FROM OLD.document_type OR NEW.egs_unit_id IS DISTINCT FROM OLD.egs_unit_id THEN
    RAISE EXCEPTION 'zatca_submissions: a submission may not be re-pointed' USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER zatca_submissions_guard_update BEFORE UPDATE ON "zatca_submissions"
  FOR EACH ROW EXECUTE FUNCTION zatca_submissions_guard();
--> statement-breakpoint
CREATE TRIGGER zatca_submissions_guard_delete BEFORE DELETE ON "zatca_submissions"
  FOR EACH ROW EXECUTE FUNCTION zatca_submissions_guard();
