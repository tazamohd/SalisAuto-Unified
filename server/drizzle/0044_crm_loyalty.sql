-- ── BLK-013 wave 2 · pack AG ──
-- CRM / loyalty: a loyalty points ledger with its program settings, referral
-- codes and referrals, marketing-automation rules and their run log,
-- appointment reminders, and staff ↔ customer chat threads.
--
-- Every table carries the universal tenant columns and the same policy set
-- every tenant table has had since 0001/0014: tenant isolation permissive
-- (platform sees all, everyone else their own org), branch narrowing
-- restrictive, and an `r_self` restrictive policy — a flat deny unless a
-- customer legitimately reads the table, in which case the predicate ties the
-- row to `app_customer()`. `tests/customer-self-scope.test.ts` fails if any of
-- them is missing one.
--
-- Two of these tables are APPEND-ONLY in the database, not by convention:
-- `loyalty_entries` (the points ledger) and `chat_messages`. The same footing
-- audit_log stands on since 0011: statement-level triggers refuse UPDATE,
-- DELETE and TRUNCATE whether or not any row matches, so the refusal does not
-- depend on what RLS lets the caller see. `marketing_automation_runs` is a log
-- of what a run did and is append-only on the same terms. `scripts/migrate.ts`
-- also revokes UPDATE/DELETE on all three from the application role, so the
-- intent is visible in the grant table as well.

--> statement-breakpoint
CREATE OR REPLACE FUNCTION reject_append_only_mutation() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not permitted', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

-- ───────────────────────────────────────────────────────── loyalty program

--> statement-breakpoint
-- One row per organization: how much spend earns one point. An org with no
-- row has no program configured, and earning refuses rather than guessing a
-- rate. Integer halalas per point, so `points = floor(spend / rate)` is exact
-- integer arithmetic with no float anywhere in it.
CREATE TABLE IF NOT EXISTS "loyalty_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"earn_halalas_per_point" bigint NOT NULL,
	CONSTRAINT "loyalty_settings_rate_positive" CHECK ("earn_halalas_per_point" > 0)
);
--> statement-breakpoint
ALTER TABLE "loyalty_settings" ADD CONSTRAINT "loyalty_settings_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loyalty_settings_org_idx" ON "loyalty_settings" ("org_id");

--> statement-breakpoint
-- Tiers by lifetime points earned. A tier is reached at `min_lifetime_points`;
-- the tier a customer holds is the highest one whose threshold they meet.
CREATE TABLE IF NOT EXISTS "loyalty_tiers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(64) NOT NULL,
	"min_lifetime_points" integer NOT NULL,
	CONSTRAINT "loyalty_tiers_threshold_non_negative" CHECK ("min_lifetime_points" >= 0)
);
--> statement-breakpoint
ALTER TABLE "loyalty_tiers" ADD CONSTRAINT "loyalty_tiers_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "loyalty_tiers_org_threshold_idx" ON "loyalty_tiers" ("org_id","min_lifetime_points");

