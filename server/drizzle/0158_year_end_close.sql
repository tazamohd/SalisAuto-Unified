-- The year-end close: one row per fiscal year an organization has closed, and
-- the journal entry that closed it — finance F2-08.
--
--                                                        what the close is
--
-- At a year end revenue and expense stop being balances and become a result.
-- The close entry debits every revenue account by its movement over the year,
-- credits every expense account by its movement, and carries the net to
-- `3100 Retained Earnings` — so the year's trading ends at zero in the P&L
-- accounts and sits in equity, which is where an accountant looks for it the
-- following year. The entry is posted through `postJournalEntry` like every
-- other posting: there is still exactly one writer to `journal_lines`.
--
-- `3100` is NOT created here, and nothing creates it on the fly either. It is
-- in the seeded chart (`server/src/accounting/templates/sa-garage.ts`) with
-- the Odoo account type `equity_unaffected`, which is exactly what it is:
-- equity that is not the current year's result. An organization whose chart
-- was imported without a `3100` is told it has no retained-earnings account
-- (`exists: false` on the register) rather than having one conjured underneath
-- it mid-close, and `seed-fidelity.test.ts` compares the seeded chart row by
-- row.
--
--                                              why this table exists at all
--
-- Most of what it holds could be re-derived from the close entry itself, and
-- that was the first design. Two facts cannot be:
--
--   * **the fiscal-year bounds the close was computed over.** The year is
--     labelled by the calendar year it starts in, and where it starts is
--     `finance.fiscalYearStartMonth` (D-001), an organization *setting*. If
--     that setting is changed afterwards — a workshop moving from a calendar
--     year to an April start — the close entry's date no longer tells you
--     which twelve months it closed, and every figure on it becomes
--     unexplainable. The bounds are therefore recorded as they stood when the
--     close was posted, with the basis that produced them.
--   * **retained earnings immediately after the close.** The account's balance
--     moves with any later posting to `3100`, so "what did retained earnings
--     stand at when FY2025 was closed" is a historical fact with a shelf life
--     of one posting.
--
-- The rest (revenue, expense, net income) is stored beside them because a
-- register whose columns come half from this row and half from a join to the
-- entry's lines is a register nobody can read, and because these three are the
-- figures the close *was*: if the ledger were later restated, the row would
-- still say what was closed at the time, which is the point of a close.
--
--                                             one close per year, per tenant
--
-- `year_end_closes_org_year_idx` is the rule. `journal_entries_source_uniq`
-- (on `(org_id, source, source_id)`) does not do this job here, because
-- a close's `source_id` is this row's id — the discipline every other posting
-- follows, where `source_id` names the document — so two attempts at the same
-- year would carry two different ids and collide only here. They do collide
-- here: the second attempt fails on this index inside its own transaction and
-- the posting it had already written rolls back with it.
--
-- There is deliberately no reopen or un-close path in this phase. Reversing a
-- close through `POST /accounting/journal-entries/:id/reverse` is refused by
-- `routes/ledger.ts` with its reason: the mirror would be dated today, which
-- is in a different fiscal year from the one it is undoing, and `reversal` is
-- not a source any report excludes — so the undone year's revenue would
-- reappear as the *next* year's trading. Whether a closed year may be reopened
-- at all is the open question `drizzle/0157` already recorded for the tax
-- adviser; nothing here assumes an answer.
--
--                                                     all CHECKs are safe
--
-- Every constraint below is validated rather than `NOT VALID`, and the reason
-- `0147`'s header demands is the simplest one available: this table is created
-- by this migration and has no rows in any tenant at the moment the
-- constraints are declared.
--
--                                                            row security
--
-- The style of `0157_fiscal_periods.sql`, which is the discipline 0078 settled
-- and 0086 applied everywhere: ENABLE + FORCE, `p_tenant` permissive,
-- `r_branch` restrictive, `r_self` denying a self-scoped login and
-- `r_external` denying supplier logins — a year-end close is the books' own
-- state and no portal has business reading it. Every `app_*()` call is a
-- scalar subquery; `tests/rls-initplan.test.ts` fails on a bare one.
--
-- `branch_id` is null throughout, like `fiscal_periods`: a year is closed for
-- the books, and the books are the organization's, not a branch's. A
-- NULL-branch row is visible to every branch under `r_branch`.
CREATE TABLE IF NOT EXISTS "year_end_closes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	-- The calendar year the fiscal year STARTS in, which is what `?year=`
	-- means on every finance report.
	"fiscal_year" integer NOT NULL,
	-- 'fiscal' when the organization had set `finance.fiscalYearStartMonth`
	-- when it closed, 'calendar' when it had not.
	"basis" varchar(16) NOT NULL,
	"period_from" date NOT NULL,
	"period_to" date NOT NULL,
	-- The year's trading, as the close computed it. Signed on purpose: a year
	-- of credit notes exceeding sales is a negative revenue movement, and a
	-- refunded expense a negative expense. Clamping either at zero would make
	-- the net income on this row disagree with the entry that posted it.
	"revenue_halalas" bigint NOT NULL,
	"expense_halalas" bigint NOT NULL,
	"net_income_halalas" bigint NOT NULL,
	"retained_earnings_code" varchar(24) NOT NULL,
	-- `3100`'s balance after the close entry posted. Signed: accumulated
	-- losses are a negative retained-earnings balance, which is a real
	-- position and not an error.
	"retained_earnings_after_halalas" bigint NOT NULL,
	"journal_entry_id" varchar(26) NOT NULL,
	"closed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_by" varchar(26) NOT NULL,
	"note" text,
	CONSTRAINT "year_end_closes_year_check"
	  CHECK ("fiscal_year" BETWEEN 2000 AND 2200),
	CONSTRAINT "year_end_closes_basis_check"
	  CHECK ("basis" IN ('fiscal','calendar')),
	-- A fiscal year runs forwards. (It is twelve months, but that is the
	-- route's arithmetic, not a fact about a row: a year closed before the
	-- organization changed its fiscal-year start keeps the bounds it had.)
	CONSTRAINT "year_end_closes_period_check"
	  CHECK ("period_from" < "period_to"),
	-- The identity the close rests on. If this could drift, the row would
	-- report a net income the entry it names does not post.
	CONSTRAINT "year_end_closes_net_check"
	  CHECK ("net_income_halalas" = "revenue_halalas" - "expense_halalas")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "year_end_closes" ADD CONSTRAINT "year_end_closes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- ADR-009 Tier 1, the composite tenant-scoped form `0137` settled and `0141`
