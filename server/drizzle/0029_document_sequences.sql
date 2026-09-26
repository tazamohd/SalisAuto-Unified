-- Document numbering and the invoice hash chain, made org-wide (S2-T1..T4).
--
-- Every document code (INV-2026-0143, RCP-…, JE-…, EST-0231, REQ-, PO-,
-- INS-CLM-, NWM-/NRQ-/NQT-/NOR-) used to be `count(*) + 1` over its table,
-- taken inside the request's transaction. Three defects followed from that:
--
--   1. The count ran under RLS. For a branch-, own- or assigned-scoped caller
--      the r_branch policy narrows it to the caller's own branch, while the
--      unique index it has to satisfy is (org_id, code) — org-wide. Branch 2
--      counts its own 3 invoices, proposes INV-2026-0004, and collides with
--      branch 1's INV-2026-0004: a 23505, mapped to 409 in app.ts, on a
--      perfectly ordinary create. For journal entries it is worse than a 409 on
--      one screen: `journal_org_code_idx` UNIQUE (org_id, code) has existed
--      since 0000_init, so a branch-scoped poster's JE insert fails, and that
--      aborts the whole invoice-issue or payment transaction it runs inside.
--      (The index is already there and the data already satisfies it — this
--      migration does not add a second one.)
--   2. Two concurrent requests read the same count and propose the same code;
--      one of them loses on the unique index. Nothing serialized them.
--   3. The INV/RCP/JE formats carry the year, but the count never reset: the
--      first invoice of 2027 would have been INV-2027-0143, not -0001.
--
-- `document_sequences` replaces the count with a counter row per
-- (org, document type, period), advanced atomically by
-- INSERT … ON CONFLICT DO UPDATE … RETURNING in the SAME transaction as the
-- document insert (server/src/db/document-sequences.ts). The row lock the
-- upsert takes is held to commit, which is what serializes concurrent
-- allocators; a rolled-back request rolls its increment back with it, so the
-- numbering is gapless apart from soft deletes (this is a table row, not a
-- PostgreSQL SEQUENCE, precisely so that a rollback returns the number).
--
-- The table is deliberately NOT a universal-column tenant table: no id/ULID,
-- no branch_id, no version, no deleted_at, no registry entry. It is a counter,
-- not a business record, and a branch column is exactly what caused defect 1 —
-- the number space belongs to the organization, so there is nothing for a
-- branch to narrow. Hence the RLS below is p_tenant (org isolation) plus the
-- r_self deny, and NO r_branch. A branch-scoped principal has to be able to
-- advance its org's counter, or it reissues another branch's number. What it
-- can learn by reading the table is the org's document counts (the visible
-- codes already disclose them) and the last issued invoice's hash (not
-- sensitive: it is printed into the next invoice's hash_prev anyway).
--
-- Formats, unchanged from before and now guaranteed unique per org:
--   INV-YYYY-NNNN, RCP-YYYY-NNNN, JE-YYYY-NNNN   period = the UTC calendar year;
--                                                 the number restarts each year
--                                                 because the year is in the code.
--   EST-, PO-, REQ-, INS-CLM-, NWM-, NRQ-, NQT-,  period = 0: never reset — the
--   NOR-NNNN                                      format has no year, and adding
--                                                 one would change visible codes.
--   NNNN is zero-padded to four digits and widens naturally past 9999.
--
-- The invoice hash chain (ZATCA hash_prev → hash_self) lives here too, as the
-- doc_type 'INV-CHAIN' row: `chain_hash` is the hash_self of the org's last
-- issued invoice, `last_value` the number of invoices in the chain. Issuing
-- used to read the previous hash from `invoices order by issued_at desc` —
-- unlocked, so two concurrent issues took the same parent, and under RLS, so a
-- branch-scoped issuer saw only its own branch's last invoice and the chain
-- forked per branch. Serializing that read with an advisory lock would not
-- have fixed the fork: it would have serialized an RLS-narrowed read. The head
-- therefore has to come from somewhere that is org-wide by policy, and locking
-- the head row is also what serializes the issuers. No SECURITY DEFINER and no
-- scope elevation is involved anywhere on the request path.
--
-- Chains that already forked before this migration are not repaired: the head
-- is seeded from the org's latest hashed invoice, and linear continuity is
-- guaranteed from here onward.

