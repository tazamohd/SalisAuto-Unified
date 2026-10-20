-- MM-08 · Customer notification preferences, per channel and per event, and the
-- marketing-consent record that is the PDPL evidence for them.
--
-- Two tables, because two different things are being kept:
--
--   * `customer_notification_preferences` is CURRENT STATE: one row per
--     customer × channel × event, and a row that exists with `enabled = false`
--     is an opt-out. It is an ordinary mutable table — a customer changes their
--     mind, and the newest preference is the truth.
--
--   * `marketing_consent_records` is HISTORY: every grant and every withdrawal,
--     append-only, and never rewritten. Under PDPL a consent that can be
--     edited is not evidence of anything, so this table refuses UPDATE, DELETE
--     and TRUNCATE at the database, exactly as `audit_log` and
--     `loyalty_entries` do (`reject_append_only_mutation()`, 0044).
--
-- **Marketing defaults to OFF, and the database will not let it be turned on
-- without evidence.** Every other event has no row and is delivered; marketing
-- has no row and is NOT delivered, because marketing is the one purpose that
-- needs consent first rather than consent withheld. `customer_notification_
-- preferences_guard()` below enforces that: an INSERT or UPDATE making a
-- marketing row `enabled` is refused unless the most recent consent record for
-- that customer and channel is a grant. So the opt-in cannot be manufactured by
-- a route that forgot the consent step, and a withdrawal — which only ever sets
-- `enabled = false` — is never blocked by it.
--
-- Both tables carry the universal tenant columns and the RLS discipline since
-- 0001/0010/0014: ENABLE + FORCE, `p_tenant` permissive, `r_branch`
-- restrictive, and an `r_self` that narrows to the customer's own rows. The
-- policy bodies use the scalar-subquery form `(SELECT app_org())` that 0078
-- introduced and 0086 applied to the policies written after it — a bare call is
-- evaluated once per row and `tests/rls-initplan.test.ts` fails on one.
--
-- Org-level (`branch_id` null), so a customer reaches their own preferences
-- whichever branch their session carries.

