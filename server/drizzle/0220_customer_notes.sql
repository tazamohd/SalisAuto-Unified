-- 0220 — notes staff write about a customer (BOARD-012).
--
-- The customer profile board has a Notes tab: an internal note, who wrote it
-- and when. `customers.notes` is one field on the record that anyone editing
-- the customer overwrites, so it can hold neither.
--
--   - The workshop's own words to itself. A customer (`self`) and a supplier or
--     link principal (`external`) read none: a customer may read their own
--     record, so the policy, not the screen, keeps a staff note from them.
--   - Add-only. No route updates or deletes a note. Only erasing the customer's
--     personal data overwrites one.
--   - `author_id` is who wrote it, `created_at` when.
--
-- A note follows its customer rather than carrying a branch of its own: the
-- routes write `branch_id` as null, and `r_customer` shows a caller held to a
-- branch the notes of the customers `customers`' own policies show them. A
-- customer moved to another branch takes their notes along.

CREATE TABLE "customer_notes" (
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
	"author_id" varchar(26) NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "customer_notes_body_length" CHECK (char_length(btrim("body")) BETWEEN 1 AND 2000)
);
--> statement-breakpoint
ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_customer_fk"
  FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "customer_notes_customer_idx" ON "customer_notes" ("org_id","customer_id","created_at");
--> statement-breakpoint
ALTER TABLE "customer_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_notes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_notes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_customer ON "customer_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers))
  WITH CHECK ((SELECT app_scope()) NOT IN ('branch','own','assigned') OR customer_id IN (SELECT id FROM customers));
--> statement-breakpoint
CREATE POLICY r_self ON "customer_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "customer_notes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER customer_notes_bump_version BEFORE UPDATE ON "customer_notes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
