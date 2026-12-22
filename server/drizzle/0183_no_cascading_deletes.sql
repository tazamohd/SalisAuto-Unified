-- Release gate RB-11: no foreign key cascades a parent's removal into its
-- children.
--
-- Six foreign keys still carried ON DELETE cascade, so deleting one parent
-- row silently deleted every child row with it. Each is re-declared here as
-- ON DELETE RESTRICT, matching 0137/0142: a parent that still has children
-- cannot be removed until its children are removed on purpose.
--
--   user_login_devices → users (0111). The comment in 0111 chose cascade
--     because RESTRICT would refuse a hard delete of any user who has ever
--     signed in. That refusal is now the intended behaviour. The one real
--     hard-delete path, `POST /auth/delete-account`, already deletes these
--     rows itself before the user (auth/service.ts), so it is unaffected;
--     test fixtures that delete users remove the devices first, as they
--     already do for user_sessions (0142).
--
--   organization_activities, organization_licences,
--   organization_representatives, organization_verification_states
--     → garage_applications (0114). A registration's licences and
--     representatives are records of what was submitted and verified; they
--     must not vanish with the application row. No code path hard-deletes an
--     application.
--
--   invoice_summary_rollup → organizations (0129). The rollup is rebuilt from
--     invoices, so the cascade lost nothing that could not be recomputed, but
--     an organization is never hard-deleted either; RESTRICT costs nothing
--     and keeps the rule without exceptions.
--
-- Constraints are dropped and re-added by name, so release-gates.mjs replays
-- the chain and reads the new action. Re-adding validates existing rows; each
-- reference was already enforced, so none can be orphaned.

ALTER TABLE "user_login_devices" DROP CONSTRAINT IF EXISTS "user_login_devices_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "organization_activities" DROP CONSTRAINT IF EXISTS "organization_activities_application_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_activities" ADD CONSTRAINT "organization_activities_application_id_fk"
  FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "organization_licences" DROP CONSTRAINT IF EXISTS "organization_licences_application_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_application_id_fk"
  FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "organization_representatives" DROP CONSTRAINT IF EXISTS "organization_representatives_application_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_application_id_fk"
  FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "organization_verification_states" DROP CONSTRAINT IF EXISTS "organization_verification_states_application_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_application_id_fk"
  FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "invoice_summary_rollup" DROP CONSTRAINT IF EXISTS "invoice_summary_rollup_org_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "invoice_summary_rollup" ADD CONSTRAINT "invoice_summary_rollup_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
