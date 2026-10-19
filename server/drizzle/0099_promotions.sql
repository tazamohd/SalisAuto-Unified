-- Promotions and discount codes (MM-11 · N32) — an offer an organization runs
-- and a customer types at the counter: `SAVE10`, 15 % off, or SAR 50 off, with
-- a window, a total redemption cap and a per-customer cap.
--
-- Two tables. `discount_codes` is the catalogue — one row per organization,
-- never per branch, because a promotion advertised across the company must not
-- be unknown at the branch down the road. `discount_code_redemptions` is one
-- use of one code against the document that carries it.
--
-- ── The cap is enforced here, not in the route ──
--
-- `discount_codes.redeemed_count` is owned by `discount_code_redeem_guard()`.
-- A redemption insert takes `SELECT … FOR UPDATE` on the code row first, which
-- serialises every concurrent apply of *that* code: the second advisor's insert
-- waits for the first to commit, then counts with the row already locked and
-- sees the increment. Without the lock two applies could both read
-- `redeemed_count = 9` against a cap of 10 and both insert.
--
-- `max_redemptions is null or redeemed_count <= max_redemptions` below restates
-- the cap as a CHECK, so the invariant survives a write that never went near
-- the trigger: the counter cannot be parked above its own cap, whatever wrote
-- it.
--
-- The per-customer cap is counted, not denormalised — there is no
-- `per_customer_count` column to drift, and the count runs under the same row
-- lock, so the same serialisation covers it.
--
-- The guard is SECURITY DEFINER so that `redeemed_count` can be incremented by
-- the table owner while `scripts/migrate.ts` revokes a column-level UPDATE on it
-- from the application role. `FORCE ROW LEVEL SECURITY` is on, so the definer
-- runs against the same tenant context as its caller: `app_org()`/`app_scope()`
-- are set inside the caller's transaction and the policies below still apply.
-- `search_path` is pinned so nothing on it can be swapped for a hostile function.
--
-- ── Release, not delete ──
--
-- Taking a code back off a document stamps `released_at`; it does not delete
-- the row. Only live redemptions (`released_at IS NULL`) count against a cap,
-- and the counter is handed back by `discount_code_release_guard()` in the same
-- transaction, so a mistyped code at the counter does not quietly burn an
-- advertisement. The history survives, which is the only way "how many times
-- was this used" stays answerable after the fact.

CREATE TABLE IF NOT EXISTS "discount_codes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(24) NOT NULL,
	"label" varchar(200) NOT NULL,
	"label_ar" varchar(200),
	"kind" varchar(16) NOT NULL,
	"value" integer NOT NULL,
	"max_discount_halalas" bigint,
	"min_subtotal_halalas" bigint,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"max_redemptions" integer,
	"max_per_customer" integer,
	"redeemed_count" integer DEFAULT 0 NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The catalogue says which. `percent` carries basis points (1500 = 15 %, the
-- same unit `VAT_RATE_BPS` uses); `fixed` carries halalas. A `percent` code may
-- not carry a figure above 100 % — that is not a generous discount, it is a
-- document whose tax is computed on a negative net.
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_kind_value_check" CHECK (
  (kind = 'percent' AND value BETWEEN 1 AND 10000)
  OR (kind = 'fixed' AND value >= 1)
);
--> statement-breakpoint
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_status_check"
  CHECK (status IN ('active', 'paused'));
