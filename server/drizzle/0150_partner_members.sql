-- Partner Portals · foundation — who belongs to a partner, in which role.
--
-- A member is a `users` row (home organization = the partner's) plus what this
-- table adds: the partner role (reviewer, surveyor, fleet manager, driver… -
-- `PARTNER_ROLES` in the contract), an approval limit and a request limit in
-- halalas, and an optional scope (named vehicles for a driver). `UNIQUE
-- (user_id)`: a user row lives in exactly one organization, so it is a member
-- of exactly one partner; a person who works for two partners has two user rows
-- (the unique index on users is `(org_id, email)`) and signs in with
-- `orgSlug`, as `POST /auth/login` already supports.
--
-- Both limits are NULLable on purpose and NULL is NOT "unlimited": for an
-- approval limit it is "this member approves nothing", for a request limit "no
-- limit configured" (the route decides, `PARTNER_ROLE_META` documents the
-- default each role is offered). They are bigint halalas, never SAR.
--
-- `mfa_required` defaults to true: every partner member must enrol a second
-- factor after the first sign-in (PartnerInvite). The column exists so a
-- platform operator can lift it for one member deliberately, in the audit log,
-- instead of the check being absent.
--
-- RLS: the partner's home organization is every member's `org_id`, so
-- `p_tenant` alone confines a member to their own partner's team, and a
-- workshop (a different org_id) reads none of it. No `p_partner` policy: the
-- team is the partner's own business.

CREATE TABLE IF NOT EXISTS "partner_members" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"partner_role" varchar(24) NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"approval_limit_halalas" bigint,
	"request_limit_halalas" bigint,
	"scope" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"mfa_required" boolean DEFAULT true NOT NULL,
	CONSTRAINT "partner_members_role_check" CHECK ("partner_role" IN (
		'partner_owner',
		'ins_reviewer','ins_surveyor','ins_finance','ins_manager',
		'flt_requester','flt_manager','flt_finance','flt_driver',
		'sup_manager','sup_sales','sup_warehouse','sup_finance','sup_driver','sup_viewer')),
	CONSTRAINT "partner_members_status_check" CHECK ("status" IN ('active', 'suspended')),
	CONSTRAINT "partner_members_approval_limit_check" CHECK ("approval_limit_halalas" IS NULL OR "approval_limit_halalas" >= 0),
	CONSTRAINT "partner_members_request_limit_check" CHECK ("request_limit_halalas" IS NULL OR "request_limit_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_members_user_idx" ON "partner_members" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_members_partner_idx" ON "partner_members" USING btree ("partner_org_id","status");
--> statement-breakpoint

ALTER TABLE "partner_members" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_members" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_members" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "partner_members" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "partner_members" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_members" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_members" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER partner_members_bump_version BEFORE UPDATE ON "partner_members"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
