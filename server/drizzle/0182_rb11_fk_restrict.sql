-- Release gate RB-11 (no data-loss path): the last six ON DELETE CASCADE
-- foreign keys in the schema become ON DELETE RESTRICT, the rule 0077 settled
-- for every other key. After this migration no foreign key removes a child row
-- because its parent went; a hard delete of a parent that still owns rows is a
-- foreign-key violation, and the code that really means to remove the children
-- does so explicitly, first.
--
-- 1. user_login_devices.user_id -> users (0111). 0111 chose cascade so that a
--    hard delete of a user who had ever signed in would not fail. Users are
--    soft-deleted (status 'deleted', deleted_at), and POST /auth/delete-account
--    already deletes the user's login devices explicitly before it anonymises
--    the row, so no application path relied on the cascade. A hard delete
--    (an operator or a test fixture) now removes the devices first, the same
--    lifecycle device_tokens, notification_preferences and user_sessions use.
--
-- 2-5. organization_activities, organization_licences,
--    organization_representatives and organization_verification_states
--    .application_id -> garage_applications (0114). These rows are the
--    registration record a government verification was decided on; losing
--    them because an application row was removed is exactly the silent loss
--    RB-11 forbids. Nothing in server/src deletes a garage application. The
--    test fixture that clears registrations already deletes the children
--    before the applications.
--
-- 6. invoice_summary_rollup.org_id -> organizations (0129). 0129 chose cascade
--    because the rollup is derived data. Organizations are never hard-deleted
--    by the application; an operator removing one must clear its rollup rows
--    on purpose, exactly as it must clear every other tenant table, all of
--    which already RESTRICT on org_id.
--
-- Idempotent: each key is dropped if it exists and added back with RESTRICT.
-- Every key is re-validated against existing rows by the ADD, which cannot
-- fail here: the column values are unchanged, only the delete action is.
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
