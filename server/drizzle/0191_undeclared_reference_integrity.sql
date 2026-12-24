-- ADR-009 follow-up 8: make the database's own account of itself match the schema
--
-- `0188`, `0189` and `0190` converted every single-column tenant-scoped key the
-- database actually had, taking the drift guard's baseline from 110 to 0. This
-- migration closes a gap that count could never see, because the guard counts
-- keys that EXIST: a reference the schema claims and the database lacks is
-- invisible to it. `check-migrations` cannot see it either -- `generate`
-- compares the schema against a snapshot derived from that same schema, never
-- against a database.
--
-- Twenty-eight references were in that position: declared in `schema.ts`,
-- recorded in every snapshot since, and absent from the database under the name
-- the snapshot gives. Checked one by one against a database migrated from
-- `0000`, they are three different things, and only one of them is a hole:
--
--   * 14 EXIST, under another name. They were written as an inline
--     `org_id ... references(() => organizations.id)` whose DDL Postgres named
--     `<table>_org_id_fkey`, its default, while `drizzle-kit` recorded the name
--     it would have given, `<table>_org_id_organizations_id_fk`. Same column,
--     same target, same `ON DELETE RESTRICT`; only the name differs. This
--     migration renames them, which changes no behaviour, so that the snapshot
--     and the database agree and the new guard below has no exception list.
--
--   * 13 EXIST as composite keys already, from `0137`-`0190`, under the names
--     this ADR's convention gives them -- `credit_note_lines_credit_note_fk`
--     and so on. The schema additionally declared a redundant single-column
--     `.references()` beside each, which is the same "declared both keys" fault
--     `0189` fixed for twelve columns of its own batch; these thirteen sit in
--     tables no tier touched, so nothing had corrected them. The stale
--     declarations are removed from `schema.ts` in this change. No DDL: the
--     database is already right, and a single-column key here is the shape the
--     three tiers existed to remove.
--
--   * 1 IS GENUINELY MISSING. `journal_lines` carries composite keys to
--     `journal_entries`, `chart_of_accounts` and `account_taxes`, but has no
--     `org_id` -> `organizations` key at all, where 317 other tables do. A
--     posting line could name an organization that does not exist. That one is
--     created here.
--
-- The rename is metadata only: it takes an ACCESS EXCLUSIVE lock for the
-- catalogue update and does not rescan or rewrite the table. The one new key is
-- NOT VALID, as in `0188`-`0190`: new rows and updates are bound at once,
-- existing rows are not scanned. `journal_lines` has never had this key, so it
-- is a likelier place than the three tiers for an existing row to fail the
-- operator's `VALIDATE CONSTRAINT` pass:
--
--   select l.org_id, l.id from journal_lines l
--    where not exists (select 1 from organizations o where o.id = l.org_id);

-- ── The 14 that exist under Postgres's default name ──
DO $$ BEGIN
  ALTER TABLE "credit_note_lines" RENAME CONSTRAINT "credit_note_lines_org_id_fkey" TO "credit_note_lines_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_note_refunds" RENAME CONSTRAINT "credit_note_refunds_org_id_fkey" TO "credit_note_refunds_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_notes" RENAME CONSTRAINT "credit_notes_org_id_fkey" TO "credit_notes_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_lines" RENAME CONSTRAINT "debit_note_lines_org_id_fkey" TO "debit_note_lines_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_note_payments" RENAME CONSTRAINT "debit_note_payments_org_id_fkey" TO "debit_note_payments_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "debit_notes" RENAME CONSTRAINT "debit_notes_org_id_fkey" TO "debit_notes_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_case_events" RENAME CONSTRAINT "insurance_case_events_org_id_fkey" TO "insurance_case_events_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_claim_supplements" RENAME CONSTRAINT "insurance_claim_supplements_org_id_fkey" TO "insurance_claim_supplements_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_incident_parties" RENAME CONSTRAINT "insurance_incident_parties_org_id_fkey" TO "insurance_incident_parties_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_incidents" RENAME CONSTRAINT "insurance_incidents_org_id_fkey" TO "insurance_incidents_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_providers" RENAME CONSTRAINT "insurance_providers_org_id_fkey" TO "insurance_providers_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_repair_authorizations" RENAME CONSTRAINT "insurance_repair_authorizations_org_id_fkey" TO "insurance_repair_authorizations_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_bill_payments" RENAME CONSTRAINT "supplier_bill_payments_org_id_fkey" TO "supplier_bill_payments_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_bills" RENAME CONSTRAINT "supplier_bills_org_id_fkey" TO "supplier_bills_org_id_organizations_id_fk";
EXCEPTION WHEN undefined_object THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── The one reference that is genuinely absent ──
-- journal_lines.org_id: no tenant key at all, where 317 other tables have one
DO $$ BEGIN
  ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE RESTRICT NOT VALID;
EXCEPTION WHEN duplicate_object THEN null; END $$;
