-- Card payment on each workshop's own gateway account.
--
-- `integrations` (the `card_gateway` row) gains the owner's on/off switch, the
-- account the sealed keys belong to, the digest of the keys the gateway last
-- accepted, and what the webhook last said. `gateway_payments` records which
-- account took the money, so it is never read or refunded with another's keys.
--
-- Additive only; existing row-level security covers the new columns.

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
