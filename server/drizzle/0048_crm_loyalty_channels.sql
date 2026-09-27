-- CRM, loyalty and customer channels (BLK-013 wave 2, pack AG). Thirteen
-- screens showed an honest GAP state because nothing recorded what they
-- describe. Six tables, one column and one restated policy change that:
--
--   loyalty_entries     the points ledger. Append-only: earn · redeem ·
--                       adjust · expire. A customer's balance is the SUM of
--                       their entries, derived on every read and never stored,
--                       so it cannot drift from the history it comes from.
--   referrals           who referred whom, invited → converted → rewarded.
--   marketing_automation_rules  marketing rules that trigger on recorded events
--                       (service due, lapsed) and enqueue messages.
--   customer_messages   every message a rule addressed to a customer, with the
--                       delivery state the transport actually reported.
--   call_logs           calls as the agent records them. There is no
--                       telephony integration: nothing here is auto-captured.
--   refunds             money given back against a recorded payment, with an
--                       approval lifecycle and a reversing ledger posting.
--   canned_jobs.customer_visible
--                       the workshop's decision to offer a priced package in
--                       the customer app's marketplace. Default false: nothing
--                       the shop has not published is shown to a customer.
--
-- ─── What is recorded, derived, configured ─────────────────────────────────
--
-- Derived, never stored: a loyalty balance (sum of points), lifetime earned
-- points and the tier they reach, the monetary value of a balance, the points
-- that have aged past expiry, a refund's refundable remainder (the payment
-- less every live refund against it).
--
-- Configured, never guessed (ORG_DECISIONS, no defaults — D-140..D-144): the
-- earn rate, the value of a point, tier thresholds, point expiry, the
-- referral reward. Unset, no points are earned automatically, nothing
-- expires, no tier is shown and no referral can be marked rewarded.
--
-- Server-derived from the transition, never accepted as input: every
-- `*_at`/`*_by` on referrals and refunds, a redemption's value, a refund's
-- customer (from its invoice) and its journal entry.
--
-- Money is `bigint` halalas. Points are integers — not money — and signed by
-- kind, which a CHECK pins so a redemption can never add to a balance.
--
-- Branch: loyalty entries and customer messages are organization-wide
-- (`branch_id` NULL) because a balance summed under a branch-narrowed view
-- would be a different, wrong balance. Refunds take their invoice's branch, so
-- whoever can see the invoice sees every refund against it.

