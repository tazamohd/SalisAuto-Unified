-- Partner Portals · foundation — a team invite.
--
-- A partner owner (or a manager the role grants `partnerteam:c`) invites a
-- colleague with a role, limits and an optional scope. The invitee opens the
-- link, sets a name and a password, and the acceptance creates the `users` row
-- (role `partner`, home organization = the partner's) and the
-- `partner_members` row in one transaction.
--
-- The link carries a 256-bit random token; ONLY ITS SHA-256 is stored
-- (`token_hash`, UNIQUE), so a read of this table - a backup, a SQL injection,
-- a platform operator - yields no usable link. The invite is valid seven days
-- (`expires_at`, set by the route from `PARTNER_INVITE_TTL_DAYS`); it ends by
-- being accepted, revoked, or by the clock, and none of the three is a state
-- anybody has to remember to update - `accepted_at`, `revoked_at` and
-- `expires_at` ARE the state, and the CHECK refuses a row that is both
-- accepted and revoked.
--
-- RLS: the partner's own team only (`p_tenant`). The acceptance is the public
-- act of somebody who has no session yet, and it runs on the authentication
-- plane (src/auth/partner-onboarding.ts) like every other credential-creating
-- flow; no policy here opens the table to an unauthenticated caller.

CREATE TABLE IF NOT EXISTS "partner_invites" (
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
	"email" varchar(254) NOT NULL,
	"name" varchar(200),
	"partner_role" varchar(24) NOT NULL,
	"approval_limit_halalas" bigint,
	"request_limit_halalas" bigint,
	"scope" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"accepted_user_id" varchar(26),
	"revoked_at" timestamp with time zone,
	CONSTRAINT "partner_invites_role_check" CHECK ("partner_role" IN (
		'partner_owner',
		'ins_reviewer','ins_surveyor','ins_finance','ins_manager',
		'flt_requester','flt_manager','flt_finance','flt_driver',
		'sup_manager','sup_sales','sup_warehouse','sup_finance','sup_driver','sup_viewer')),
	CONSTRAINT "partner_invites_approval_limit_check" CHECK ("approval_limit_halalas" IS NULL OR "approval_limit_halalas" >= 0),
	CONSTRAINT "partner_invites_request_limit_check" CHECK ("request_limit_halalas" IS NULL OR "request_limit_halalas" >= 0),
	CONSTRAINT "partner_invites_end_check" CHECK ("accepted_at" IS NULL OR "revoked_at" IS NULL),
	CONSTRAINT "partner_invites_accepted_check" CHECK (("accepted_at" IS NULL) = ("accepted_user_id" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_invites" ADD CONSTRAINT "partner_invites_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_invites" ADD CONSTRAINT "partner_invites_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_invites_token_idx" ON "partner_invites" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_invites_partner_idx" ON "partner_invites" USING btree ("partner_org_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_invites_email_idx" ON "partner_invites" USING btree ("org_id","email");
--> statement-breakpoint

ALTER TABLE "partner_invites" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_invites" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_invites" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "partner_invites" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "partner_invites" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_invites" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_invites" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER partner_invites_bump_version BEFORE UPDATE ON "partner_invites"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
