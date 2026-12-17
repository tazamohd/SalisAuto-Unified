-- 0182 — one customer per phone, one car per plate, one part per SKU, however
-- they were typed; and the links between job cards, vehicles and owners.
--
-- ## The keys
--
-- `customers_org_phone_idx`, `vehicles_org_plate_idx` and `parts_org_sku_idx`
-- were unique on the text as typed. `055 123 4567` and `+966551234567` were two
-- customers, `RUH 4821` and `ruh4821` two cars, `abc-100` and `ABC-100` two
-- parts — and the OTP sign-in, which looks a customer up by E.164
-- (`normalizeLoginPhone`), could not find any customer whose number had been
-- typed the local way.
--
-- Each table gets a stored generated key, computed by an IMMUTABLE function so
-- that no write path — a route, an import, the portal, a hand-written UPDATE —
-- can store a value the unique index does not see normalised:
--
--   * `customers.phone_key`  = `salis_phone_key(phone)`: E.164 when the text is
--     a phone number, else the text lower-cased without spacing (an erased
--     `anon:<id>` marker stays unique by its id);
--   * `vehicles.plate_key`   = `salis_plate_key(plate)`: upper case, ASCII
--     digits, no spaces/hyphens/dots/underscores/middle dots;
--   * `parts.sku_key`        = `salis_sku_key(sku)`: upper case, ASCII digits,
--     no spaces.
--
-- The functions are the SQL twin of `normalizePhone`, `phoneKey`, `plateKey` and
-- `skuKey` in `packages/contract/src/primitives.ts`; one table of cases pins the
-- two (`server/tests/identity-keys.test.ts`).
--
-- The phone is also *stored* in E.164 from now on: a BEFORE trigger rewrites
-- `customers.phone` whenever it parses, and the existing rows are rewritten
-- below. Every SMS, WhatsApp and OTP path reads that column as an address, so
-- the canonical form belongs in the column itself, not only in the key. A value
-- that does not parse (an erased marker) is left exactly as it is. Plates and
-- SKUs keep the text as typed — `RUH 4821` is how a plate is read off the car.
--
-- Staff sign-in phones (`users.phone`) get the one rewrite the sign-in needs.
-- The old `normalizeLoginPhone` kept a number typed `+966 05…` as
-- `+96605XXXXXXXX`, and that is what an account stored when it registered or
-- verified one. `normalizePhone` now reads it as `+9665XXXXXXXX`, and the OTP
-- sign-in matches `users.phone` exactly, so those accounts would get their code
-- and still not find themselves. Each live `+96605…` row is rewritten to
-- `+966` + the 9 digits after the 0, unless another live account in the same
-- organization already holds that number (`users_org_phone_idx`); those rows
-- are left as they are and counted in the report, for a person to settle.
--
-- The three unique indexes keep their names, so `uniqueViolationField` in
-- `src/app.ts` still answers a 409 on the `phone` / `plate` / `sku` field. They
-- move onto the key and become partial on `deleted_at IS NULL`: a car removed
-- from the register no longer blocks registering it again.
--
-- ## Collisions are reported, never dropped
--
-- Rows that were distinct as typed may share a key. Nothing here deletes or
-- merges them — which of two customer records is the real one, and where each
-- one's invoices go, is a person's decision. Instead, among the live rows of
-- each (org, key) group the oldest is kept as the record of reference and each
-- other one gets `duplicate_of_id` pointing at it. The unique index excludes
-- flagged rows, so it can be built today over the data as it stands, and it
-- refuses every *new* duplicate from the moment this commits. A flagged row is
-- still readable, editable and billable; once a person has merged or corrected
-- it, setting `duplicate_of_id` back to NULL puts it under the index again.
-- No route writes the column, and no contract accepts it.
--
-- What was flagged is reported at the end of this migration (RAISE NOTICE, one
-- line per table) and, row by row, by `npm run db:identity-collisions`.
--
-- ## Vehicle links
--
-- `job_cards.vehicle_id` and `vehicles.customer_id` are nullable, and the job
-- card form allowed "not in the vehicle register", so cards were opened against
-- a free-text label and registered cars had no owner. From now on the writer
-- links a new card to the register by `vehicleId` or by plate (`src/vehicle-
-- registry.ts`). For the rows already on file, only links that are certain are
-- filled in — the 0174 rule: a guessed link puts one car's history on another's
-- record.
--
--   * A vehicle's owner (`customer_id`), when it has none: its one active
--     `legal_owner` party that is a customer (V5-05, 0109). A name alone is
--     never enough: a customer can change their own name in the portal, so an
--     `owner_name` that matches a customer's name is left for staff to confirm
--     rather than granting that customer the car (and, through RLS, its VIN
--     and odometer).
--   * A job card's vehicle (`vehicle_id`), when it has none:
--       1. the appointment it was opened from carries a plate; the one live,
--          unflagged vehicle with that plate key;
--       2. otherwise, its customer has exactly one live vehicle on file and
--          that vehicle's `make_model` is exactly the card's `vehicle_label`.
--
-- Anything that does not meet those rules stays NULL and is counted in the
-- report. Runs under the platform scope (FORCE RLS applies to the owner), the
-- 0153/0155 pattern, and resets it at the end.