ALTER TABLE "canned_jobs" ADD COLUMN IF NOT EXISTS "customer_visible" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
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
	"kind" varchar(8) NOT NULL,
	"points" integer NOT NULL,
	"invoice_id" varchar(26),
	"value_halalas" bigint,
	"reason" text,
	"actor_name" varchar(200)
);
--> statement-breakpoint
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
	"code" varchar(16) NOT NULL,
	"referrer_customer_id" varchar(26) NOT NULL,
	"referred_customer_id" varchar(26),
	"referred_name" varchar(200) NOT NULL,
	"referred_phone" varchar(32),
	"status" varchar(16) DEFAULT 'invited' NOT NULL,
	"converted_at" timestamp with time zone,
	"rewarded_at" timestamp with time zone,
	"rewarded_by" varchar(26),
	"reward_halalas" bigint,
	"cancelled_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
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
	"code" varchar(16) NOT NULL,
	"name" varchar(200) NOT NULL,
	"trigger" varchar(24) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"campaign_id" varchar(26),
	"message" text NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"last_run_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_messages" (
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
	"rule_id" varchar(26),
	"campaign_id" varchar(26),
	"trigger_key" varchar(64),
	"channel" varchar(16) NOT NULL,
	"body" text NOT NULL,
	"status" varchar(16) NOT NULL,
	"dispatched_at" timestamp with time zone,
	"transport_mock" boolean,
	"failure_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "call_logs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"customer_id" varchar(26),
	"caller_name" varchar(200) NOT NULL,
	"phone" varchar(32),
	"direction" varchar(8) NOT NULL,
	"outcome" varchar(16) NOT NULL,
	"subject" varchar(200) NOT NULL,
	"notes" text,
	"called_at" timestamp with time zone NOT NULL,
	"duration_seconds" integer,
	"follow_up_task_id" varchar(26),
	"support_ticket_id" varchar(26),
	"agent_user_id" varchar(26) NOT NULL,
	"agent_name" varchar(200) NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "refunds" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"payment_id" varchar(26) NOT NULL,
	"customer_id" varchar(26),
	"amount_halalas" bigint NOT NULL,
	"method" varchar(40) NOT NULL,
	"reason" text NOT NULL,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"requested_by" varchar(26) NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_by" varchar(26),
	"approved_at" timestamp with time zone,
	"rejected_by" varchar(26),
	"rejected_at" timestamp with time zone,
	"rejection_reason" text,
	"paid_by" varchar(26),
	"paid_at" timestamp with time zone,
	"journal_entry_id" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- References. Plain references to the key: every writer resolves each id
-- inside the request's RLS-scoped transaction first, so a foreign or unknown
-- id is refused as `not_found` before it reaches a constraint.
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_invoice_id_fk"
    FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_customer_id_fk"
    FOREIGN KEY ("referrer_customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_customer_id_fk"
    FOREIGN KEY ("referred_customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_campaign_id_fk"
    FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_rule_id_fk"
    FOREIGN KEY ("rule_id") REFERENCES "public"."marketing_automation_rules"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_campaign_id_fk"
    FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_follow_up_task_id_fk"
    FOREIGN KEY ("follow_up_task_id") REFERENCES "public"."crm_tasks"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_support_ticket_id_fk"
    FOREIGN KEY ("support_ticket_id") REFERENCES "public"."support_tickets"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_invoice_id_fk"
    FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_fk"
    FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_journal_entry_id_fk"
    FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The invariants that hold whatever a writer does.
--
-- Points are signed by kind: an earn adds, a redemption and an expiry take
-- away, an adjustment may go either way but is never zero. An earn names the
-- invoice it was earned on, an adjustment says why.
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_kind_known" CHECK (kind IN ('earn','redeem','adjust','expire'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_points_signed" CHECK (
    (kind = 'earn' AND points > 0 AND invoice_id IS NOT NULL)
    OR (kind IN ('redeem','expire') AND points < 0)
    OR (kind = 'adjust' AND points <> 0 AND reason IS NOT NULL)
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_value_non_negative" CHECK (value_halalas IS NULL OR value_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One earn per invoice: paying an invoice twice over, or earning on it by hand
-- after it earned automatically, cannot award its points twice.
CREATE UNIQUE INDEX IF NOT EXISTS "loyalty_entries_one_earn_per_invoice" ON "loyalty_entries" ("org_id","invoice_id")
  WHERE "kind" = 'earn';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loyalty_entries_customer_idx" ON "loyalty_entries" ("org_id","customer_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_status_known" CHECK (status IN ('invited','converted','rewarded','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_not_self" CHECK (referred_customer_id IS NULL OR referred_customer_id <> referrer_customer_id);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_converted_has_customer" CHECK (status NOT IN ('converted','rewarded') OR referred_customer_id IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_reward_non_negative" CHECK (reward_halalas IS NULL OR reward_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_org_code_idx" ON "referrals" ("org_id","code");
--> statement-breakpoint
-- A person is referred once: two referrers cannot both be rewarded for the
-- same new customer.
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_one_per_referred" ON "referrals" ("org_id","referred_customer_id")
  WHERE "referred_customer_id" IS NOT NULL AND "status" <> 'cancelled' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "referrals_org_idx" ON "referrals" ("org_id","branch_id","status");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_trigger_known" CHECK (trigger IN ('service_due','lapsed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_channel_known" CHECK (channel IN ('in_app','sms','whatsapp'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_status_known" CHECK (status IN ('draft','active','paused','archived'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_automation_rules" ADD CONSTRAINT "marketing_automation_rules_message_ck" CHECK (length(btrim(message)) > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_automation_rules_org_code_idx" ON "marketing_automation_rules" ("org_id","code");
--> statement-breakpoint
-- `delivered` belongs to the in-app channel only: a message in the customer's
-- own feed is delivered by being there. An SMS or WhatsApp message is at most
-- `dispatched` (a provider accepted it), because nothing reports delivery.
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_channel_known" CHECK (channel IN ('in_app','sms','whatsapp'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_status_known" CHECK (
    (channel = 'in_app' AND status = 'delivered')
    OR (channel <> 'in_app' AND status IN ('queued','dispatched','failed'))
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_messages" ADD CONSTRAINT "customer_messages_dispatch_stamped" CHECK (status <> 'dispatched' OR (dispatched_at IS NOT NULL AND transport_mock IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A rule reaches a customer once per occurrence of its trigger (the service
-- due date, the lapse date): running it again does not message them again.
CREATE UNIQUE INDEX IF NOT EXISTS "customer_messages_once_per_trigger" ON "customer_messages" ("org_id","rule_id","customer_id","trigger_key")
  WHERE "rule_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_messages_customer_idx" ON "customer_messages" ("org_id","customer_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_direction_known" CHECK (direction IN ('inbound','outbound'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_outcome_known" CHECK (outcome IN ('resolved','follow_up','booked','no_answer','voicemail','wrong_number'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_duration_non_negative" CHECK (duration_seconds IS NULL OR duration_seconds >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "call_logs_org_code_idx" ON "call_logs" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "call_logs_org_idx" ON "call_logs" ("org_id","branch_id","called_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_amount_positive" CHECK (amount_halalas > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_status_known" CHECK (status IN ('requested','approved','paid','rejected'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Segregation of duties, held by the database as well as the route: whoever
-- asked for the refund cannot be the one who approved it.
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_approver_differs" CHECK (approved_by IS NULL OR approved_by <> requested_by);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_paid_is_posted" CHECK (status <> 'paid' OR (paid_at IS NOT NULL AND journal_entry_id IS NOT NULL AND approved_by IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "refunds_org_code_idx" ON "refunds" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refunds_payment_idx" ON "refunds" ("org_id","payment_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refunds_org_idx" ON "refunds" ("org_id","branch_id","status");
--> statement-breakpoint
-- The loyalty ledger is append-only for everyone, the table owner included —
-- the same footing as `audit_log` (0001). A wrong entry is corrected by an
-- `adjust` entry that says why, never by rewriting history, so the balance a
-- customer saw yesterday can always be reconstructed. (No bump_version
-- trigger: there is no update for it to count.)
CREATE OR REPLACE FUNCTION loyalty_entries_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  RAISE EXCEPTION 'loyalty_entries is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_immutable BEFORE UPDATE OR DELETE ON "loyalty_entries"
  FOR EACH ROW EXECUTE FUNCTION loyalty_entries_is_immutable();
--> statement-breakpoint
CREATE TRIGGER loyalty_entries_no_truncate BEFORE TRUNCATE ON "loyalty_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION loyalty_entries_is_immutable();
--> statement-breakpoint
-- RLS, written out literally per table (see 0025/0033): tenant isolation
-- permissive, branch narrowing restrictive, and the two portal personas:
--
--   r_self      the customer. loyalty_entries, customer_messages and refunds
--               narrow to the customer's own rows for reading
--               (`customer_id = app_customer()`) and refuse every write — the
--               customer's wallet and notifications read them, nothing a
--               customer does creates one. referrals, marketing_automation_rules and
--               call_logs deny the customer outright.
--   r_external  the supplier. Denied on all six.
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
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "loyalty_entries" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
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
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "referrals" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER referrals_bump_version BEFORE UPDATE ON "referrals"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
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
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "marketing_automation_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER marketing_automation_rules_bump_version BEFORE UPDATE ON "marketing_automation_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "customer_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_messages" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_messages" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "customer_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "customer_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER customer_messages_bump_version BEFORE UPDATE ON "customer_messages"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "call_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "call_logs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "call_logs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "call_logs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "call_logs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "call_logs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER call_logs_bump_version BEFORE UPDATE ON "call_logs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "refunds" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "refunds" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "refunds" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "refunds" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "refunds" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR customer_id = app_customer())
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "refunds" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER refunds_bump_version BEFORE UPDATE ON "refunds"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- canned_jobs: 0020 denied the customer outright ("a customer has no more
-- business browsing the shop's price list than the parts catalog's cost
-- column"). That stays the rule for every package the workshop has *not*
-- published. A package it has chosen to offer in the customer app — active,
-- not deleted, `customer_visible` — becomes readable to a customer, and only
-- readable: the WITH CHECK leg is unchanged, so a customer still writes
-- nothing here. `canned_job_lines` stays denied: the bundle's line-by-line
-- breakdown is the shop's working, and the marketplace shows a package's name,
-- description and price only.
DROP POLICY IF EXISTS r_self ON "canned_jobs";
--> statement-breakpoint
CREATE POLICY r_self ON "canned_jobs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR (customer_visible AND active AND deleted_at IS NULL))
  WITH CHECK (app_scope() <> 'self');
