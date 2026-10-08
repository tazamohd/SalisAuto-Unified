-- RB-11: push-token and push-preference rows are tenant/user-scoped evidence,
-- not disposable children of the login row. Keep user deletion from silently
-- hard-deleting notification history; account-deletion cleanup must be
-- explicit and audited.

ALTER TABLE "device_tokens" DROP CONSTRAINT IF EXISTS "device_tokens_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "notification_preferences_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
