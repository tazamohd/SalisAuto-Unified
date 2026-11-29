-- Audit H7 (Sprint 2, HR/KSA): the employee record held only a number, a name,
-- a title, a department, a hire date and a salary — none of the master data a
-- Saudi payroll needs. This adds the missing fields:
--
--   nationality  — Nitaqat (Saudization) reporting needs to know who counts
--   national_id  — the 10-digit national ID (1…) or iqama (2…)
--   gosi_number  — the GOSI subscriber number, digits only
--   iban         — the WPS salary account (SA + 22)
--   phone        — the employee's contact number
--
-- (`hire_date` already exists on the table; only the form lacked it.)
--
-- These are **master-data columns, shape-validated in `packages/contract`**.
-- Nothing here or in the routes calls GOSI, Absher, Yakeen, Mudad or any other
-- authority — see `docs/gov-access/REGISTER.md` rows G-01 and G-04.
--
-- `national_id` and `iban` are sealed at rest (OC-02): they are the identifiers
-- a person cannot rotate, exactly the class `drizzle/0113` sealed on `drivers`.
-- They are `text`, not `varchar(n)`, because the stored value is
-- `fc.<version>.<iv>.<tag>.<ciphertext>` and outgrows the plaintext ceiling;
-- the limit on what a caller may *enter* is unchanged, in the contract. Both
-- are added to `security/encrypted-fields.ts`, so the backfill, rotation and
-- at-rest test cover them. No blind index: nothing searches employees by
-- either (the directory searches number, name and title), and a keyed hash of
-- a national identifier stored for no reader would be surface without purpose.
--
-- The IBAN is additionally nulled on the wire by the `Bank account details`
-- field rule (`REDACTIONS` in `src/registry.ts`) — even for hr, per the
-- authorization matrix.
--
-- All columns nullable: rows predate them, and the create form does not force
-- them (payroll go-live is the forcing function, not a CHECK that would brick
-- five seeded employees). No policy, grant or trigger changes: `employees`
-- carries its RLS already and the grants are table-level.

ALTER TABLE "employees" ADD COLUMN "nationality" varchar(80);
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "national_id" text;
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "gosi_number" varchar(20);
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "iban" text;
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "phone" varchar(32);