-- ─────────────────────────────────────────── customer_notification_preferences
CREATE TABLE IF NOT EXISTS "customer_notification_preferences" (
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
	"channel" varchar(16) NOT NULL,
	"event" varchar(24) NOT NULL,
	"enabled" boolean NOT NULL,
	CONSTRAINT "customer_notification_preferences_channel_check" CHECK ("channel" IN ('email','sms','whatsapp')),
	CONSTRAINT "customer_notification_preferences_event_check" CHECK ("event" IN ('service','estimate','invoice','appointment','message','marketing'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_notification_preferences" ADD CONSTRAINT "customer_notification_preferences_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_notification_preferences" ADD CONSTRAINT "customer_notification_preferences_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One row per customer × channel × event. The dispatcher resolves "may I use
-- sms for marketing for these customers" against this index alone.
CREATE UNIQUE INDEX IF NOT EXISTS "customer_notification_preferences_scope_idx"
  ON "customer_notification_preferences" ("org_id","customer_id","channel","event");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_notification_preferences_org_idx"
  ON "customer_notification_preferences" ("org_id","channel","event","enabled");
--> statement-breakpoint
CREATE TRIGGER customer_notification_preferences_bump_version BEFORE UPDATE ON "customer_notification_preferences"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

-- ────────────────────────────────────────────────────── marketing_consent_records
-- The evidence. `decision` is `granted` or `withdrawn`; `policy_version` is the
-- notice wording the decision was taken against, so the record answers "consent
-- to which text", not only "consent, at some point". `locale` records the
-- language the notice was read in. `source` is where it was taken — only the
-- customer's own portal toggle exists today, and CHECK keeps it to that, so a
-- record cannot claim a collection it was not taken in.
CREATE TABLE IF NOT EXISTS "marketing_consent_records" (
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
	"channel" varchar(16) NOT NULL,
	"decision" varchar(16) NOT NULL,
	"policy_version" varchar(16) NOT NULL,
	"locale" varchar(8) NOT NULL,
	"source" varchar(24) DEFAULT 'portal_toggle' NOT NULL,
	CONSTRAINT "marketing_consent_records_channel_check" CHECK ("channel" IN ('email','sms','whatsapp')),
	CONSTRAINT "marketing_consent_records_decision_check" CHECK ("decision" IN ('granted','withdrawn')),
	CONSTRAINT "marketing_consent_records_locale_check" CHECK ("locale" IN ('ar','en')),
	CONSTRAINT "marketing_consent_records_source_check" CHECK ("source" IN ('portal_toggle')),
	CONSTRAINT "marketing_consent_records_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_consent_records" ADD CONSTRAINT "marketing_consent_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "marketing_consent_records" ADD CONSTRAINT "marketing_consent_records_customer_id_customers_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The latest decision for a customer × channel is what the dispatcher reads, so
-- that read is the index's leading column order.
CREATE INDEX IF NOT EXISTS "marketing_consent_records_latest_idx"
  ON "marketing_consent_records" ("org_id","customer_id","channel","created_at" DESC);
--> statement-breakpoint
CREATE TRIGGER marketing_consent_records_bump_version BEFORE UPDATE ON "marketing_consent_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER marketing_consent_records_no_update BEFORE UPDATE ON "marketing_consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER marketing_consent_records_no_delete BEFORE DELETE ON "marketing_consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER marketing_consent_records_no_truncate BEFORE TRUNCATE ON "marketing_consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();

-- ───────────────────── marketing may not be enabled without a recorded grant
-- The invariant that makes the consent record evidence rather than decoration:
-- an INSERT or UPDATE that turns a marketing preference ON is refused unless the
-- newest consent record for that customer and channel is a grant. Turning one OFF
-- is never checked, so a withdrawal is never blocked by this trigger — and it
-- cannot be bypassed either, because the only way to get `enabled = true` is
-- through a grant that was recorded first, in the same transaction.
CREATE OR REPLACE FUNCTION customer_notification_preferences_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  latest text;
BEGIN
  IF NEW."event" <> 'marketing' OR NOT NEW."enabled" THEN
    RETURN NEW;
  END IF;

  SELECT c."decision" INTO latest
    FROM "marketing_consent_records" c
   WHERE c."org_id" = NEW."org_id"
     AND c."customer_id" = NEW."customer_id"
     AND c."channel" = NEW."channel"
   ORDER BY c."created_at" DESC, c."id" DESC
   LIMIT 1;

  IF latest IS DISTINCT FROM 'granted' THEN
    RAISE EXCEPTION
      'marketing contact on % cannot be enabled for this customer without a recorded consent grant (latest decision: %)',
      NEW."channel", coalesce(latest, 'none')
      USING ERRCODE = 'check_violation', CONSTRAINT = 'customer_notification_preferences_marketing_consent';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER customer_notification_preferences_guard BEFORE INSERT OR UPDATE ON "customer_notification_preferences"
  FOR EACH ROW EXECUTE FUNCTION customer_notification_preferences_guard();

-- ─────────────────────────────────────────────────────────────── row security
ALTER TABLE "customer_notification_preferences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_notification_preferences" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_notification_preferences" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_notification_preferences" AS RESTRICTIVE FOR ALL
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
-- A customer reaches exactly their own preferences (0014's predicate); every
-- other scope is untouched here and reads the tenant's rows, because staff
-- dispatching a campaign must be able to see who has opted out of which
-- channel. What staff may not do is change them — the routes under
-- `/customer-app/notification-preferences` require the `self` scope.
CREATE POLICY r_self ON "customer_notification_preferences" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));
--> statement-breakpoint
ALTER TABLE "marketing_consent_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "marketing_consent_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "marketing_consent_records" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "marketing_consent_records" AS RESTRICTIVE FOR ALL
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
-- Same predicate as the preferences beside it: a customer reads their own
-- consent history, staff read it as evidence, nobody reads another's.
CREATE POLICY r_self ON "marketing_consent_records" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR customer_id = (SELECT app_customer()));