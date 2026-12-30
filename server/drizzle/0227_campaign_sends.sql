-- 0227 — campaigns that go out later, and by themselves (BOARD-030).
--
--   - `campaigns`: who it is for, what it says, when it goes, and why it did
--     not. All null on every existing campaign, which the job never touches.
--   - `campaign_messages`: one row per customer per send. It is what lets a
--     long send stop and go on without writing to anybody twice, and what a
--     later booking is counted against. It holds no number and no text: a
--     customer id, a channel and a time. It belongs to a campaign or to an
--     automated one, never both. A booking has one reminder; one that was
--     skipped does not count, so a booking moved to a later day still gets its
--     own.
--   - `campaign_settings`: one row per organization, with the three switches
--     (all off), the day of the last daily run and when the next send is due.
--     It is the only table the job may read across organizations, and it holds
--     nothing about any customer. The grant is the one 0119 built for the
--     expiry sweep: read only, for one named principal that no sign-in can
--     carry.
--
-- A message follows its customer: `r_customer` shows a caller held to a branch
-- the messages of the customers they may read. Customers and suppliers read
-- none of either table.

ALTER TABLE "campaigns"
  ADD COLUMN "audience" jsonb,
  ADD COLUMN "message" text,
  ADD COLUMN "scheduled_at" timestamp with time zone,
  ADD COLUMN "failure" varchar(24);
--> statement-breakpoint
CREATE UNIQUE INDEX "campaigns_org_id_key" ON "campaigns" USING btree ("org_id","id");
--> statement-breakpoint
CREATE INDEX "campaigns_scheduled_idx" ON "campaigns" USING btree ("org_id","scheduled_at")
  WHERE "scheduled_at" is not null;
--> statement-breakpoint
CREATE TABLE "campaign_messages" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"campaign_id" varchar(26),
	"automation" varchar(24),
	"customer_id" varchar(26) NOT NULL,
	"appointment_id" varchar(26),
	"channel" varchar(16) NOT NULL,
	"status" varchar(16) DEFAULT 'waiting' NOT NULL,
	"mock" boolean DEFAULT false NOT NULL,
	"sent_at" timestamp with time zone,
	CONSTRAINT "campaign_messages_source_chk" CHECK (("campaign_id" IS NULL) <> ("automation" IS NULL)),
	CONSTRAINT "campaign_messages_automation_chk" CHECK ("automation" IN ('service_due','booking_reminder','win_back')),
	CONSTRAINT "campaign_messages_booking_chk" CHECK (("appointment_id" IS NOT NULL) = ("automation" IS NOT DISTINCT FROM 'booking_reminder')),
	CONSTRAINT "campaign_messages_channel_chk" CHECK ("channel" IN ('sms','whatsapp')),
	CONSTRAINT "campaign_messages_status_chk" CHECK ("status" IN ('waiting','sending','sent','refused','skipped','unknown')),
	CONSTRAINT "campaign_messages_sent_chk" CHECK (("status" = 'sent') = ("sent_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD CONSTRAINT "campaign_messages_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD CONSTRAINT "campaign_messages_campaign_fk"
  FOREIGN KEY ("org_id","campaign_id") REFERENCES "public"."campaigns"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD CONSTRAINT "campaign_messages_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD CONSTRAINT "campaign_messages_appointment_fk"
  FOREIGN KEY ("org_id","appointment_id") REFERENCES "public"."appointments"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_messages_once_idx" ON "campaign_messages" ("org_id","campaign_id","customer_id")
  WHERE "campaign_id" is not null;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_messages_booking_idx" ON "campaign_messages" ("org_id","appointment_id")
  WHERE "appointment_id" is not null and "status" <> 'skipped';
--> statement-breakpoint
CREATE INDEX "campaign_messages_customer_idx" ON "campaign_messages" ("org_id","customer_id","sent_at");
--> statement-breakpoint
CREATE INDEX "campaign_messages_waiting_idx" ON "campaign_messages" ("org_id","id")
  WHERE "status" in ('waiting','sending');
--> statement-breakpoint
ALTER TABLE "campaign_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "campaign_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "campaign_messages" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "campaign_messages" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_customer ON "campaign_messages" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers));
--> statement-breakpoint
CREATE POLICY r_self ON "campaign_messages" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "campaign_messages" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER campaign_messages_bump_version BEFORE UPDATE ON "campaign_messages"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE "campaign_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"service_due_on" boolean DEFAULT false NOT NULL,
	"booking_reminder_on" boolean DEFAULT false NOT NULL,
	"win_back_on" boolean DEFAULT false NOT NULL,
	"last_daily_on" date,
	"next_send_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "campaign_settings" ADD CONSTRAINT "campaign_settings_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_settings_org_idx" ON "campaign_settings" ("org_id");
--> statement-breakpoint
ALTER TABLE "campaign_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "campaign_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "campaign_settings" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'platform'
    OR (SELECT app_scope()) = 'external'
    OR org_id = (SELECT app_org())
  )
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "campaign_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "campaign_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "campaign_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (SELECT app_user()) = 'campaign-send-job')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER campaign_settings_bump_version BEFORE UPDATE ON "campaign_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
