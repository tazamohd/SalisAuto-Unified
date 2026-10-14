-- Release gate RB-11 (no data-loss path): 0071 created the two push tables'
-- user foreign keys with ON DELETE CASCADE, the only cascades in the schema.
-- Users are soft-deleted (deleted_at); a hard delete of a user row must be
-- refused while it still owns rows, not take them with it silently. 0071 now
-- says RESTRICT for fresh databases; this re-creates both constraints for any
-- database that applied the original text. Idempotent: drop-if-exists, then
-- add, inside one transaction.
ALTER TABLE "device_tokens" DROP CONSTRAINT IF EXISTS "device_tokens_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "notification_preferences_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
