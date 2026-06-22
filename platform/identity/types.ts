/**
 * Input/output types for the identity service module.
 *
 * Runtime validation library is chosen by Plan BP-IDENTITY-S2; entry points
 * MUST validate every field against the JSDoc constraints before calling
 * internals. Branded primitives prevent accidental string crossover.
 */

import type {
  identityUsers,
  identityProfiles,
  identitySessions,
  identityKyc,
} from "../schema/identity";

// ── branded primitives ──────────────────────────────────────────────────────
export type Uuid = string & { readonly __brand: "Uuid" };
/** Lowercase, NFKC-normalized email. Validate before branding. */
export type Email = string & { readonly __brand: "Email" };
/** E.164, e.g. +9665XXXXXXXX. Validate /^\+[1-9][0-9]{6,18}$/. */
export type PhoneE164 = string & { readonly __brand: "PhoneE164" };
/** Client identifier: "salis-web", "mobile-ios", "mobile-android", "bff". */
export type ClientId = string & { readonly __brand: "ClientId" };

// ── schema re-exports ────────────────────────────────────────────────────────
export type User = typeof identityUsers.$inferSelect;
export type Profile = typeof identityProfiles.$inferSelect;
export type Session = typeof identitySessions.$inferSelect;
export type Kyc = typeof identityKyc.$inferSelect;

export type UserKind =
  | "consumer" | "garage_staff" | "supplier" | "fleet_admin" | "driver" | "platform_staff";

// ── signup ───────────────────────────────────────────────────────────────────
export interface SignupInput {
  kind: UserKind;
  /** At least one of email / phone is required. */
  email?: Email;
  phone?: PhoneE164;
  /** Plaintext password; hashed with argon2id before storage. ≥10 chars. */
  password: string;
  locale?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  consents?: { marketing_email?: boolean; marketing_sms?: boolean; push?: boolean };
}

export interface SignupResult {
  userId: Uuid;
  /** Which verification challenges were dispatched (email link / SMS OTP). */
  pendingVerifications: Array<"email" | "phone">;
}

// ── login ────────────────────────────────────────────────────────────────────
export interface LoginInput {
  /** email OR phone — exactly one. */
  email?: Email;
  phone?: PhoneE164;
  password: string;
  clientId: ClientId;
  /** Request context for the audit log + session record. */
  ip?: string;
  userAgent?: string;
  deviceId?: string;
}

/**
 * Successful login. For web clients the BFF sets the cookie from
 * `sessionToken`; for mobile it stores `refreshToken` and uses `accessToken`
 * (a short-lived JWT) for API calls.
 */
export interface LoginResult {
  userId: Uuid;
  kind: UserKind;
  sessionId: Uuid;
  /** web_cookie: the sid; mobile_refresh: the refresh token (plaintext, once). */
  sessionToken: string;
  /** Mobile only: short-lived access JWT. Null for web cookie sessions. */
  accessToken: string | null;
  expiresAt: Date;
  /** True if the bcrypt→argon2 opportunistic rehash ran this login. */
  rehashed: boolean;
}

// ── 2FA ──────────────────────────────────────────────────────────────────────
export interface VerifyTwoFactorInput {
  /** The challenge token from TwoFactorRequiredError. */
  challengeToken: string;
  /** 6-digit TOTP or a recovery code. */
  code: string;
  clientId: ClientId;
  ip?: string;
  userAgent?: string;
  deviceId?: string;
}

export interface EnrollTwoFactorResult {
  /** otpauth:// URI for the authenticator QR. Shown once. */
  otpauthUri: string;
  /** One-time recovery codes (plaintext, shown once; stored hashed). */
  recoveryCodes: string[];
}

// ── OAuth ────────────────────────────────────────────────────────────────────
export type OAuthProvider = "apple" | "google" | "nafath" | "absher" | "microsoft";

export interface OAuthBeginResult {
  /** Provider authorize URL the client redirects to. */
  authorizeUrl: string;
  /** CSRF state; the client must echo it back unchanged. */
  state: string;
}

export interface OAuthCallbackInput {
  provider: OAuthProvider;
  code: string;
  state: string;
  clientId: ClientId;
  ip?: string;
  userAgent?: string;
}

// ── sessions ─────────────────────────────────────────────────────────────────
export interface RefreshInput {
  refreshToken: string;
  clientId: ClientId;
  ip?: string;
  userAgent?: string;
}

export interface RefreshResult {
  accessToken: string;
  /** Rotated refresh token (plaintext, once). Old one is revoked. */
  refreshToken: string;
  expiresAt: Date;
}

/**
 * The authenticated principal a downstream rail (e.g. wallet) receives after
 * the BFF validates a session. Deliberately minimal — no PII beyond ids.
 */
export interface Principal {
  userId: Uuid;
  kind: UserKind;
  sessionId: Uuid;
  /** Platform-tier role slugs (NOT SALIS tenant roles). */
  roles: string[];
  kycTier: "none" | "tier1" | "tier2" | "tier3";
  /** Whether 2FA was satisfied within the freshness window. */
  twoFaFresh: boolean;
  /** For garage_staff: the SALIS tenant via identity_salis_link. */
  salisGarageId?: string;
}