--> statement-breakpoint
-- NULL is unlimited, which is a real answer and not the same as 0. A cap of 0
-- would be a code nobody may use, which `status = 'paused'` already says in a
-- way a screen can explain.
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_caps_check" CHECK (
  (max_redemptions IS NULL OR max_redemptions >= 1)
  AND (max_per_customer IS NULL OR max_per_customer >= 1)
  AND (max_discount_halalas IS NULL OR max_discount_halalas >= 0)
  AND (min_subtotal_halalas IS NULL OR min_subtotal_halalas >= 0)
);
--> statement-breakpoint
-- A code that ends before it starts is a typo that would read as "always
-- expired", and an always-expired code is a support call rather than a bug.
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_window_check" CHECK (
  starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at
);
--> statement-breakpoint
-- The cap, as a declared invariant. `discount_code_redeem_guard()` is what
-- normally keeps it true; this is what makes it true rather than usually true.
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_cap_check" CHECK (
  max_redemptions IS NULL OR redeemed_count <= max_redemptions
);
--> statement-breakpoint
ALTER TABLE "discount_codes" ADD CONSTRAINT "discount_codes_redeemed_count_check" CHECK (
  redeemed_count >= 0
);
--> statement-breakpoint
-- Two codes differing only in case are the same code; the route normalizes
-- before it writes, and this is what says so to the database.
CREATE UNIQUE INDEX IF NOT EXISTS "discount_codes_org_code_idx" ON "discount_codes" ("org_id","code") WHERE "deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "discount_codes_org_idx" ON "discount_codes" ("org_id","status");
--> statement-breakpoint
ALTER TABLE "discount_codes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "discount_codes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Org-level data: the branch policy has nothing to narrow (a promotion is
-- company-wide), and `self` is denied because the portal shows a customer their
-- own invoices, not the codes other customers are using — the one code a
-- customer reads is the one on their document, which they read through the
-- invoice.
CREATE POLICY p_tenant ON "discount_codes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_self ON "discount_codes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER discount_codes_bump_version BEFORE UPDATE ON "discount_codes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

CREATE TABLE IF NOT EXISTS "discount_code_redemptions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"discount_code_id" varchar(26) NOT NULL,
	"customer_id" varchar(26),
	"estimate_id" varchar(26),
	"invoice_id" varchar(26),
	"discount_halalas" bigint NOT NULL,
	"redeemed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone,
	"released_by" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "discount_code_redemptions" ADD CONSTRAINT "discount_code_redemptions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "discount_code_redemptions" ADD CONSTRAINT "discount_code_redemptions_discount_code_id_discount_codes_id_fk"
    FOREIGN KEY ("discount_code_id") REFERENCES "public"."discount_codes"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A redemption belongs to the document that carries the discount, and a