--> statement-breakpoint
-- The points ledger. Append-only; the balance is always SUM(points) and is
-- stored nowhere, so there is no cached figure to drift from the entries.
--
--   earn      points > 0. From a paid invoice (spend and invoice recorded,
--             one earn per invoice) or a referral reward.
--   redeem    points < 0. Spending points.
--   reversal  the negation of exactly one earlier entry, referenced by
--             `reverses_entry_id`. At most one reversal per entry (unique
--             partial index); a reversal cannot itself be reversed.
--   adjust    a staff correction, either sign, with a reason.
--
-- No entry may leave a customer's balance below zero. The guard trigger takes
-- a row lock on the customer before summing, so two concurrent redemptions
-- serialize on that lock and the second sees the first — the route takes the
-- same lock first so it can answer a clean 409, and the trigger is the
-- backstop that holds even for a write that bypasses the route.
CREATE TABLE IF NOT EXISTS "loyalty_entries" (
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
	"kind" varchar(16) NOT NULL,
	"points" integer NOT NULL,
	"source" varchar(16) NOT NULL,
	"spend_halalas" bigint,
	"invoice_id" varchar(26),
	"reverses_entry_id" varchar(26),
	"note" text,
	CONSTRAINT "loyalty_entries_kind_check" CHECK ("kind" IN ('earn','redeem','reversal','adjust')),
	CONSTRAINT "loyalty_entries_source_check" CHECK ("source" IN ('invoice','referral','staff')),
	CONSTRAINT "loyalty_entries_points_nonzero" CHECK ("points" <> 0),
	CONSTRAINT "loyalty_entries_earn_positive" CHECK ("kind" <> 'earn' OR "points" > 0),
	CONSTRAINT "loyalty_entries_redeem_negative" CHECK ("kind" <> 'redeem' OR "points" < 0),
	CONSTRAINT "loyalty_entries_reversal_link" CHECK (("kind" = 'reversal') = ("reverses_entry_id" IS NOT NULL)),
	CONSTRAINT "loyalty_entries_earn_source" CHECK (("kind" = 'earn') = ("source" IN ('invoice','referral'))),
	CONSTRAINT "loyalty_entries_invoice_link" CHECK (("source" = 'invoice') = ("invoice_id" IS NOT NULL)),
	CONSTRAINT "loyalty_entries_spend_only_invoice" CHECK (("source" = 'invoice') = ("spend_halalas" IS NOT NULL)),
	CONSTRAINT "loyalty_entries_spend_non_negative" CHECK ("spend_halalas" IS NULL OR "spend_halalas" >= 0),
	CONSTRAINT "loyalty_entries_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_customer_id_customers_id_fk"
  FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_invoice_id_invoices_id_fk"
  FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_reverses_entry_id_fk"
  FOREIGN KEY ("reverses_entry_id") REFERENCES "public"."loyalty_entries"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loyalty_entries_customer_idx" ON "loyalty_entries" ("org_id","customer_id","created_at");
--> statement-breakpoint
-- An entry is reversed at most once.
CREATE UNIQUE INDEX IF NOT EXISTS "loyalty_entries_reverses_idx" ON "loyalty_entries" ("reverses_entry_id")
  WHERE "reverses_entry_id" IS NOT NULL;
--> statement-breakpoint
-- An invoice earns points at most once.
CREATE UNIQUE INDEX IF NOT EXISTS "loyalty_entries_org_invoice_idx" ON "loyalty_entries" ("org_id","invoice_id")
  WHERE "kind" = 'earn' AND "invoice_id" IS NOT NULL;

--> statement-breakpoint
-- The ledger's own guard, run for every inserted entry:
--
--   1. Lock the customer row. Every ledger write for one customer serializes
--      here, which is what makes the balance check below safe under
--      concurrency (READ COMMITTED gives each statement in a plpgsql function
--      a fresh snapshot, so the SUM after the lock sees what the lock waited
--      for).
--   2. The entry takes the customer's branch, so whoever can see the customer
--      sees every entry of theirs and the balance cannot differ by viewer.
--   3. A reversal must negate exactly the entry it names, for the same
--      customer, and may not target another reversal.
--   4. No entry may leave the balance below zero.
CREATE OR REPLACE FUNCTION loyalty_entries_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  customer_branch varchar(26);
  original record;
  balance bigint;
BEGIN
  SELECT c.branch_id INTO customer_branch
    FROM customers c
   WHERE c.id = NEW.customer_id AND c.org_id = NEW.org_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'loyalty entry names a customer that is not visible in this organization'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  NEW.branch_id := customer_branch;

  IF NEW.kind = 'reversal' THEN
    SELECT e.kind, e.points, e.customer_id INTO original
      FROM loyalty_entries e
     WHERE e.id = NEW.reverses_entry_id AND e.org_id = NEW.org_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'a reversal must reference an existing entry'
        USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF original.kind = 'reversal' THEN
      RAISE EXCEPTION 'a reversal cannot itself be reversed'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'loyalty_entries_reversal_of_reversal';
    END IF;
    IF original.customer_id <> NEW.customer_id OR NEW.points <> -original.points THEN
      RAISE EXCEPTION 'a reversal must negate the entry it reverses, for the same customer'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'loyalty_entries_reversal_mirror';
    END IF;
  END IF;

  IF NEW.points < 0 THEN
    SELECT coalesce(sum(e.points), 0) INTO balance
      FROM loyalty_entries e
     WHERE e.org_id = NEW.org_id AND e.customer_id = NEW.customer_id;
    IF balance + NEW.points < 0 THEN
      RAISE EXCEPTION 'loyalty balance cannot go below zero (balance %, entry %)', balance, NEW.points
        USING ERRCODE = 'check_violation', CONSTRAINT = 'loyalty_entries_balance_non_negative';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_guard BEFORE INSERT ON "loyalty_entries"
  FOR EACH ROW EXECUTE FUNCTION loyalty_entries_guard();
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_no_update BEFORE UPDATE ON "loyalty_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_no_delete BEFORE DELETE ON "loyalty_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_no_truncate BEFORE TRUNCATE ON "loyalty_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();

-- ─────────────────────────────────────────────────────────────── referrals

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "referral_codes" (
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
	"code" varchar(16) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_customer_id_customers_id_fk"
  FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referral_codes_org_code_idx" ON "referral_codes" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referral_codes_org_customer_idx" ON "referral_codes" ("org_id","customer_id")
  WHERE "deleted_at" IS NULL;

--> statement-breakpoint
-- A referral: who referred whom, through which code, and — once rewarded —
-- the loyalty ledger entry that paid the reward. `rewarded` and a reward entry
-- imply each other; a customer is referred at most once while that referral
-- is live; nobody refers themselves.
CREATE TABLE IF NOT EXISTS "referrals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"referral_code_id" varchar(26) NOT NULL,
	"referrer_customer_id" varchar(26) NOT NULL,
	"referred_customer_id" varchar(26) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"reward_entry_id" varchar(26),
	"rewarded_at" timestamp with time zone,
	CONSTRAINT "referrals_status_check" CHECK ("status" IN ('pending','rewarded','cancelled')),
	CONSTRAINT "referrals_not_self" CHECK ("referrer_customer_id" <> "referred_customer_id"),
	CONSTRAINT "referrals_reward_link" CHECK (("status" = 'rewarded') = ("reward_entry_id" IS NOT NULL)),
	CONSTRAINT "referrals_rewarded_at" CHECK (("status" = 'rewarded') = ("rewarded_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_code_id_fk"
  FOREIGN KEY ("referral_code_id") REFERENCES "public"."referral_codes"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_fk"
  FOREIGN KEY ("referrer_customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_fk"
  FOREIGN KEY ("referred_customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_reward_entry_fk"
  FOREIGN KEY ("reward_entry_id") REFERENCES "public"."loyalty_entries"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_org_referred_idx" ON "referrals" ("org_id","referred_customer_id")
  WHERE "status" <> 'cancelled' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_reward_entry_idx" ON "referrals" ("reward_entry_id")
  WHERE "reward_entry_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "referrals_org_status_idx" ON "referrals" ("org_id","status");

-- ──────────────────────────────────────────────────── marketing automation

--> statement-breakpoint
-- A rule: when to message whom, on which channel, with what text.
-- `trigger_days` is the rule's one parameter — days inactive, days since the
-- last visit, days since the last service — and `birthday` takes none.
CREATE TABLE IF NOT EXISTS "marketing_automation_rules" (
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
	"trigger" varchar(24) NOT NULL,
	"trigger_days" integer,
	"channel" varchar(16) NOT NULL,
	"template" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "marketing_automation_rules_trigger_check" CHECK ("trigger" IN ('service_due','after_visit','birthday','inactive_days')),
	CONSTRAINT "marketing_automation_rules_channel_check" CHECK ("channel" IN ('sms','whatsapp')),
	CONSTRAINT "marketing_automation_rules_days_range" CHECK ("trigger_days" IS NULL OR "trigger_days" BETWEEN 1 AND 3650),
	CONSTRAINT "marketing_automation_rules_days_required" CHECK (("trigger" = 'birthday') = ("trigger_days" IS NULL)),
	CONSTRAINT "marketing_automation_rules_template_length" CHECK (char_length("template") BETWEEN 1 AND 1000)
);
--> statement-breakpoint
ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "marketing_automation_rules_org_idx" ON "marketing_automation_rules" ("org_id","enabled");

--> statement-breakpoint
-- What one run of a rule did. `matched` is the audience the rule resolved;
-- `dispatched` is how many messages the transport accepted. No status says
-- `delivered`: nothing in this deployment can observe a delivery.
CREATE TABLE IF NOT EXISTS "marketing_automation_runs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"rule_id" varchar(26) NOT NULL,
	"status" varchar(24) NOT NULL,
	"matched" integer NOT NULL,
	"dispatched" integer NOT NULL,
	"mock" boolean DEFAULT false NOT NULL,
	"detail" text,
	CONSTRAINT "marketing_automation_runs_status_check" CHECK ("status" IN ('sent_mock','accepted','refused_unconfigured','failed','no_audience','unsupported_trigger')),
	CONSTRAINT "marketing_automation_runs_counts" CHECK ("matched" >= 0 AND "dispatched" >= 0 AND "dispatched" <= "matched")
);
--> statement-breakpoint
ALTER TABLE "marketing_automation_runs" ADD CONSTRAINT "marketing_automation_runs_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "marketing_automation_runs" ADD CONSTRAINT "marketing_automation_runs_rule_fk"
  FOREIGN KEY ("rule_id") REFERENCES "public"."marketing_automation_rules"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "marketing_automation_runs_rule_idx" ON "marketing_automation_runs" ("org_id","rule_id","created_at");
--> statement-breakpoint
CREATE TRIGGER marketing_automation_runs_no_update BEFORE UPDATE ON "marketing_automation_runs"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER marketing_automation_runs_no_delete BEFORE DELETE ON "marketing_automation_runs"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER marketing_automation_runs_no_truncate BEFORE TRUNCATE ON "marketing_automation_runs"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();

-- ───────────────────────────────────────────────── appointment reminders

--> statement-breakpoint
-- A reminder for one real appointment, `offset_minutes` before it starts.
-- Nothing in this deployment runs a scheduler, so `send_at` is when the
-- reminder falls due, not when something will send it: a reminder is sent
-- when staff send it, and its status is what the transport answered.
CREATE TABLE IF NOT EXISTS "appointment_reminders" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"appointment_id" varchar(26) NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"offset_minutes" integer NOT NULL,
	"send_at" timestamp with time zone NOT NULL,
	"status" varchar(24) DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"mock" boolean,
	"detail" text,
	CONSTRAINT "appointment_reminders_channel_check" CHECK ("channel" IN ('sms','whatsapp')),
	CONSTRAINT "appointment_reminders_status_check" CHECK ("status" IN ('queued','sent_mock','accepted','refused_unconfigured','failed')),
	CONSTRAINT "appointment_reminders_offset_range" CHECK ("offset_minutes" BETWEEN 5 AND 10080),
	CONSTRAINT "appointment_reminders_attempts_non_negative" CHECK ("attempts" >= 0),
	CONSTRAINT "appointment_reminders_attempted" CHECK (("status" = 'queued' AND "attempts" = 0) OR ("status" <> 'queued' AND "attempts" > 0 AND "last_attempt_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_appointment_fk"
  FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "appointment_reminders" ADD CONSTRAINT "appointment_reminders_customer_fk"
  FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "appointment_reminders_org_slot_idx"
  ON "appointment_reminders" ("org_id","appointment_id","channel","offset_minutes")
  WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_reminders_org_status_idx" ON "appointment_reminders" ("org_id","status","send_at");

-- ─────────────────────────────────────────────────────────────────── chat

--> statement-breakpoint
-- A conversation with one customer. Unlike `support_tickets.thread` — jsonb
-- of unvalidated shape — every message here is a row with a real author and a
-- server-set timestamp.
CREATE TABLE IF NOT EXISTS "chat_threads" (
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
	"subject" varchar(200) NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"last_message_at" timestamp with time zone,
	CONSTRAINT "chat_threads_status_check" CHECK ("status" IN ('open','closed'))
);
--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_customer_fk"
  FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_threads_org_idx" ON "chat_threads" ("org_id","status","last_message_at");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "chat_messages" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"thread_id" varchar(26) NOT NULL,
	"author_user_id" varchar(26) NOT NULL,
	"author_name" varchar(200) NOT NULL,
	"author_role" varchar(24) NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "chat_messages_body_length" CHECK (char_length(btrim("body")) BETWEEN 1 AND 4000),
	CONSTRAINT "chat_messages_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_thread_fk"
  FOREIGN KEY ("thread_id") REFERENCES "public"."chat_threads"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chat_messages_thread_idx" ON "chat_messages" ("org_id","thread_id","created_at");
--> statement-breakpoint
CREATE TRIGGER chat_messages_no_update BEFORE UPDATE ON "chat_messages"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER chat_messages_no_delete BEFORE DELETE ON "chat_messages"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER chat_messages_no_truncate BEFORE TRUNCATE ON "chat_messages"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();

-- ────────────────────────────────────────────────────────── row security

--> statement-breakpoint
-- Written out per table rather than generated in a DO loop, so each table's
-- policies are readable here and visible to the docs extractor.
-- What a self-scoped principal (a customer portal login) may reach: the
-- program's own terms (earn rate, tier thresholds) are nobody's private data;
-- their own ledger entries and chat threads narrow on `app_customer()`; a
-- thread's messages narrow through the thread, whose subquery runs under the
-- caller's own RLS. Every other table is denied to `self` (0014's discipline).
ALTER TABLE "loyalty_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loyalty_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loyalty_settings" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loyalty_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "loyalty_settings" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (true))
  WITH CHECK (app_scope() <> 'self' OR (true));
--> statement-breakpoint
ALTER TABLE "loyalty_tiers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loyalty_tiers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loyalty_tiers" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loyalty_tiers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "loyalty_tiers" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (true))
  WITH CHECK (app_scope() <> 'self' OR (true));
--> statement-breakpoint
ALTER TABLE "loyalty_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "loyalty_entries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "loyalty_entries" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "loyalty_entries" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "loyalty_entries" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
--> statement-breakpoint
ALTER TABLE "referral_codes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "referral_codes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "referral_codes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "referral_codes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "referral_codes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (false))
  WITH CHECK (app_scope() <> 'self' OR (false));
--> statement-breakpoint
ALTER TABLE "referrals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "referrals" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "referrals" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "referrals" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "referrals" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (false))
  WITH CHECK (app_scope() <> 'self' OR (false));
--> statement-breakpoint
ALTER TABLE "marketing_automation_rules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "marketing_automation_rules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "marketing_automation_rules" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "marketing_automation_rules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "marketing_automation_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (false))
  WITH CHECK (app_scope() <> 'self' OR (false));
--> statement-breakpoint
ALTER TABLE "marketing_automation_runs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "marketing_automation_runs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "marketing_automation_runs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "marketing_automation_runs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "marketing_automation_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (false))
  WITH CHECK (app_scope() <> 'self' OR (false));
--> statement-breakpoint
ALTER TABLE "appointment_reminders" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_reminders" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "appointment_reminders" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_reminders" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "appointment_reminders" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (false))
  WITH CHECK (app_scope() <> 'self' OR (false));
--> statement-breakpoint
ALTER TABLE "chat_threads" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "chat_threads" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "chat_threads" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "chat_threads" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "chat_threads" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_id = app_customer()))
  WITH CHECK (app_scope() <> 'self' OR (customer_id = app_customer()));