-- gave every money reference: `(org_id, journal_entry_id)` names an entry in
-- THIS organization, and that entry cannot be deleted while a close points at
-- it. The target key `journal_entries_org_id_key` already exists (`0141`).
-- A close whose entry is gone is a close of nothing.
DO $$ BEGIN
  ALTER TABLE "year_end_closes" ADD CONSTRAINT "year_end_closes_journal_entry_fk"
    FOREIGN KEY ("org_id","journal_entry_id") REFERENCES "public"."journal_entries"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One close per fiscal year per organization — see the header. Not partial on
-- `deleted_at`: a close is not soft-deletable, and a unique index that a
-- `deleted_at` stamp could free would be a second, undocumented un-close path.
CREATE UNIQUE INDEX IF NOT EXISTS "year_end_closes_org_year_idx"
  ON "year_end_closes" ("org_id","fiscal_year");
--> statement-breakpoint
-- The register as the Retained Earnings screen reads it: an organization's
-- closes, most recent year first.
CREATE INDEX IF NOT EXISTS "year_end_closes_org_idx"
  ON "year_end_closes" ("org_id","fiscal_year" DESC)
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
-- The `restrict` FK's own index, so deleting a journal entry does not scan
-- the register.
CREATE INDEX IF NOT EXISTS "year_end_closes_entry_idx"
  ON "year_end_closes" ("org_id","journal_entry_id");
--> statement-breakpoint
CREATE TRIGGER year_end_closes_bump_version BEFORE UPDATE ON "year_end_closes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "year_end_closes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "year_end_closes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "year_end_closes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "year_end_closes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "year_end_closes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "year_end_closes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