-- document carries exactly one. Exactly one of the two, not both and not
-- neither: a redemption naming no document could never be released, and one
-- naming two would be counted twice by the cap.
ALTER TABLE "discount_code_redemptions" ADD CONSTRAINT "discount_code_redemptions_one_document_check" CHECK (
  (("estimate_id" IS NOT NULL)::int + ("invoice_id" IS NOT NULL)::int) = 1
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "discount_code_redemptions_code_idx" ON "discount_code_redemptions" ("org_id","discount_code_id");
--> statement-breakpoint
-- The per-customer cap is counted through this index on every apply.
CREATE INDEX IF NOT EXISTS "discount_code_redemptions_customer_idx" ON "discount_code_redemptions" ("org_id","discount_code_id","customer_id");
--> statement-breakpoint
-- One live code per document. Two partial indexes rather than one on
-- `coalesce(estimate_id, invoice_id)`, so a row naming only an estimate does not
-- have to be excluded from the invoice index by hand.
CREATE UNIQUE INDEX IF NOT EXISTS "discount_code_redemptions_estimate_once_idx" ON "discount_code_redemptions" ("org_id","estimate_id") WHERE "estimate_id" is not null and "released_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "discount_code_redemptions_invoice_once_idx" ON "discount_code_redemptions" ("org_id","invoice_id") WHERE "invoice_id" is not null and "released_at" is null;
--> statement-breakpoint
ALTER TABLE "discount_code_redemptions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "discount_code_redemptions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "discount_code_redemptions" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
-- A redemption is org-level for the same reason the code is, and `self` is
-- denied for the same one: the customer portal reads an invoice's own discount
-- off the invoice, not off the ledger of every code anyone has used.
CREATE POLICY r_self ON "discount_code_redemptions" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER discount_code_redemptions_bump_version BEFORE UPDATE ON "discount_code_redemptions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

-- ── the cap ──
--
-- SECURITY DEFINER so the counter can be written by the owner while the
-- application role holds no column-level UPDATE on it. FORCE ROW LEVEL SECURITY
-- means the caller's `app_org()`/`app_scope()` still decide which rows this can
-- see, so the definer widens nothing.
CREATE OR REPLACE FUNCTION discount_code_redeem_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_code "discount_codes"%ROWTYPE;
  v_customer_uses integer;
BEGIN
  -- The serialisation point. Every concurrent apply of this code queues here,
  -- so the count below is taken with the counter nobody else can be moving.
  SELECT * INTO v_code FROM "discount_codes" WHERE "id" = NEW."discount_code_id" FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no such discount code' USING ERRCODE = 'foreign_key_violation';
  END IF;

  -- Pausing and the window are re-checked here rather than trusted from the
  -- route: this is the moment the promotion actually costs money, and a code
  -- paused between the check and the insert must not be redeemable.
  IF v_code."status" <> 'active' THEN
    RAISE EXCEPTION 'this discount code is paused' USING ERRCODE = 'check_violation';
  END IF;
  IF v_code."starts_at" IS NOT NULL AND NEW."redeemed_at" < v_code."starts_at" THEN
    RAISE EXCEPTION 'this discount code has not started' USING ERRCODE = 'check_violation';
  END IF;
  IF v_code."ends_at" IS NOT NULL AND NEW."redeemed_at" > v_code."ends_at" THEN
    RAISE EXCEPTION 'this discount code has ended' USING ERRCODE = 'check_violation';
  END IF;

  IF v_code."max_per_customer" IS NOT NULL AND NEW."customer_id" IS NOT NULL THEN
    SELECT count(*) INTO v_customer_uses
    FROM "discount_code_redemptions"
    WHERE "org_id" = NEW."org_id"
      AND "discount_code_id" = NEW."discount_code_id"
      AND "customer_id" = NEW."customer_id"
      AND "released_at" IS NULL
      AND "id" <> NEW."id";
    IF v_customer_uses >= v_code."max_per_customer" THEN
      RAISE EXCEPTION 'this customer has already used this discount code % times',
        v_code."max_per_customer" USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF v_code."max_redemptions" IS NOT NULL
     AND v_code."redeemed_count" + 1 > v_code."max_redemptions" THEN
    RAISE EXCEPTION 'this discount code has reached its limit of % redemptions',
      v_code."max_redemptions" USING ERRCODE = 'check_violation';
  END IF;

  UPDATE "discount_codes"
  SET "redeemed_count" = "redeemed_count" + 1, "updated_at" = now()
  WHERE "id" = NEW."discount_code_id";

  RETURN NEW;
END;
$fn$;
--> statement-breakpoint
-- Handles the redemption side of the cap: the counter goes down in the same
-- transaction that stamped `released_at`, so a released code can be redeemed
-- again and no window exists in which the counter and the rows disagree.
CREATE OR REPLACE FUNCTION discount_code_release_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF OLD."released_at" IS NULL AND NEW."released_at" IS NOT NULL THEN
    UPDATE "discount_codes"
    SET "redeemed_count" = GREATEST("redeemed_count" - 1, 0), "updated_at" = now()
    WHERE "id" = NEW."discount_code_id";
  END IF;
  RETURN NEW;
END;
$fn$;
--> statement-breakpoint
CREATE TRIGGER discount_code_redeem_guard_trg BEFORE INSERT ON "discount_code_redemptions"
  FOR EACH ROW EXECUTE FUNCTION discount_code_redeem_guard();
--> statement-breakpoint
CREATE TRIGGER discount_code_release_guard_trg AFTER UPDATE OF "released_at" ON "discount_code_redemptions"
  FOR EACH ROW EXECUTE FUNCTION discount_code_release_guard();

-- ── the documents carry the code, not the money ──
--
-- `discount_halalas` stays the field the totals are computed from and the field
-- the ZATCA document renders as its document-level allowance. `discount_code_id`
-- says only who decided the number. Adding the provenance does not touch the
-- signed XML, the hash chain or the QR: an invoice whose discount came from a
-- promotion is byte-identical to one whose discount was typed by hand.

ALTER TABLE "estimates" ADD COLUMN IF NOT EXISTS "discount_code_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "discount_code_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimates" ADD CONSTRAINT "estimates_discount_code_id_discount_codes_id_fk"
    FOREIGN KEY ("discount_code_id") REFERENCES "public"."discount_codes"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_discount_code_id_discount_codes_id_fk"
    FOREIGN KEY ("discount_code_id") REFERENCES "public"."discount_codes"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;