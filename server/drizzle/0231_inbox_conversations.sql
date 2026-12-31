-- 0231 — who holds an inbox conversation, whether it is closed, what each
-- member of staff has read, and the workshop's quick replies (BOARD-058).
--
--   - `inbox_conversations` holds the owner of a chat or portal conversation:
--     the first member of staff to reply, or whoever took it over since. A
--     conversation nobody has answered has no row. Calls have none either: the
--     call log says who took the call and whether it needs a follow-up.
--   - `closed_through` is when the newest message was written that whoever
--     closed a PORTAL conversation had seen. The conversation is closed while
--     no message from the customer is newer, so their next message reopens it
--     with nothing to write under the customer's own login. A chat keeps
--     `chat_threads.status`; the check holds the two apart.
--   - `inbox_reads` is one reader's own mark on one customer's portal
--     messages. Nobody else reads it.
--   - `inbox_quick_replies` are the workshop's own sentences, in both
--     languages. The table starts empty.
--
-- All three are the workshop's. A customer (`self`) and a supplier or link
-- principal (`external`) read none. The first two follow their customer, as
-- `customer_notes` does (0220): `branch_id` stays null and `r_customer` shows a
-- caller held to a branch the rows of the customers they may read. None of the
-- three holds the customer's name, number or words.

CREATE TABLE "inbox_conversations" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"channel" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"owner_id" varchar(26),
	"closed_through" timestamp with time zone,
	CONSTRAINT "inbox_conversations_channel" CHECK ("channel" IN ('chat','portal')),
	CONSTRAINT "inbox_conversations_portal_only" CHECK ("channel" = 'portal' OR "closed_through" IS NULL),
	CONSTRAINT "inbox_conversations_portal_subject" CHECK ("channel" <> 'portal' OR "subject_id" = "customer_id")
);
--> statement-breakpoint
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_conversations_subject_key" ON "inbox_conversations" ("org_id","channel","subject_id");
--> statement-breakpoint
ALTER TABLE "inbox_conversations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "inbox_conversations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "inbox_conversations" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "inbox_conversations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_customer ON "inbox_conversations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers));
--> statement-breakpoint
CREATE POLICY r_self ON "inbox_conversations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "inbox_conversations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER inbox_conversations_bump_version BEFORE UPDATE ON "inbox_conversations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE "inbox_reads" (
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
	"user_id" varchar(26) NOT NULL,
	"read_through" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inbox_reads" ADD CONSTRAINT "inbox_reads_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "inbox_reads" ADD CONSTRAINT "inbox_reads_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_reads_reader_key" ON "inbox_reads" ("org_id","user_id","customer_id");
--> statement-breakpoint
ALTER TABLE "inbox_reads" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "inbox_reads" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "inbox_reads" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "inbox_reads" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_customer ON "inbox_reads" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers));
--> statement-breakpoint
CREATE POLICY r_reader ON "inbox_reads" AS RESTRICTIVE FOR ALL
  USING (user_id = (SELECT app_user()))
  WITH CHECK (user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_self ON "inbox_reads" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "inbox_reads" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER inbox_reads_bump_version BEFORE UPDATE ON "inbox_reads"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE "inbox_quick_replies" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"text_ar" varchar(300) NOT NULL,
	"text_en" varchar(300) NOT NULL,
	CONSTRAINT "inbox_quick_replies_text" CHECK (btrim("text_ar") <> '' AND btrim("text_en") <> '')
);
--> statement-breakpoint
ALTER TABLE "inbox_quick_replies" ADD CONSTRAINT "inbox_quick_replies_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "inbox_quick_replies_org_idx" ON "inbox_quick_replies" ("org_id","created_at");
--> statement-breakpoint
ALTER TABLE "inbox_quick_replies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "inbox_quick_replies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "inbox_quick_replies" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "inbox_quick_replies" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','self','assigned','external') OR branch_id IS NULL OR branch_id = (SELECT app_branch()));
--> statement-breakpoint
CREATE POLICY r_self ON "inbox_quick_replies" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "inbox_quick_replies" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER inbox_quick_replies_bump_version BEFORE UPDATE ON "inbox_quick_replies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
