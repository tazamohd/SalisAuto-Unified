-- Audit H4/B1: duplicates by spelling. `0500000001` and `+966500000001` were
-- two customers, `AUDIT 0001` and `audit 0001` two vehicles, `AUDIT-BP-01`
-- and `audit-bp-01` two parts, because the unique indexes compare the raw
-- string the user typed. Each table gains a stored canonical column — the
-- phone in E.164 read Saudi-first (the same reading `normalizeMsisdn` in
-- `src/integrations/messaging.ts` has always used), the plate and SKU
-- upper-cased with whitespace collapsed — and a unique index per tenant on
-- it. The raw column keeps exactly what the user typed; the canonical column
-- is derived, written by `src/writers.ts` through `src/normalization.ts`,
-- whose logic the backfill below restates in SQL.
--
--                                           pre-existing duplicates (why the
--                                           dedup step, and why it loses nothing)
--
-- The audit proved live tenants already hold such pairs, so a plain unique
-- index would abort this migration on upgrade — the fate 0160 describes for
-- `matched_receipt_id` and avoids by not indexing at all. Here the column is
-- new and *derived*, which allows a middle way: backfill every row, then set
-- the canonical column back to NULL on all but the first row of each
-- pre-existing duplicate group (first by created_at, then id — deterministic).
-- No user-entered value is touched; the later duplicates merely carry no
-- canonical key, exactly like a row whose phone does not parse. The route
-- re-derives the key the next time such a row's phone/plate/SKU is edited,
-- and refuses it then if it still collides (409). New writes always carry the
-- key, so from this migration on the index holds the rule under concurrency
-- and across branches; the bilingual 409 in `src/writers.ts` is the message a
-- person sees first.
--
-- Indexes are partial on `deleted_at IS NULL`, the policy of the latest
-- precedents (0160, 0167): a soft-deleted row releases its canonical key.

ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "phone_normalized" varchar(20);
--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "plate_normalized" varchar(16);
--> statement-breakpoint
ALTER TABLE "parts" ADD COLUMN IF NOT EXISTS "sku_normalized" varchar(64);
--> statement-breakpoint

-- FORCE RLS applies to the migrator too (see 0147's backfill): without the
-- platform scope these UPDATEs would match zero rows on a populated database.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint

-- customers.phone → E.164, the SQL restatement of `normalizePhoneE164`:
-- trim; strip spaces, dashes, dots and parentheses; strip a leading `+` or
-- `00`; then `05XXXXXXXX` and `5XXXXXXXX` read as Saudi (+966…), any other
-- 8–15 digit run keeps its own country code, and anything else is NULL.
UPDATE "customers" AS c
   SET "phone_normalized" = n.norm
  FROM (
    SELECT id,
           CASE
             WHEN d !~ '^[0-9]+$' THEN NULL
             WHEN d ~ '^05[0-9]{8}$' THEN '+966' || substr(d, 2)
             WHEN d ~ '^5[0-9]{8}$' THEN '+966' || d
             WHEN d ~ '^[0-9]{8,15}$' THEN '+' || d
             ELSE NULL
           END AS norm
      FROM (
        SELECT id,
               CASE
                 WHEN s LIKE '+%' THEN substr(s, 2)
                 WHEN s LIKE '00%' THEN substr(s, 3)
                 ELSE s
               END AS d
          FROM (
            SELECT id, regexp_replace(btrim("phone"), '[[:space:]().-]', '', 'g') AS s
              FROM "customers"
          ) AS raw
      ) AS stripped
  ) AS n
 WHERE c.id = n.id;
--> statement-breakpoint

-- vehicles.plate and parts.sku → upper case, whitespace collapsed, the SQL
-- restatement of `normalizeIdentityCode`. NULL for an empty value.
UPDATE "vehicles"
   SET "plate_normalized" = nullif(upper(btrim(regexp_replace("plate", '[[:space:]]+', ' ', 'g'))), '');
--> statement-breakpoint
UPDATE "parts"
   SET "sku_normalized" = nullif(upper(btrim(regexp_replace("sku", '[[:space:]]+', ' ', 'g'))), '');
--> statement-breakpoint

-- De-conflict pre-existing duplicate groups: the earliest live row keeps the
-- canonical key, every later one carries NULL (its raw value is untouched).
WITH ranked AS (
  SELECT id,
         row_number() OVER (PARTITION BY org_id, "phone_normalized" ORDER BY created_at, id) AS rn
    FROM "customers"
   WHERE "phone_normalized" IS NOT NULL AND deleted_at IS NULL
)
UPDATE "customers" SET "phone_normalized" = NULL
  FROM ranked WHERE "customers".id = ranked.id AND ranked.rn > 1;
--> statement-breakpoint
WITH ranked AS (
  SELECT id,
         row_number() OVER (PARTITION BY org_id, "plate_normalized" ORDER BY created_at, id) AS rn
    FROM "vehicles"
   WHERE "plate_normalized" IS NOT NULL AND deleted_at IS NULL
)
UPDATE "vehicles" SET "plate_normalized" = NULL
  FROM ranked WHERE "vehicles".id = ranked.id AND ranked.rn > 1;
--> statement-breakpoint
WITH ranked AS (
  SELECT id,
         row_number() OVER (PARTITION BY org_id, "sku_normalized" ORDER BY created_at, id) AS rn
    FROM "parts"
   WHERE "sku_normalized" IS NOT NULL AND deleted_at IS NULL
)
UPDATE "parts" SET "sku_normalized" = NULL
  FROM ranked WHERE "parts".id = ranked.id AND ranked.rn > 1;
--> statement-breakpoint

SELECT set_config('app.scope', '', true);
--> statement-breakpoint

-- Named `<prefix>_org_<field>_idx` so `uniqueViolationField` in `app.ts`
-- reports the control the form binds (`phone`, `plate`, `sku`), the same
-- reason 0111 gives for `users_org_licence_number_idx`.
CREATE UNIQUE INDEX IF NOT EXISTS "customers_norm_org_phone_idx"
  ON "customers" ("org_id", "phone_normalized")
  WHERE "phone_normalized" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "vehicles_norm_org_plate_idx"
  ON "vehicles" ("org_id", "plate_normalized")
  WHERE "plate_normalized" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_norm_org_sku_idx"
  ON "parts" ("org_id", "sku_normalized")
  WHERE "sku_normalized" IS NOT NULL AND "deleted_at" IS NULL;
