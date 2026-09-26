-- Batch 5 / H.5 — external integrations (payments, messaging, email, storage,
-- second factors and SSO). One migration for the batch so the tables that
-- reference each other land together.
--
-- Tenant-owned tables get the 0001/0010 discipline: FORCE-d RLS, tenant
-- isolation permissive, branch narrowing restrictive, and an explicit `r_self`
-- policy (0014) — deny-by-default for a customer, except the three per-user
-- auth tables, where a portal customer may manage their own second factor and
-- nothing else. Those three also carry `r_own` so the auth module's own-scope
-- principal (`auth/context.ts` `sessionPrincipal`) reaches only the caller's
-- rows at the database, not merely in a WHERE clause.
--
-- `webhook_events`, `message_deliveries` and `auth_challenges` are not
-- tenant-owned for the same reason `otp_challenges` is not: they are written
-- before any tenant is known (a provider webhook, a sign-in code, a WebAuthn or
-- OIDC ceremony). They carry no org_id column for that reason. None holds
-- business data; message_deliveries stores a hash of the recipient, never the
-- number.

ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "credited_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_credited_nonnegative" CHECK (credited_halalas >= 0);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "gateway_payments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"provider" varchar(24) NOT NULL,
	"mode" varchar(16) NOT NULL,
	"provider_ref" varchar(80),
	"provider_payment_id" varchar(80),
	"amount_halalas" bigint NOT NULL,
	"currency" varchar(3) NOT NULL,
	"status" varchar(20) DEFAULT 'initiated' NOT NULL,
	"refunded_halalas" bigint DEFAULT 0 NOT NULL,
	"redirect_url" text,
	"payment_id" varchar(26),
	"captured_at" timestamp with time zone,
	"failure_reason" text,
	"mock" boolean DEFAULT false NOT NULL,
	CONSTRAINT "gateway_payments_amount_positive" CHECK (amount_halalas > 0),
	CONSTRAINT "gateway_payments_refund_bounded" CHECK (refunded_halalas >= 0 AND refunded_halalas <= amount_halalas)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gateway_payments_invoice_idx" ON "gateway_payments" ("org_id","invoice_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gateway_payments_provider_ref_idx" ON "gateway_payments" ("provider","provider_ref");
--> statement-breakpoint
ALTER TABLE "gateway_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "gateway_payments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "gateway_payments" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "gateway_payments" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "gateway_payments" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER gateway_payments_bump_version BEFORE UPDATE ON "gateway_payments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "credit_notes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"invoice_id" varchar(26) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"tax_halalas" bigint NOT NULL,
	"reason" text NOT NULL,
	"gateway_payment_id" varchar(26),
	"refund_status" varchar(16) DEFAULT 'none' NOT NULL,
	"refund_ref" varchar(80),
	"refunded_at" timestamp with time zone,
	CONSTRAINT "credit_notes_amount_positive" CHECK (amount_halalas > 0),
	CONSTRAINT "credit_notes_tax_bounded" CHECK (tax_halalas >= 0 AND tax_halalas <= amount_halalas)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "credit_notes_org_code_idx" ON "credit_notes" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "credit_notes_invoice_idx" ON "credit_notes" ("org_id","invoice_id");
--> statement-breakpoint
ALTER TABLE "credit_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "credit_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "credit_notes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "credit_notes" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "credit_notes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER credit_notes_bump_version BEFORE UPDATE ON "credit_notes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "webhook_events" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"provider" varchar(24) NOT NULL,
	"event_id" varchar(160) NOT NULL,
	"event_type" varchar(60) NOT NULL,
	"outcome" varchar(16) NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_provider_event_idx" ON "webhook_events" ("provider","event_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "message_deliveries" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"channel" varchar(12) NOT NULL,
	"purpose" varchar(24) NOT NULL,
	"recipient_hash" varchar(64) NOT NULL,
	"recipient_masked" varchar(64) NOT NULL,
	"provider" varchar(24) NOT NULL,
	"provider_message_id" varchar(120),
	"status" varchar(16) DEFAULT 'queued' NOT NULL,
	"campaign_id" varchar(26),
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "message_deliveries_recipient_idx" ON "message_deliveries" ("recipient_hash","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "message_deliveries_provider_msg_idx" ON "message_deliveries" ("provider","provider_message_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auth_challenges" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"purpose" varchar(24) NOT NULL,
	"user_id" varchar(26),
	"challenge" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_challenges_challenge_idx" ON "auth_challenges" ("purpose","challenge");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_mfa" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"totp_secret_sealed" text,
	"totp_confirmed_at" timestamp with time zone,
	"last_used_step" bigint,
	"recovery_code_hashes" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_mfa" ADD CONSTRAINT "user_mfa_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_mfa_org_user_idx" ON "user_mfa" ("org_id","user_id");
--> statement-breakpoint
ALTER TABLE "user_mfa" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "user_mfa" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "user_mfa" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "user_mfa" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_own ON "user_mfa" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_self ON "user_mfa" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER user_mfa_bump_version BEFORE UPDATE ON "user_mfa"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "webauthn_credentials" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"credential_id" text NOT NULL,
	"public_key" text NOT NULL,
	"counter" bigint DEFAULT 0 NOT NULL,
	"transports" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"device_type" varchar(16),
	"backed_up" boolean DEFAULT false NOT NULL,
	"name" varchar(80),
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "webauthn_credentials" ADD CONSTRAINT "webauthn_credentials_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "webauthn_credentials_credential_idx" ON "webauthn_credentials" ("credential_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "webauthn_credentials_user_idx" ON "webauthn_credentials" ("org_id","user_id");
--> statement-breakpoint
ALTER TABLE "webauthn_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "webauthn_credentials" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "webauthn_credentials" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "webauthn_credentials" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_own ON "webauthn_credentials" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_self ON "webauthn_credentials" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER webauthn_credentials_bump_version BEFORE UPDATE ON "webauthn_credentials"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "org_identity_providers" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"issuer" varchar(300) NOT NULL,
	"client_id" varchar(200) NOT NULL,
	"client_secret_sealed" text,
	"allowed_domains" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"scopes" varchar(200) DEFAULT 'openid email profile' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "org_identity_providers" ADD CONSTRAINT "org_identity_providers_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_identity_providers_org_idx" ON "org_identity_providers" ("org_id");
--> statement-breakpoint
ALTER TABLE "org_identity_providers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "org_identity_providers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "org_identity_providers" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "org_identity_providers" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "org_identity_providers" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER org_identity_providers_bump_version BEFORE UPDATE ON "org_identity_providers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_identities" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"issuer" varchar(300) NOT NULL,
	"subject" varchar(255) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_identities" ADD CONSTRAINT "user_identities_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_org_subject_idx" ON "user_identities" ("org_id","issuer","subject");
--> statement-breakpoint
ALTER TABLE "user_identities" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "user_identities" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "user_identities" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "user_identities" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_own ON "user_identities" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('own','assigned') OR user_id = app_user())
  WITH CHECK (app_scope() NOT IN ('own','assigned') OR user_id = app_user());
--> statement-breakpoint
CREATE POLICY r_self ON "user_identities" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER user_identities_bump_version BEFORE UPDATE ON "user_identities"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