-- ───────────────────────────────────────────────────────── the key functions
CREATE OR REPLACE FUNCTION public.salis_ascii_digits(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$ SELECT translate(v, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789') $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.salis_phone_e164(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$
  SELECT CASE
           WHEN c ~ '^05[0-9]{8}$'       THEN '+966' || substr(c, 2)
           WHEN c ~ '^5[0-9]{8}$'        THEN '+966' || c
           WHEN c ~ '^\+96605[0-9]{8}$'  THEN '+966' || substr(c, 6)
           WHEN c ~ '^\+[1-9][0-9]{7,14}$' THEN c
         END
    FROM (SELECT CASE WHEN s LIKE '00%' THEN '+' || substr(s, 3) ELSE s END AS c
            FROM (SELECT regexp_replace(btrim(public.salis_ascii_digits(v)), '[[:space:]()-]', '', 'g') AS s) raw) prefixed
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.salis_phone_key(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$
  SELECT coalesce(
    public.salis_phone_e164(v),
    nullif(regexp_replace(lower(btrim(public.salis_ascii_digits(v))), '[[:space:]()-]', '', 'g'), '')
  )
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.salis_plate_key(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$ SELECT nullif(upper(regexp_replace(public.salis_ascii_digits(v), '[[:space:]_.·-]', '', 'g')), '') $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.salis_sku_key(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$ SELECT nullif(upper(regexp_replace(public.salis_ascii_digits(v), '[[:space:]]', '', 'g')), '') $$;
--> statement-breakpoint
-- ───────────────────────────────────── the phone is stored in E.164 from now on
CREATE OR REPLACE FUNCTION public.customers_phone_e164() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  NEW.phone := coalesce(public.salis_phone_e164(NEW.phone), NEW.phone);
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER customers_phone_e164 BEFORE INSERT OR UPDATE OF "phone" ON "customers"
  FOR EACH ROW EXECUTE FUNCTION public.customers_phone_e164();
--> statement-breakpoint
-- ─────────────────────────────────────────────── key and duplicate columns
ALTER TABLE "customers"
  ADD COLUMN "phone_key" varchar(64) GENERATED ALWAYS AS (public.salis_phone_key("phone")) STORED,
  ADD COLUMN "duplicate_of_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "vehicles"
  ADD COLUMN "plate_key" varchar(32) GENERATED ALWAYS AS (public.salis_plate_key("plate")) STORED,
  ADD COLUMN "duplicate_of_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "parts"
  ADD COLUMN "sku_key" varchar(64) GENERATED ALWAYS AS (public.salis_sku_key("sku")) STORED,
  ADD COLUMN "duplicate_of_id" varchar(26);
--> statement-breakpoint
-- The record a flagged row duplicates is in the same tenant and the same table
-- (ADR-009's composite form), and cannot be removed while a row points at it.
ALTER TABLE "customers" ADD CONSTRAINT "customers_duplicate_of_fk"
  FOREIGN KEY ("org_id", "duplicate_of_id") REFERENCES "customers" ("org_id", "id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_duplicate_of_fk"
  FOREIGN KEY ("org_id", "duplicate_of_id") REFERENCES "vehicles" ("org_id", "id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_duplicate_of_fk"
  FOREIGN KEY ("org_id", "duplicate_of_id") REFERENCES "parts" ("org_id", "id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_duplicate_not_self"
  CHECK ("duplicate_of_id" IS NULL OR "duplicate_of_id" <> "id");
--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_duplicate_not_self"
  CHECK ("duplicate_of_id" IS NULL OR "duplicate_of_id" <> "id");
--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_duplicate_not_self"
  CHECK ("duplicate_of_id" IS NULL OR "duplicate_of_id" <> "id");
--> statement-breakpoint
-- The old unique indexes go first: rewriting `0551234567` to `+966551234567`
-- may meet a row already typed `+966551234567`, which the old index would
-- refuse. The new index, built after the flagging, covers the same ground.
DROP INDEX IF EXISTS "customers_org_phone_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "vehicles_org_plate_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "parts_org_sku_idx";
--> statement-breakpoint
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
-- ──────────────────────────────────────────────── flag existing collisions
-- Among the live rows of each (org, key) group, the oldest is the record of
-- reference; every other row names it. Deleted rows are outside the index and
-- are not flagged.
WITH ranked AS (
  SELECT "id",
         first_value("id") OVER w AS keeper,
         count(*) OVER (PARTITION BY "org_id", "phone_key") AS n
    FROM "customers"
   WHERE "deleted_at" IS NULL AND "phone_key" IS NOT NULL
  WINDOW w AS (PARTITION BY "org_id", "phone_key" ORDER BY "created_at", "id")
)
UPDATE "customers" c SET "duplicate_of_id" = r.keeper
  FROM ranked r
 WHERE c."id" = r."id" AND r.n > 1 AND r."id" <> r.keeper;
--> statement-breakpoint
WITH ranked AS (
  SELECT "id",
         first_value("id") OVER w AS keeper,
         count(*) OVER (PARTITION BY "org_id", "plate_key") AS n
    FROM "vehicles"
   WHERE "deleted_at" IS NULL AND "plate_key" IS NOT NULL
  WINDOW w AS (PARTITION BY "org_id", "plate_key" ORDER BY "created_at", "id")
)
UPDATE "vehicles" v SET "duplicate_of_id" = r.keeper
  FROM ranked r
 WHERE v."id" = r."id" AND r.n > 1 AND r."id" <> r.keeper;
--> statement-breakpoint
WITH ranked AS (
  SELECT "id",
         first_value("id") OVER w AS keeper,
         count(*) OVER (PARTITION BY "org_id", "sku_key") AS n
    FROM "parts"
   WHERE "deleted_at" IS NULL AND "sku_key" IS NOT NULL
  WINDOW w AS (PARTITION BY "org_id", "sku_key" ORDER BY "created_at", "id")
)
UPDATE "parts" p SET "duplicate_of_id" = r.keeper
  FROM ranked r
 WHERE p."id" = r."id" AND r.n > 1 AND r."id" <> r.keeper;
--> statement-breakpoint
-- ───────────────────────────────────────── existing phones rewritten to E.164
-- Every row whose phone parses, flagged or not, so each SMS path reads an
-- address the provider accepts. The key does not change: it was already E.164.
UPDATE "customers" SET "phone" = public.salis_phone_e164("phone")
 WHERE public.salis_phone_e164("phone") IS NOT NULL
   AND public.salis_phone_e164("phone") <> "phone";
--> statement-breakpoint
-- ──────────────────────────── staff sign-in phones stored as +966 then 05…
-- Only the exact `+96605` + 8 digits shape the old login normaliser produced,
-- only live accounts, and never onto a number another live account of the same
-- organization already holds: the unique index would refuse it, and which
-- account owns that number is a person's call. The skipped rows are counted below.
UPDATE "users" u SET "phone" = '+966' || substr(u."phone", 6)
 WHERE u."deleted_at" IS NULL
   AND u."phone" ~ '^\+96605[0-9]{8}$'
   AND NOT EXISTS (
     SELECT 1 FROM "users" o
      WHERE o."org_id" = u."org_id" AND o."deleted_at" IS NULL
        AND o."phone" = '+966' || substr(u."phone", 6)
   );
--> statement-breakpoint
-- ─────────────────────────────────────────────────────── the unique indexes
CREATE UNIQUE INDEX "customers_org_phone_idx" ON "customers" ("org_id", "phone_key")
  WHERE "deleted_at" IS NULL AND "duplicate_of_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_org_plate_idx" ON "vehicles" ("org_id", "plate_key")
  WHERE "deleted_at" IS NULL AND "duplicate_of_id" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "parts_org_sku_idx" ON "parts" ("org_id", "sku_key")
  WHERE "deleted_at" IS NULL AND "duplicate_of_id" IS NULL;
--> statement-breakpoint
-- ─────────────────────────────────────────── owners onto vehicles (certain only)
-- The vehicle's one active legal owner that is a customer.
WITH owner AS (
  SELECT vp."org_id", vp."vehicle_id", min(vp."party_id") AS customer_id
    FROM "vehicle_parties" vp
    JOIN "customers" c ON c."org_id" = vp."org_id" AND c."id" = vp."party_id" AND c."deleted_at" IS NULL
   WHERE vp."role" = 'legal_owner' AND vp."party_type" = 'customer'
     AND vp."active" AND vp."deleted_at" IS NULL
   GROUP BY vp."org_id", vp."vehicle_id"
  HAVING count(DISTINCT vp."party_id") = 1
)
UPDATE "vehicles" v SET "customer_id" = o.customer_id
  FROM owner o
 WHERE v."org_id" = o."org_id" AND v."id" = o."vehicle_id" AND v."customer_id" IS NULL;
--> statement-breakpoint
-- ─────────────────────────────────────── vehicles onto job cards (certain only)
-- 1. The plate on the appointment the card was opened from.
WITH by_plate AS (
  SELECT "org_id", "plate_key", min("id") AS vehicle_id
    FROM "vehicles"
   WHERE "deleted_at" IS NULL AND "duplicate_of_id" IS NULL AND "plate_key" IS NOT NULL
   GROUP BY "org_id", "plate_key"
)
UPDATE "job_cards" j SET "vehicle_id" = b.vehicle_id
  FROM "appointments" a, by_plate b
 WHERE j."vehicle_id" IS NULL
   AND a."org_id" = j."org_id" AND a."id" = j."appointment_id"
   AND b."org_id" = j."org_id" AND b."plate_key" = public.salis_plate_key(a."plate");
--> statement-breakpoint
-- 2. The customer's only vehicle, when its make and model is the card's label.
WITH only_vehicle AS (
  SELECT "org_id", "customer_id", min("id") AS vehicle_id, min("make_model") AS make_model
    FROM "vehicles"
   WHERE "deleted_at" IS NULL AND "duplicate_of_id" IS NULL AND "customer_id" IS NOT NULL
   GROUP BY "org_id", "customer_id"
  HAVING count(*) = 1
)
UPDATE "job_cards" j SET "vehicle_id" = o.vehicle_id
  FROM only_vehicle o
 WHERE j."vehicle_id" IS NULL
   AND o."org_id" = j."org_id" AND o."customer_id" = j."customer_id"
   AND lower(btrim(o.make_model)) = lower(btrim(j."vehicle_label"));
--> statement-breakpoint
-- ──────────────────────────────────────────────────────────────── the report
DO $$
DECLARE
  dup_customers int;
  dup_vehicles int;
  dup_parts int;
  unparsed_phones int;
  staff_phones_left int;
  unowned int;
  unlinked int;
BEGIN
  SELECT count(*) INTO dup_customers FROM "customers" WHERE "duplicate_of_id" IS NOT NULL;
  SELECT count(*) INTO dup_vehicles FROM "vehicles" WHERE "duplicate_of_id" IS NOT NULL;
  SELECT count(*) INTO dup_parts FROM "parts" WHERE "duplicate_of_id" IS NOT NULL;
  SELECT count(*) INTO unparsed_phones FROM "customers"
   WHERE "deleted_at" IS NULL AND public.salis_phone_e164("phone") IS NULL AND "phone" NOT LIKE 'anon:%';
  SELECT count(*) INTO staff_phones_left FROM "users"
   WHERE "deleted_at" IS NULL AND "phone" ~ '^\+96605[0-9]{8}$';
  SELECT count(*) INTO unowned FROM "vehicles" WHERE "deleted_at" IS NULL AND "customer_id" IS NULL;
  SELECT count(*) INTO unlinked FROM "job_cards" WHERE "deleted_at" IS NULL AND "vehicle_id" IS NULL;
  RAISE NOTICE '0182 identity keys: % customer(s) share a phone with an older record, % vehicle(s) a plate, % part(s) a SKU — flagged in duplicate_of_id, nothing removed. Details: npm run db:identity-collisions',
    dup_customers, dup_vehicles, dup_parts;
  RAISE NOTICE '0182 identity keys: % live customer phone(s) are not a phone number E.164 can express and were left as typed',
    unparsed_phones;
  RAISE NOTICE '0182 staff sign-in phones: % live account(s) still hold a +96605 number because another account in the same organization already has it in the +9665 form; settle each by hand',
    staff_phones_left;
  RAISE NOTICE '0182 vehicle links: % live vehicle(s) still have no owner, % live job card(s) still have no registered vehicle (no certain match)',
    unowned, unlinked;
END $$;
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
