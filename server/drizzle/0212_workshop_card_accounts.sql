-- Card payment on each workshop's own gateway account.
--
-- `integrations` (the `card_gateway` row) gains the owner's on/off switch, the
-- account the sealed keys belong to, the digest of the keys the gateway last
-- accepted, and what the webhook last said. `gateway_payments` records which
-- account took the money, so it is never read or refunded with another's keys.
--
-- The columns are additive; existing row-level security covers them. The last
-- step resets what a check of the old deployment-wide keys left on the row: it
-- says nothing about a workshop's own account, and no workshop had stored keys.
-- Row-level security is forced, so that step raises `app.scope` as 0031 does.

ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "card_payments_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "card_account_ref" varchar(26);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "card_checked_digest" varchar(64);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "webhook_code" varchar(12);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "webhook_code_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "webhook_received_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD COLUMN IF NOT EXISTS "account_ref" varchar(26);
--> statement-breakpoint
DO $$
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  UPDATE integrations
     SET status = 'not_connected',
         credentials_digest = NULL,
         credential_keys = NULL,
         health_ok = NULL,
         health_mode = NULL,
         health_checked_at = NULL,
         health_detail = NULL,
         health_detail_ar = NULL
   WHERE provider_key = 'card_gateway'
     AND credentials_sealed IS NULL;
  PERFORM set_config('app.scope', '', true);
END $$;