--> statement-breakpoint
ALTER TABLE "chat_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "chat_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "chat_messages" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "chat_messages" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "chat_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (thread_id IN (SELECT id FROM chat_threads)))
  WITH CHECK (app_scope() <> 'self' OR (thread_id IN (SELECT id FROM chat_threads)));

--> statement-breakpoint
-- A reminder is visible only where its appointment is. `appointments` already
-- narrows the `own`/`assigned` scopes to the technician's own bookings
-- (0014's `r_own`), and a reminder row names the customer and the slot — so a
-- technician holding `appointments: v` must not read the branch's reminder log
-- through a table that forgot that narrowing. The subquery runs under the
-- caller's own RLS, so the reminder inherits every rule the appointment has.
CREATE POLICY r_appointment ON "appointment_reminders" AS RESTRICTIVE FOR ALL
  USING (appointment_id IN (SELECT id FROM appointments))
  WITH CHECK (appointment_id IN (SELECT id FROM appointments));

--> statement-breakpoint
-- Version bumps on the tables that take updates. The three append-only tables
-- are refused UPDATE outright, so they carry no bump trigger.
CREATE TRIGGER loyalty_settings_bump_version BEFORE UPDATE ON "loyalty_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER loyalty_tiers_bump_version BEFORE UPDATE ON "loyalty_tiers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER referral_codes_bump_version BEFORE UPDATE ON "referral_codes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER referrals_bump_version BEFORE UPDATE ON "referrals"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER marketing_automation_rules_bump_version BEFORE UPDATE ON "marketing_automation_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER appointment_reminders_bump_version BEFORE UPDATE ON "appointment_reminders"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER chat_threads_bump_version BEFORE UPDATE ON "chat_threads"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