CREATE TABLE IF NOT EXISTS "document_sequences" (
	"org_id" varchar(26) NOT NULL,
	-- The code prefix (INV, RCP, JE, EST, REQ, PO, INS-CLM, NWM, NRQ, NQT, NOR),
	-- or INV-CHAIN for the invoice hash-chain head.
	"doc_type" varchar(16) NOT NULL,
	-- The calendar year for the yearly formats; 0 = never resets.
	"period" integer NOT NULL,
	-- The last number handed out (INV-CHAIN: the number of invoices chained).
	"last_value" bigint NOT NULL,
	-- INV-CHAIN only: hash_self of the last issued invoice. NULL = empty chain.
	"chain_hash" varchar(64),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_sequences_pk" PRIMARY KEY ("org_id","doc_type","period"),
	CONSTRAINT "document_sequences_period_valid" CHECK ("period" = 0 OR "period" BETWEEN 2000 AND 9999),
	CONSTRAINT "document_sequences_last_value_non_negative" CHECK ("last_value" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_sequences" ADD CONSTRAINT "document_sequences_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "document_sequences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_sequences" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Org isolation only. No r_branch, on purpose — see the header: the counter
-- and the chain head belong to the organization, and a branch-narrowed view of
-- them is the bug this migration exists to remove.
CREATE POLICY p_tenant ON "document_sequences" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
-- Deny-by-default for the `self` scope (0014's discipline, and
-- tests/customer-self-scope.test.ts requires it of every RLS table outside
-- the plumbing list). A customer creates no coded documents (rbac: invoices
-- 'v', payments ''), so there is nothing here for a portal login to advance.
CREATE POLICY r_self ON "document_sequences" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
-- The invariants are triggers rather than a REVOKE: scripts/migrate.ts
-- re-GRANTs select/insert/update/delete on every table after each migrate, so
-- a privilege taken away here would not stick.
--
-- Monotonic: a counter that goes backwards reissues numbers, and a chain head
-- that goes back to NULL restarts the chain.
CREATE OR REPLACE FUNCTION document_sequences_monotonic() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF NEW.last_value < OLD.last_value THEN
    RAISE EXCEPTION 'document_sequences: % % % may not go backwards (% -> %)',
      OLD.org_id, OLD.doc_type, OLD.period, OLD.last_value, NEW.last_value
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.chain_hash IS NOT NULL AND NEW.chain_hash IS NULL THEN
    RAISE EXCEPTION 'document_sequences: the % chain head may not be cleared', OLD.doc_type
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.org_id <> OLD.org_id OR NEW.doc_type <> OLD.doc_type OR NEW.period <> OLD.period THEN
    RAISE EXCEPTION 'document_sequences: a counter row may not be re-keyed'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER document_sequences_monotonic BEFORE UPDATE ON "document_sequences"
  FOR EACH ROW EXECUTE FUNCTION document_sequences_monotonic();
--> statement-breakpoint
-- No delete, no truncate: a deleted counter row restarts at 1 and reissues
-- every number below the old value. Mirrors audit_log_is_immutable (0001/0011),
-- statement-level so TRUNCATE is refused on the same footing.
CREATE OR REPLACE FUNCTION document_sequences_no_delete() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'document_sequences rows are permanent: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER document_sequences_no_delete BEFORE DELETE ON "document_sequences"
  FOR EACH STATEMENT EXECUTE FUNCTION document_sequences_no_delete();
--> statement-breakpoint
CREATE TRIGGER document_sequences_no_truncate BEFORE TRUNCATE ON "document_sequences"
  FOR EACH STATEMENT EXECUTE FUNCTION document_sequences_no_delete();
--> statement-breakpoint
-- The single source of "seed the counters from the codes already issued".
-- Called below, and again at the end of scripts/seed.ts `seedAll()`: every
-- test and dev database is migrated first and seeded second, so without the
-- second call its counters would start at 1 underneath seeded REQ-0001,
-- PO-0001, INS-CLM-0001, NWM-0001, INV-2026-0142 …
--
--  - Platform scope only. Under a narrower scope it would read RLS-narrowed
--    maxima — a branch's view of the org's codes — which is the defect itself.
--    It never elevates scope; the caller (migration, seed) must already be
--    platform-scoped.
--  - Reads every row, soft-deleted ones included: the unique indexes are not
--    partial, so a deleted code still occupies its slot.
--  - Only codes matching the generated shape are counted. `\d{1,15}` keeps a
--    hand-typed 'EST-99999999999999999999' from overflowing bigint and
--    aborting the run; a code that does not match (INV-NEIGHBOUR-0001, a
--    user-typed code) is skipped, and cannot collide with a generated code
--    because a generated code always matches.
--  - GREATEST makes it monotonic and idempotent, so the monotonic trigger never
--    fires on a resync. A live INV-CHAIN head is authoritative and is never
--    rewound (ON CONFLICT DO NOTHING).
CREATE OR REPLACE FUNCTION document_sequences_resync() RETURNS void
  LANGUAGE plpgsql SET search_path = public, pg_catalog AS
$$
BEGIN
  IF app_scope() IS DISTINCT FROM 'platform' THEN
    RAISE EXCEPTION 'document_sequences_resync() requires the platform scope'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO document_sequences AS ds (org_id, doc_type, period, last_value)
  SELECT org_id, doc_type, period, max(value)
  FROM (
    SELECT org_id, 'INV' AS doc_type,
           substring(code from '^INV-(\d{4})-')::int AS period,
           substring(code from '-(\d{1,15})$')::bigint AS value
      FROM invoices WHERE code ~ '^INV-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'RCP', substring(code from '^RCP-(\d{4})-')::int,
           substring(code from '-(\d{1,15})$')::bigint
      FROM receipts WHERE code ~ '^RCP-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'JE', substring(code from '^JE-(\d{4})-')::int,
           substring(code from '-(\d{1,15})$')::bigint
      FROM journal_entries WHERE code ~ '^JE-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'EST', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM estimates WHERE code ~ '^EST-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'REQ', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM requisitions WHERE code ~ '^REQ-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'PO', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM purchase_orders WHERE code ~ '^PO-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'INS-CLM', 0, substring(claim_number from '-(\d{1,15})$')::bigint
      FROM insurance_claims WHERE claim_number ~ '^INS-CLM-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NWM', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_members WHERE code ~ '^NWM-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NRQ', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_requests WHERE code ~ '^NRQ-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NQT', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_quotations WHERE code ~ '^NQT-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NOR', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_orders WHERE code ~ '^NOR-\d{1,15}$'
  ) AS issued
  -- The yearly patterns admit any four digits; the table's CHECK admits
  -- 2000..9999. A code outside that window is not one this system generated.
  WHERE period = 0 OR period BETWEEN 2000 AND 9999
  GROUP BY org_id, doc_type, period
  ON CONFLICT (org_id, doc_type, period) DO UPDATE
    SET last_value = GREATEST(ds.last_value, EXCLUDED.last_value),
        updated_at = now();

  INSERT INTO document_sequences (org_id, doc_type, period, last_value, chain_hash)
  SELECT DISTINCT ON (org_id)
         org_id, 'INV-CHAIN', 0, count(*) OVER (PARTITION BY org_id), hash_self
    FROM invoices
   WHERE hash_self IS NOT NULL
   ORDER BY org_id, issued_at DESC NULLS LAST, id DESC
  ON CONFLICT (org_id, doc_type, period) DO NOTHING;
END;
$$;
--> statement-breakpoint
-- The migrator runs every pending migration in one transaction, as the admin
-- role — which in CI is deliberately not a superuser, so FORCE RLS applies to
-- it and the resync needs the platform scope to see every tenant. The scope is
-- reset afterwards so a later migration in the same run does not inherit it.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
SELECT document_sequences_resync();
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
