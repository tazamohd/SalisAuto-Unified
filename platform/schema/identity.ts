/**
 * Identity rail schema — one account per human across every mini-app.
 *
 * Goals:
 *   - One canonical `users` table (consumer, garage staff, supplier, fleet admin, driver).
 *   - Loss-less absorption of existing SALIS user records (no password resets).
 *   - Multi-credential: password+2FA, OAuth (Apple/Google), Nafath (KSA national ID), Absher.
 *   - Multi-channel verification: email, phone (SMS OTP), Nafath authenticator.
 *   - One session store that serves SALIS web (cookie sessions) AND mobile (refresh tokens).
 *   - RBAC at the platform tier (role per mini-app); tenant role (garage staff) stays in SALIS.
 *
 * Security gate: every change to this file requires `security-lead` review (ADR-0003).
 */

import {
  pgTable,
  pgEnum,
  uuid,
  text,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
  varchar,
  boolean,
  bigint,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

/** Coarse "what is this user" — affects routing/onboarding, not permissions. */
export const userKind = pgEnum("identity_user_kind", [
  "consumer",       // car owner using the mobile app
  "garage_staff",   // SALIS tenant employee (technician, admin, etc.)
  "supplier",       // parts supplier portal user
  "fleet_admin",    // B2B fleet customer admin
  "driver",         // roadside / tow driver / ride-share driver
  "platform_staff", // our own employees (ops, support, security)
]);

/** Lifecycle of a user account. */
export const userStatus = pgEnum("identity_user_status", [
  "pending",   // record created, email/phone not verified
  "active",
  "suspended", // ops-suspended; can be reactivated
  "locked",    // security-locked after failed login burst; auto-unlocks
  "deleted",   // soft-deleted (PDPL: anonymized after retention window)
]);

/** Verification state per channel. */
export const verificationStatus = pgEnum("identity_verification_status", [
  "unverified",
  "pending",
  "verified",
  "failed",
]);

/** Credential type. A user may have several. */
export const credentialKind = pgEnum("identity_credential_kind", [
  "password",      // hashed (argon2id)
  "totp",          // RFC 6238 secret (speakeasy-style)
  "webauthn",      // future: passkeys
  "recovery_code", // single-use backup
]);

/** OAuth / external identity provider. */
export const oauthProvider = pgEnum("identity_oauth_provider", [
  "apple",
  "google",
  "nafath",    // KSA national ID auth
  "absher",    // KSA government services
  "microsoft", // for platform_staff SSO
]);

/** Session medium. */
export const sessionKind = pgEnum("identity_session_kind", [
  "web_cookie",     // SALIS web (sticky cookie + server session)
  "mobile_refresh", // mobile app (long-lived refresh token + short access JWT)
  "service_token",  // server-to-server (BFF ↔ rails)
]);

// ─────────────────────────────────────────────────────────────────────────────
// users (the root)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Canonical user record. Authoritative for identity across SALIS, mobile, fleet, supplier.
 * SALIS's existing `users` table becomes a view onto this (or this becomes the source of
 * truth; the migration goes one-way).
 */
