-- RB-11 data-loss gate: replace ON DELETE cascade with ON DELETE restrict on
-- the two push tables introduced in 0071. Those FKs tie
--
--   device_tokens.user_id             -> users.id
--   notification_preferences.user_id  -> users.id
--
-- 0071 declared both ON DELETE cascade: deleting a `users` row removed every
-- device token and every notification preference belonging to that user in the
-- same transaction, no application code involved. The release-gate schema scan
-- flags that as a data-loss path -- a parent's removal destroys children of
-- release-protected tables without the application getting a chance to log
-- the removal or run its own retention policy.
--
-- The lifecycle this repository actually wants is the one every other FK uses
-- (search schema.ts: 20+ onDelete: 'restrict', zero onDelete: 'cascade' before
-- 0071): soft-delete the parent, keep the children. `users` carries
-- `deleted_at` via the `tenant` mixin, so a disabled account has `status =
-- 'disabled'` and `deleted_at IS NOT NULL`; its push tokens and preference
-- rows stay in the table and no push can be sent to them because the
-- dispatcher reads only active rows. A hard DELETE on `users` now ERRORS
-- (foreign_key_violation) instead of silently removing them, so a destructive
-- path has to be written on purpose -- the application cleans the two push
-- tables first with its own soft-delete, then removes the user.
--
-- Forward only, no down migration: a restrict FK is a superset of cascade for
-- correctness (cascade is permission, restrict is refusal). A deployment that
-- rolled this back would reintroduce the data-loss path, which is the
-- blocker we are closing.

--> statement-breakpoint
ALTER TABLE "device_tokens"
  DROP CONSTRAINT IF EXISTS "device_tokens_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "device_tokens"
  ADD CONSTRAINT "device_tokens_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
    ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notification_preferences"
  DROP CONSTRAINT IF EXISTS "notification_preferences_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "notification_preferences"
  ADD CONSTRAINT "notification_preferences_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
    ON DELETE restrict ON UPDATE no action;
