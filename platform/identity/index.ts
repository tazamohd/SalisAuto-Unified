/**
 * Identity service module — public API.
 *
 * One account per human across SALIS admin, provider portals, and the
 * consumer mobile app (ADR-0003). Stubs that throw `NotImplementedError`
 * are tracked work for Plan BP-IDENTITY-S2 (owner: backend-platform-lead).
 *
 * Implementation rules:
 *   1. Every function takes the DB client first so callers compose their own tx.
 *   2. Login NEVER reveals which factor failed — collapse to InvalidCredentialsError.
 *   3. Passwords: verify bcrypt OR argon2id by PHC prefix; rehash bcrypt→argon2id
 *      opportunistically on successful login (see salis-identity-migration.md §4).
 *   4. Tokens are stored HASHED (sessions: SHA-256 hex; credentials/recovery: argon2id).
 *      A unit test must assert length(token_hash)===64 and ascii-hex.
 *   5. Every sensitive event writes identity_audit_log with ip + user_agent.
 *   6. OAuth callbacks atomically claim the nonce; reject on zero rows affected.
 */

import { NotImplementedError } from "./errors";
import type {
  SignupInput, SignupResult,
  LoginInput, LoginResult,
  VerifyTwoFactorInput, EnrollTwoFactorResult,
  OAuthProvider, OAuthBeginResult, OAuthCallbackInput,
  RefreshInput, RefreshResult,
  Principal, User, Uuid, ClientId,
} from "./types";

export * from "./types";
export * from "./errors";

/** Opaque DB client — concrete type chosen by BP-IDENTITY-S2. */
export type IdentityDb = unknown;

// ── signup / verification ────────────────────────────────────────────────────

/**
 * Create a pending user + argon2id password credential + profile. Dispatches
 * email-link and/or SMS-OTP verification. Throws `IdentifierTakenError` if the
 * email/phone already belongs to an active (non-deleted) user, `ValidationError`
 * on malformed input.
 */
export async function signup(_db: IdentityDb, _input: SignupInput): Promise<SignupResult> {
  throw new NotImplementedError("signup");
}

/** Consume an email verification token; flips email_verification_status. */
export async function verifyEmail(_db: IdentityDb, _token: string): Promise<void> {
  throw new NotImplementedError("verifyEmail");
}

/** Consume an SMS OTP; flips phone_verification_status. */
export async function verifyPhone(_db: IdentityDb, _userId: Uuid, _otp: string): Promise<void> {
  throw new NotImplementedError("verifyPhone");
}

// ── login ────────────────────────────────────────────────────────────────────

/**
 * Authenticate by (email|phone) + password.
 *
 * Steps:
 *   1. Resolve identity user by normalized email/phone. If none → InvalidCredentialsError.
 *   2. Load active password credential. Detect hash by PHC prefix ($2*/$argon2id$).
 *      Verify accordingly.
 *   3. On bcrypt success → opportunistically rehash to argon2id (insert new
 *      credential, revoke old) and set result.rehashed = true.
 *   4. Enforce status==='active' (else InvalidCredentialsError — no enumeration).
 *   5. Apply demo-domain gate (salis-identity-migration §Demo) against email.
 *   6. If the user has an active TOTP credential → throw TwoFactorRequiredError
 *      with a short-lived challenge token (do NOT issue a session yet).
 *   7. Else issue a session (web_cookie or mobile_refresh by clientId), write
 *      identity_audit_log{login_success}, return LoginResult.
 *
 * Throws: InvalidCredentialsError, TwoFactorRequiredError, ValidationError.
 */
export async function login(_db: IdentityDb, _input: LoginInput): Promise<LoginResult> {
  throw new NotImplementedError("login");
}

/** Revoke the session backing this token. Idempotent. */
export async function logout(_db: IdentityDb, _sessionToken: string): Promise<void> {
  throw new NotImplementedError("logout");
}

// ── 2FA ──────────────────────────────────────────────────────────────────────

