-- An erased customer's portal account can no longer be signed in to.
--
-- The `portal_login` eraser cleared the name, email and password and revoked
-- the sessions, but left the phone, and a texted code to that number signs in.
-- It now clears the phone and ends the account. An account it handled earlier
-- is in the ledger and is never handled again, so those are brought to the same
-- state here: phone cleared, end date passed, any session opened since revoked.
--
-- SAFETY
--   Only accounts the ledger names, and only customers' ones: a staff account
--   has no `customer_id` and is never in this class. An end date already in the
--   past is kept. Running it twice changes nothing.
--
-- These tables are under FORCE'd row-level security, so this runs under the
-- platform scope and resets it straight after.
SELECT set_config('app.scope', 'platform', true);--> statement-breakpoint

UPDATE "users" u
   SET "phone" = NULL,
       "expires_at" = least(coalesce(u."expires_at", now()), now())
 WHERE u."customer_id" IS NOT NULL
   AND (u."phone" IS NOT NULL OR u."expires_at" IS NULL OR u."expires_at" > now())
   AND EXISTS (
         SELECT 1
           FROM "retention_erasures" e
          WHERE e."org_id" = u."org_id"
            AND e."data_class" = 'portal_login'
            AND e."source_table" = 'users'
            AND e."source_id" = u."id"
       );--> statement-breakpoint

UPDATE "user_sessions" s
   SET "revoked_at" = now(), "user_agent" = NULL, "ip" = NULL
 WHERE s."revoked_at" IS NULL
   AND EXISTS (
         SELECT 1
           FROM "retention_erasures" e
           JOIN "users" u ON u."org_id" = e."org_id" AND u."id" = e."source_id"
          WHERE e."org_id" = s."org_id"
            AND e."data_class" = 'portal_login'
            AND e."source_table" = 'users'
            AND e."source_id" = s."user_id"
            AND u."customer_id" IS NOT NULL
       );--> statement-breakpoint

SELECT set_config('app.scope', '', true);
