-- ============================================================================
-- 0000_init_rails.sql
-- Platform rails initial migration: Identity + Wallet schemas.
--
-- Hand-written to match platform/schema/identity.ts and platform/schema/wallet.ts
-- exactly, including all CHECK constraints, partial unique indexes, and
-- foreign-key delete behaviours.
--
-- Enum order: all enums first (referenced by tables), then tables in FK-safe
-- dependency order, then indexes.
--
-- Immutability note: wallet_journal_lines must NEVER be updated or deleted after
-- insert. Enforced at the application layer; the RESTRICT on-delete cascades here
-- prevent orphan removal.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Identity enums
-- ----------------------------------------------------------------------------

DO $$ BEGIN
  CREATE TYPE identity_user_kind AS ENUM (
    'consumer',
    'garage_staff',
    'supplier',
    'fleet_admin',
    'driver',
    'platform_staff'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_user_status AS ENUM (
    'pending',
    'active',
    'suspended',
    'locked',
    'deleted'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_verification_status AS ENUM (
    'unverified',
    'pending',
    'verified',
    'failed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_credential_kind AS ENUM (
    'password',
    'totp',
    'webauthn',
    'recovery_code'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_oauth_provider AS ENUM (
    'apple',
    'google',
    'nafath',
    'absher',
    'microsoft'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_session_kind AS ENUM (
    'web_cookie',
    'mobile_refresh',
    'service_token'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_kyc_tier AS ENUM (
    'none',
    'tier1',
    'tier2',
    'tier3'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE identity_audit_event AS ENUM (
    'login_success',
    'login_failure',
    'logout',
    'password_changed',
    'password_reset_requested',
    'totp_enabled',
    'totp_disabled',
    'oauth_linked',
    'oauth_unlinked',
    'kyc_submitted',
    'kyc_verified',
    'kyc_rejected',
    'role_granted',
    'role_revoked',
    'session_revoked',
    'user_suspended',
    'user_reactivated',
    'user_deleted'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- Wallet enums
-- ----------------------------------------------------------------------------

DO $$ BEGIN
  CREATE TYPE wallet_account_owner_kind AS ENUM (
    'user',
    'garage',
    'supplier',
    'fleet',
    'platform',
    'external'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_account_kind AS ENUM (
    'cash',
    'hold',
    'payable',
    'receivable',
    'reward',
    'revenue',
    'expense',
    'suspense'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_journal_direction AS ENUM (
    'debit',
    'credit'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_tx_kind AS ENUM (
    'topup',
    'withdraw',
    'transfer',
    'booking_authorize',
    'booking_capture',
    'booking_release',
    'payout',
    'refund',
    'fee',
    'reward_grant',
    'reward_redeem',
    'adjustment',
    'reversal'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_tx_status AS ENUM (
    'pending',
    'posted',
    'reversed',
    'failed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_external_rail AS ENUM (
    'stripe',
    'paypal',
    'mada',
    'stc_pay',
    'apple_pay',
    'google_pay',
    'sadad',
    'bank_transfer',
    'manual'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_hold_status AS ENUM (
    'active',
    'captured',
    'released',
    'expired'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE wallet_reconciliation_status AS ENUM (
    'ok',
    'drift',
    'frozen'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- Identity tables
-- (FK dependency order: identity_users → everything else)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- identity_users
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_users (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                     identity_user_kind                NOT NULL,
  status                   identity_user_status              NOT NULL DEFAULT 'pending',
  email                    VARCHAR(255),
  email_verification_status identity_verification_status    NOT NULL DEFAULT 'unverified',
  phone_e164               VARCHAR(20),
  phone_verification_status identity_verification_status    NOT NULL DEFAULT 'unverified',
  username                 VARCHAR(64),
  locale                   VARCHAR(16)                       NOT NULL DEFAULT 'ar-SA',
  consents                 JSONB                             NOT NULL DEFAULT '{}'::jsonb,
  created_at               TIMESTAMPTZ                       NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ                       NOT NULL DEFAULT now(),
  deleted_at               TIMESTAMPTZ,
  last_seen_at             TIMESTAMPTZ,
  metadata                 JSONB,

  -- E.164 phone format: starts with +, then 1-9, then 6-18 more digits
  CONSTRAINT identity_users_phone_e164
    CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{6,18}$')
);

-- Partial unique indexes (enforce uniqueness only for non-deleted, non-null values)
CREATE UNIQUE INDEX IF NOT EXISTS identity_users_email_idx
  ON identity_users (email)
  WHERE email IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS identity_users_phone_idx
  ON identity_users (phone_e164)
  WHERE phone_e164 IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS identity_users_username_idx
  ON identity_users (username)
  WHERE username IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS identity_users_status_idx
  ON identity_users (status);

-- ----------------------------------------------------------------------------
-- identity_profiles (1-to-1 with identity_users; separate for PDPL rotation)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_profiles (
  user_id       UUID        PRIMARY KEY REFERENCES identity_users (id) ON DELETE CASCADE,
  first_name    VARCHAR(80),
  last_name     VARCHAR(80),
  display_name  VARCHAR(160),
  avatar_url    TEXT,
  country_code  VARCHAR(2),
  address       JSONB,
  timezone      VARCHAR(48),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- ISO 3166-1 alpha-2 country code
  CONSTRAINT identity_profiles_country_iso
    CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$')
);

-- ----------------------------------------------------------------------------
-- identity_credentials (a user may hold several; keyed by kind + user)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_credentials (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES identity_users (id) ON DELETE CASCADE,
  kind            identity_credential_kind NOT NULL,
  secret          TEXT        NOT NULL,
  last_used_at    TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  revoked_at      TIMESTAMPTZ,
  revoked_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS identity_credentials_user_kind_idx
  ON identity_credentials (user_id, kind);

-- Only one active (non-revoked) password per user
CREATE UNIQUE INDEX IF NOT EXISTS identity_credentials_one_password_idx
  ON identity_credentials (user_id, kind)
  WHERE kind = 'password' AND revoked_at IS NULL;

-- ----------------------------------------------------------------------------
-- identity_oauth_accounts
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_oauth_accounts (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID        NOT NULL REFERENCES identity_users (id) ON DELETE CASCADE,
  provider              identity_oauth_provider NOT NULL,
  provider_subject      VARCHAR(255) NOT NULL,
  profile               JSONB,
  access_token_cipher   TEXT,
  refresh_token_cipher  TEXT,
  token_expires_at      TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_oauth_provider_subject_idx
  ON identity_oauth_accounts (provider, provider_subject);

CREATE INDEX IF NOT EXISTS identity_oauth_user_provider_idx
  ON identity_oauth_accounts (user_id, provider);

-- ----------------------------------------------------------------------------
-- identity_kyc
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_kyc (
  user_id               UUID        PRIMARY KEY REFERENCES identity_users (id) ON DELETE CASCADE,
  tier                  identity_kyc_tier NOT NULL DEFAULT 'none',
  national_id_cipher    TEXT,
  national_id_country   VARCHAR(2),
  nafath_verified_at    TIMESTAMPTZ,
  absher_verified_at    TIMESTAMPTZ,
  iban_cipher           TEXT,
  iban_verified_at      TIMESTAMPTZ,
  review_notes          TEXT,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS identity_kyc_tier_idx
  ON identity_kyc (tier);

-- ----------------------------------------------------------------------------
-- identity_roles
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_roles (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        VARCHAR(64) NOT NULL,
  name        VARCHAR(160) NOT NULL,
  description TEXT,
  permissions JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_roles_slug_idx
  ON identity_roles (slug);

-- ----------------------------------------------------------------------------
-- identity_user_roles (many-to-many with optional grant expiry)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_user_roles (
  user_id           UUID NOT NULL REFERENCES identity_users (id) ON DELETE CASCADE,
  role_id           UUID NOT NULL REFERENCES identity_roles (id) ON DELETE CASCADE,
  granted_by_user_id UUID,
  granted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at        TIMESTAMPTZ
);

-- Composite PK expressed as unique index (matches Drizzle's uniqueIndex("identity_user_roles_pk"))
CREATE UNIQUE INDEX IF NOT EXISTS identity_user_roles_pk
  ON identity_user_roles (user_id, role_id);

-- ----------------------------------------------------------------------------
-- identity_sessions
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_sessions (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID          NOT NULL REFERENCES identity_users (id) ON DELETE CASCADE,
  kind                identity_session_kind NOT NULL,
  token_hash          VARCHAR(128)  NOT NULL,
  client_id           VARCHAR(64)   NOT NULL,
  device_id           VARCHAR(128),
  user_agent          TEXT,
  ip_address          VARCHAR(64),
  two_fa_satisfied_at TIMESTAMPTZ,
  last_active_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  expires_at          TIMESTAMPTZ   NOT NULL,
  revoked_at          TIMESTAMPTZ,
  revoked_reason      TEXT,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_sessions_token_hash_idx
  ON identity_sessions (token_hash);

-- Active sessions lookup (partial — excludes revoked)
CREATE INDEX IF NOT EXISTS identity_sessions_user_active_idx
  ON identity_sessions (user_id, last_active_at)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS identity_sessions_expiry_idx
  ON identity_sessions (expires_at);

-- ----------------------------------------------------------------------------
-- identity_audit_log (append-only; user reference SET NULL on deletion)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_audit_log (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        REFERENCES identity_users (id) ON DELETE SET NULL,
  actor_user_id UUID,
  event         identity_audit_event NOT NULL,
  detail        JSONB,
  ip_address    VARCHAR(64),
  user_agent    TEXT,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS identity_audit_log_user_time_idx
  ON identity_audit_log (user_id, occurred_at);

CREATE INDEX IF NOT EXISTS identity_audit_log_event_time_idx
  ON identity_audit_log (event, occurred_at);

-- ----------------------------------------------------------------------------
-- identity_salis_link (Phase-1 bridge; drop after SALIS is fully migrated)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_salis_link (
  identity_user_id  UUID  PRIMARY KEY REFERENCES identity_users (id) ON DELETE CASCADE,
  salis_user_id     TEXT  NOT NULL,
  salis_garage_id   TEXT,
  linked_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS identity_salis_link_salis_user_idx
  ON identity_salis_link (salis_user_id);

-- ============================================================================
-- Wallet tables
-- (FK dependency order: wallet_accounts → wallet_transactions →
--  wallet_journal_lines → wallet_external_movements → wallet_holds →
--  wallet_reconciliations)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- wallet_accounts
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_accounts (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_kind     wallet_account_owner_kind NOT NULL,
  owner_id       UUID        NOT NULL,
  kind           wallet_account_kind       NOT NULL,
  currency       VARCHAR(3)  NOT NULL,
  balance_cached BIGINT      NOT NULL DEFAULT 0,
  min_balance    BIGINT,
  frozen_at      TIMESTAMPTZ,
  frozen_reason  TEXT,
  metadata       JSONB,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- ISO-4217: exactly 3 uppercase letters
  CONSTRAINT wallet_accounts_currency_iso
    CHECK (currency ~ '^[A-Z]{3}$')
);

-- One account per (owner_kind, owner_id, kind, currency)
CREATE UNIQUE INDEX IF NOT EXISTS wallet_accounts_owner_kind_currency_idx
  ON wallet_accounts (owner_kind, owner_id, kind, currency);

CREATE INDEX IF NOT EXISTS wallet_accounts_owner_idx
  ON wallet_accounts (owner_kind, owner_id);

-- ----------------------------------------------------------------------------
-- wallet_transactions (header — groups balanced journal lines)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                 wallet_tx_kind   NOT NULL,
  status               wallet_tx_status NOT NULL DEFAULT 'pending',
  amount_minor         BIGINT      NOT NULL,
  currency             VARCHAR(3)  NOT NULL,
  idempotency_key      VARCHAR(128) NOT NULL,
  origin_app           VARCHAR(32) NOT NULL,
  origin_ref_kind      VARCHAR(32),
  origin_ref_id        UUID,
  memo                 TEXT,
  reverses_tx_id       UUID,
  reversed_by_tx_id    UUID,
  initiated_by_user_id UUID,
  posted_at            TIMESTAMPTZ,
  metadata             JSONB,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Amount must be non-negative (zero is valid for structural/adjustment tx)
  CONSTRAINT wallet_tx_amount_non_negative
    CHECK (amount_minor >= 0),

  -- ISO-4217 currency
  CONSTRAINT wallet_tx_currency_iso
    CHECK (currency ~ '^[A-Z]{3}$')
);

-- Per-app idempotency: prevents double-posting on retries
CREATE UNIQUE INDEX IF NOT EXISTS wallet_tx_idempotency_idx
  ON wallet_transactions (origin_app, idempotency_key);

CREATE INDEX IF NOT EXISTS wallet_tx_origin_ref_idx
  ON wallet_transactions (origin_ref_kind, origin_ref_id);

CREATE INDEX IF NOT EXISTS wallet_tx_status_idx
  ON wallet_transactions (status);

CREATE INDEX IF NOT EXISTS wallet_tx_posted_at_idx
  ON wallet_transactions (posted_at);

-- ----------------------------------------------------------------------------
-- wallet_journal_lines (IMMUTABLE — never update or delete after insert)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_journal_lines (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tx_id        UUID        NOT NULL REFERENCES wallet_transactions (id) ON DELETE RESTRICT,
  seq          INTEGER     NOT NULL,
  account_id   UUID        NOT NULL REFERENCES wallet_accounts (id) ON DELETE RESTRICT,
  direction    wallet_journal_direction NOT NULL,
  amount_minor BIGINT      NOT NULL,
  currency     VARCHAR(3)  NOT NULL,
  memo         TEXT,
  posted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- All journal line amounts must be strictly positive; sign lives in direction
  CONSTRAINT wallet_journal_lines_amount_positive
    CHECK (amount_minor > 0),

  -- ISO-4217 currency (snapshotted from account at post time)
  CONSTRAINT wallet_journal_lines_currency_iso
    CHECK (currency ~ '^[A-Z]{3}$')
);

-- (tx_id, seq) is the logical PK for ordering within a transaction
CREATE UNIQUE INDEX IF NOT EXISTS wallet_journal_lines_tx_seq_idx
  ON wallet_journal_lines (tx_id, seq);

-- Account ledger view: fast balance reconstruction per account over time
CREATE INDEX IF NOT EXISTS wallet_journal_lines_account_idx
  ON wallet_journal_lines (account_id, posted_at);

CREATE INDEX IF NOT EXISTS wallet_journal_lines_tx_idx
  ON wallet_journal_lines (tx_id);

-- ----------------------------------------------------------------------------
-- wallet_external_movements (bridge to Stripe/mada/PayPal/etc.)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_external_movements (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  rail            wallet_external_rail NOT NULL,
  rail_op         VARCHAR(32) NOT NULL,
  external_ref_id VARCHAR(128) NOT NULL,
  wallet_tx_id    UUID        NOT NULL REFERENCES wallet_transactions (id) ON DELETE RESTRICT,
  amount_minor    BIGINT      NOT NULL,
  currency        VARCHAR(3)  NOT NULL,
  rail_status     VARCHAR(32) NOT NULL,
  rail_payload    JSONB,
  occurred_at     TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- External rails use their own reference IDs; this prevents duplicate webhook ingestion
CREATE UNIQUE INDEX IF NOT EXISTS wallet_external_movements_ref_idx
  ON wallet_external_movements (rail, rail_op, external_ref_id);

CREATE INDEX IF NOT EXISTS wallet_external_movements_tx_idx
  ON wallet_external_movements (wallet_tx_id);

-- ----------------------------------------------------------------------------
-- wallet_holds (fund reservations; backed by the user's hold account)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_holds (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL,
  account_id      UUID        NOT NULL REFERENCES wallet_accounts (id) ON DELETE RESTRICT,
  amount_minor    BIGINT      NOT NULL,
  currency        VARCHAR(3)  NOT NULL,
  authorize_tx_id UUID        NOT NULL REFERENCES wallet_transactions (id) ON DELETE RESTRICT,
  resolve_tx_id   UUID        REFERENCES wallet_transactions (id) ON DELETE RESTRICT,
  status          wallet_hold_status NOT NULL DEFAULT 'active',
  expires_at      TIMESTAMPTZ NOT NULL,
  origin_app      VARCHAR(32) NOT NULL,
  origin_ref_kind VARCHAR(32),
  origin_ref_id   UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_holds_user_idx
  ON wallet_holds (user_id, status);

CREATE INDEX IF NOT EXISTS wallet_holds_expires_idx
  ON wallet_holds (expires_at, status);

CREATE INDEX IF NOT EXISTS wallet_holds_origin_idx
  ON wallet_holds (origin_app, origin_ref_kind, origin_ref_id);

-- ----------------------------------------------------------------------------
-- wallet_reconciliations (one row per account per reconciliation run)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wallet_reconciliations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id          UUID        NOT NULL,
  account_id      UUID        NOT NULL REFERENCES wallet_accounts (id) ON DELETE RESTRICT,
  cached_balance  BIGINT      NOT NULL,
  derived_balance BIGINT      NOT NULL,
  delta           BIGINT      NOT NULL,
  status          wallet_reconciliation_status NOT NULL,
  notes           TEXT,
  ran_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_reconciliations_run_idx
  ON wallet_reconciliations (run_id);

CREATE INDEX IF NOT EXISTS wallet_reconciliations_drift_idx
  ON wallet_reconciliations (status, ran_at);