/**
 * Complete a login that returned TwoFactorRequiredError. Verifies the TOTP /
 * recovery code against the challenge, then issues the session.
 * Throws InvalidTwoFactorError / SessionError(challenge expired).
 */
export async function verifyTwoFactor(
  _db: IdentityDb, _input: VerifyTwoFactorInput,
): Promise<LoginResult> {
  throw new NotImplementedError("verifyTwoFactor");
}

/**
 * Begin TOTP enrollment for a user: generate secret, return otpauth URI +
 * one-time recovery codes. Secret is stored encrypted; not active until
 * `confirmTwoFactor` proves the user can produce a valid code.
 */
export async function enrollTwoFactor(
  _db: IdentityDb, _userId: Uuid,
): Promise<EnrollTwoFactorResult> {
  throw new NotImplementedError("enrollTwoFactor");
}

/** Confirm enrollment with a live code; activates the TOTP credential. */
export async function confirmTwoFactor(
  _db: IdentityDb, _userId: Uuid, _code: string,
): Promise<void> {
  throw new NotImplementedError("confirmTwoFactor");
}

// ── OAuth ────────────────────────────────────────────────────────────────────

/**
 * Begin an OAuth flow: persist a one-shot nonce + CSRF state row, return the
 * provider authorize URL. The durable nonce row is the single source of truth
 * for replay protection (security-lead H-5).
 */
export async function oauthBegin(
  _db: IdentityDb, _provider: OAuthProvider, _clientId: ClientId,
): Promise<OAuthBeginResult> {
  throw new NotImplementedError("oauthBegin");
}

/**
 * Handle the OAuth callback: validate state, atomically claim the nonce
 * (UPDATE … WHERE consumed_at IS NULL; reject if 0 rows), exchange the code,
 * link or create the identity user, issue a session.
 * Throws OAuthError(state_mismatch | nonce_replay | provider_error | email_unverified).
 */
export async function oauthCallback(
  _db: IdentityDb, _input: OAuthCallbackInput,
): Promise<LoginResult> {
  throw new NotImplementedError("oauthCallback");
}

// ── sessions ─────────────────────────────────────────────────────────────────

/**
 * Rotate a mobile refresh token: validate (hash match, not revoked, within
 * absolute_expires_at), issue a new access JWT + rotated refresh token, revoke
 * the old refresh token. Throws SessionError on any failure.
 */
export async function refresh(_db: IdentityDb, _input: RefreshInput): Promise<RefreshResult> {
  throw new NotImplementedError("refresh");
}

/**
 * Validate a session token and return the Principal a rail needs. Bumps
 * last_active_at. Throws SessionError if missing/expired/revoked.
 * `requireTwoFaWithin` (seconds) enforces the 2FA freshness window for
 * sensitive endpoints (wallet writes, KYC updates) — security-lead guarantee #12.
 */
export async function resolvePrincipal(
  _db: IdentityDb, _sessionToken: string, _requireTwoFaWithin?: number,
): Promise<Principal> {
  throw new NotImplementedError("resolvePrincipal");
}

/** Revoke every session for a user (password change, suspected compromise). */
export async function revokeAllSessions(
  _db: IdentityDb, _userId: Uuid, _reason: string,
): Promise<number> {
  throw new NotImplementedError("revokeAllSessions");
}

// ── account lifecycle ────────────────────────────────────────────────────────

/** Read a user by id. Returns null if not found / soft-deleted. */
export async function getUser(_db: IdentityDb, _userId: Uuid): Promise<User | null> {
  throw new NotImplementedError("getUser");
}

/**
 * PDPL right-to-erasure: soft-delete the user, crypto-shred KYC ciphers,
 * copy hashed identifiers into the audit row before nulling the FK, revoke all
 * sessions, emit user_deleted. (security-lead guarantee #11.)
 */
export async function deleteUser(
  _db: IdentityDb, _userId: Uuid, _actorUserId: Uuid,
): Promise<void> {
  throw new NotImplementedError("deleteUser");
}