export const identityUsers = pgTable(
  "identity_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    kind: userKind("kind").notNull(),
    status: userStatus("status").notNull().default("pending"),

    /**
     * Normalized email (lowercase, NFKC). NULLABLE — consumers may onboard with phone only.
     * Unique when present.
     */
    email: varchar("email", { length: 255 }),
    emailVerificationStatus: verificationStatus("email_verification_status")
      .notNull()
      .default("unverified"),

    /** E.164 phone (e.g. +9665…). Primary identifier for KSA consumers. */
    phoneE164: varchar("phone_e164", { length: 20 }),
    phoneVerificationStatus: verificationStatus("phone_verification_status")
      .notNull()
      .default("unverified"),

    /** Optional handle for B2B portals. */
    username: varchar("username", { length: 64 }),

    /**
     * Display locale (e.g. "ar-SA", "en-US"). Used by notifications hub and BFF.
     * Defaults to ar-SA for the KSA-first launch.
     */
    locale: varchar("locale", { length: 16 }).notNull().default("ar-SA"),

    /** Marketing/comms consent flags. Used by notifications hub. */
    consents: jsonb("consents")
      .$type<{ marketing_email?: boolean; marketing_sms?: boolean; push?: boolean }>()
      .notNull()
      .default(sql`'{}'::jsonb`),

    /** PDPL audit fields. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    /** Last successful login from any session medium. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),

    /** Free-form labels for ops. */
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  },
  (t) => ({
    emailUnique: uniqueIndex("identity_users_email_idx")
      .on(t.email)
      .where(sql`${t.email} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    phoneUnique: uniqueIndex("identity_users_phone_idx")
      .on(t.phoneE164)
      .where(sql`${t.phoneE164} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    usernameUnique: uniqueIndex("identity_users_username_idx")
      .on(t.username)
      .where(sql`${t.username} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    statusIdx: index("identity_users_status_idx").on(t.status),
    phoneFormatCheck: check(
      "identity_users_phone_e164",
      sql`${t.phoneE164} IS NULL OR ${t.phoneE164} ~ '^\\+[1-9][0-9]{6,18}$'`,
    ),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Profile (separate row so PII can be rotated/anonymized independently)
// ─────────────────────────────────────────────────────────────────────────────

export const identityProfiles = pgTable(
  "identity_profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => identityUsers.id, { onDelete: "cascade" }),

    firstName: varchar("first_name", { length: 80 }),
    lastName: varchar("last_name", { length: 80 }),
    /** Display name as the user wants it shown (often differs from first+last for ar/en mix). */
    displayName: varchar("display_name", { length: 160 }),

    avatarUrl: text("avatar_url"),

    /** Two-letter ISO country code (e.g. "SA"). */
    countryCode: varchar("country_code", { length: 2 }),
    /** Localized address blob (used for invoicing/ZATCA). */
    address: jsonb("address").$type<{
      line1?: string;
      line2?: string;
      city?: string;
      region?: string;
      postalCode?: string;
      country?: string;
    }>(),

    /** ISO timezone, e.g. "Asia/Riyadh". */
    timezone: varchar("timezone", { length: 48 }),

    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    countryCheck: check(
      "identity_profiles_country_iso",
      sql`${t.countryCode} IS NULL OR ${t.countryCode} ~ '^[A-Z]{2}$'`,
    ),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Credentials (a user may have several; rotate without deleting account)
// ─────────────────────────────────────────────────────────────────────────────

export const identityCredentials = pgTable(
  "identity_credentials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => identityUsers.id, { onDelete: "cascade" }),

    kind: credentialKind("kind").notNull(),

    /**
     * Encoded credential material:
     *   - kind=password:      argon2id hash string (full PHC encoding)
     *   - kind=totp:          base32 secret (encrypted at rest via app-layer envelope)
     *   - kind=webauthn:      public key + counter (JSON)
     *   - kind=recovery_code: argon2id hash of the code
     */
    secret: text("secret").notNull(),

    /** When the user last used this credential successfully. */
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),

    /** When this credential expires (e.g. password rotation policy). */
    expiresAt: timestamp("expires_at", { withTimezone: true }),

    /** When the credential was revoked (kept for audit). */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: text("revoked_reason"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userKindIdx: index("identity_credentials_user_kind_idx").on(t.userId, t.kind),
    /** A user can hold multiple recovery codes / webauthn keys but only one active password. */
    onePasswordPerUser: uniqueIndex("identity_credentials_one_password_idx")
      .on(t.userId, t.kind)
      .where(sql`${t.kind} = 'password' AND ${t.revokedAt} IS NULL`),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// OAuth / external identity links
// ─────────────────────────────────────────────────────────────────────────────

export const identityOauthAccounts = pgTable(
  "identity_oauth_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => identityUsers.id, { onDelete: "cascade" }),

    provider: oauthProvider("provider").notNull(),
    /** Subject ID at the provider (sub / national-id / Apple identifier). */
    providerSubject: varchar("provider_subject", { length: 255 }).notNull(),

    /** Profile snapshot from the provider (name, email, picture). */
    profile: jsonb("profile").$type<Record<string, unknown>>(),

    accessTokenCipher: text("access_token_cipher"),
    refreshTokenCipher: text("refresh_token_cipher"),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    providerSubjectUnique: uniqueIndex("identity_oauth_provider_subject_idx").on(
      t.provider,
      t.providerSubject,
    ),
    userProviderIdx: index("identity_oauth_user_provider_idx").on(t.userId, t.provider),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// KYC — KSA Nafath/Absher national-ID verification
// ─────────────────────────────────────────────────────────────────────────────

export const kycTier = pgEnum("identity_kyc_tier", [
  "none",
  "tier1", // verified phone + name (consumer baseline)
  "tier2", // + Nafath national ID match (required for wallet topup limits, B2B)
  "tier3", // + bank/IBAN verification (required for high-value payouts)
]);

export const identityKyc = pgTable(
  "identity_kyc",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => identityUsers.id, { onDelete: "cascade" }),

    tier: kycTier("tier").notNull().default("none"),

    /** Encrypted at rest (envelope cipher). PDPL-sensitive. */
    nationalIdCipher: text("national_id_cipher"),
    nationalIdCountry: varchar("national_id_country", { length: 2 }),

    /** Dates from the provider; not the user's claim. */
    nafathVerifiedAt: timestamp("nafath_verified_at", { withTimezone: true }),
    absherVerifiedAt: timestamp("absher_verified_at", { withTimezone: true }),

    /** Encrypted IBAN for payout (tier3). */
    ibanCipher: text("iban_cipher"),
    ibanVerifiedAt: timestamp("iban_verified_at", { withTimezone: true }),

    /** Free-form review notes from ops. */
    reviewNotes: text("review_notes"),

    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tierIdx: index("identity_kyc_tier_idx").on(t.tier),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Roles & assignments (platform-tier RBAC)
//
// Tenant-tier RBAC (garage staff permissions within their tenant) stays inside SALIS.
// This table only controls cross-mini-app capabilities (e.g. "platform_admin",
// "support_agent", "fleet_admin").
// ─────────────────────────────────────────────────────────────────────────────

export const identityRoles = pgTable(
  "identity_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stable slug, e.g. "platform_admin", "support_agent". */
    slug: varchar("slug", { length: 64 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    /** Permission set (mini-app → action list). */
    permissions: jsonb("permissions")
      .$type<Record<string, string[]>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    slugUnique: uniqueIndex("identity_roles_slug_idx").on(t.slug),
  }),
);

export const identityUserRoles = pgTable(
  "identity_user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => identityUsers.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => identityRoles.id, { onDelete: "cascade" }),
    /** Who granted this role + when. */
    grantedByUserId: uuid("granted_by_user_id"),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    /** Optional auto-expiry. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => ({
    pk: uniqueIndex("identity_user_roles_pk").on(t.userId, t.roleId),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Sessions — unified for web cookies + mobile refresh tokens + service tokens
// ─────────────────────────────────────────────────────────────────────────────

export const identitySessions = pgTable(
  "identity_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => identityUsers.id, { onDelete: "cascade" }),

    kind: sessionKind("kind").notNull(),

    /**
     * For web_cookie: sid stored in cookie (random 32 bytes b64).
     * For mobile_refresh: refresh token (random 64 bytes b64, hashed at rest).
     * For service_token: opaque token (also hashed at rest).
     * Always store the HASH; never the plaintext.
     */
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),

    /** Mini-app or client that owns this session ("salis-web", "mobile-ios", "bff", …). */
    clientId: varchar("client_id", { length: 64 }).notNull(),

    /** Device fingerprint (mobile installs). For invalidate-on-uninstall. */
    deviceId: varchar("device_id", { length: 128 }),
    userAgent: text("user_agent"),
    ipAddress: varchar("ip_address", { length: 64 }),

    /**
     * 2FA satisfaction state. Sessions on sensitive endpoints (wallet) require
     * `twoFaSatisfiedAt` within a recent window.
     */
    twoFaSatisfiedAt: timestamp("two_fa_satisfied_at", { withTimezone: true }),

    /** Idle timeout: bumped on every use. */
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }).notNull().defaultNow(),

    /** Absolute expiry. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: text("revoked_reason"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex("identity_sessions_token_hash_idx").on(t.tokenHash),
    userActiveIdx: index("identity_sessions_user_active_idx")
      .on(t.userId, t.lastActiveAt)
      .where(sql`${t.revokedAt} IS NULL`),
    expiryIdx: index("identity_sessions_expiry_idx").on(t.expiresAt),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Audit log — every security-sensitive event lands here
// ─────────────────────────────────────────────────────────────────────────────

export const auditEvent = pgEnum("identity_audit_event", [
  "signup",
  "login_success",
  "login_failure",
  "logout",
  "password_changed",
  "password_reset_requested",
  "totp_enabled",
  "totp_disabled",
  "oauth_linked",
  "oauth_unlinked",
  "kyc_submitted",
  "kyc_verified",
  "kyc_rejected",
  "role_granted",
  "role_revoked",
  "session_revoked",
  "user_suspended",
  "user_reactivated",
  "user_deleted",
]);

export const identityAuditLog = pgTable(
  "identity_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => identityUsers.id, { onDelete: "set null" }),
    actorUserId: uuid("actor_user_id"), // who did it (may equal userId or be staff)

    event: auditEvent("event").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>(),

    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),

    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userTimeIdx: index("identity_audit_log_user_time_idx").on(t.userId, t.occurredAt),
    eventTimeIdx: index("identity_audit_log_event_time_idx").on(t.event, t.occurredAt),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// SALIS bridge — maps the new identity user to the existing SALIS user row
// during the Phase-1 migration. Drop once SALIS is fully migrated.
// ─────────────────────────────────────────────────────────────────────────────

export const identitySalisLink = pgTable(
  "identity_salis_link",
  {
    identityUserId: uuid("identity_user_id")
      .primaryKey()
      .references(() => identityUsers.id, { onDelete: "cascade" }),
    /** The legacy SALIS users.id (numeric or uuid in gms/shared/schema.ts). */
    salisUserId: text("salis_user_id").notNull(),
    /** Garage tenant in SALIS (for garage_staff users). */
    salisGarageId: text("salis_garage_id"),
    /** When this link was created (migration timestamp). */
    linkedAt: timestamp("linked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    salisUserUnique: uniqueIndex("identity_salis_link_salis_user_idx").on(t.salisUserId),
  }),
);

// ─────────────────────────────────────────────────────────────────────────────
// Type exports
// ─────────────────────────────────────────────────────────────────────────────

export type IdentityUser = typeof identityUsers.$inferSelect;
export type NewIdentityUser = typeof identityUsers.$inferInsert;

export type IdentityProfile = typeof identityProfiles.$inferSelect;
export type IdentityCredential = typeof identityCredentials.$inferSelect;
export type IdentityOauthAccount = typeof identityOauthAccounts.$inferSelect;
export type IdentityKyc = typeof identityKyc.$inferSelect;
export type IdentityRole = typeof identityRoles.$inferSelect;
export type IdentitySession = typeof identitySessions.$inferSelect;
export type IdentityAuditLogEntry = typeof identityAuditLog.$inferSelect;
export type IdentitySalisLink = typeof identitySalisLink.$inferSelect;
