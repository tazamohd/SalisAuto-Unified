/**
 * Identity service module — public API.
 *
 * One account per human across SALIS admin, provider portals, and the
 * consumer mobile app (ADR-0003).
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

import { signup as signupImpl, verifyEmail as verifyEmailImpl, verifyPhone as verifyPhoneImpl } from "./signup";
import { login as loginImpl } from "./login";
import {
  createSession,
  resolvePrincipal as resolvePrincipalImpl,
  refresh as refreshImpl,
  logout as logoutImpl,
  revokeAllSessions as revokeAllSessionsImpl,
} from "./sessions";
import {
  enrollTwoFactor as enrollTwoFactorImpl,
  confirmTwoFactor as confirmTwoFactorImpl,
  verifyTwoFactor as verifyTwoFactorImpl,
} from "./twofa";
import { oauthBegin as oauthBeginImpl, oauthCallback as oauthCallbackImpl } from "./oauth";
import { getUser as getUserImpl, deleteUser as deleteUserImpl } from "./users";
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

/** Opaque DB client — callers pass NodePgDatabase at runtime. */
export type IdentityDb = unknown;

// ── signup / verification ────────────────────────────────────────────────────

export async function signup(db: IdentityDb, input: SignupInput): Promise<SignupResult> {
  return signupImpl(db as any, input);
}

export async function verifyEmail(db: IdentityDb, token: string): Promise<void> {
  return verifyEmailImpl(db as any, token);
}

export async function verifyPhone(db: IdentityDb, userId: Uuid, otp: string): Promise<void> {
  return verifyPhoneImpl(db as any, userId, otp);
}

// ── login ────────────────────────────────────────────────────────────────────

export async function login(db: IdentityDb, input: LoginInput): Promise<LoginResult> {
  return loginImpl(db as any, input);
}

export async function logout(db: IdentityDb, sessionToken: string): Promise<void> {
  return logoutImpl(db as any, sessionToken);
}

// ── 2FA ──────────────────────────────────────────────────────────────────────

export async function verifyTwoFactor(
  db: IdentityDb, input: VerifyTwoFactorInput,
): Promise<LoginResult> {
  return verifyTwoFactorImpl(db as any, input);
}

export async function enrollTwoFactor(
  db: IdentityDb, userId: Uuid,
): Promise<EnrollTwoFactorResult> {
  return enrollTwoFactorImpl(db as any, userId);
}

export async function confirmTwoFactor(
  db: IdentityDb, userId: Uuid, code: string,
): Promise<void> {
  return confirmTwoFactorImpl(db as any, userId, code);
}

// ── OAuth ────────────────────────────────────────────────────────────────────

export async function oauthBegin(
  db: IdentityDb, provider: OAuthProvider, clientId: ClientId,
): Promise<OAuthBeginResult> {
  return oauthBeginImpl(db as any, provider, clientId);
}

export async function oauthCallback(
  db: IdentityDb, input: OAuthCallbackInput,
): Promise<LoginResult> {
  return oauthCallbackImpl(db as any, input);
}

// ── sessions ─────────────────────────────────────────────────────────────────

export async function refresh(db: IdentityDb, input: RefreshInput): Promise<RefreshResult> {
  return refreshImpl(db as any, input);
}

export async function resolvePrincipal(
  db: IdentityDb, sessionToken: string, requireTwoFaWithin?: number,
): Promise<Principal> {
  return resolvePrincipalImpl(db as any, sessionToken, requireTwoFaWithin);
}

export async function revokeAllSessions(
  db: IdentityDb, userId: Uuid, reason: string,
): Promise<number> {
  return revokeAllSessionsImpl(db as any, userId, reason);
}

// ── account lifecycle ────────────────────────────────────────────────────────

export async function getUser(db: IdentityDb, userId: Uuid): Promise<User | null> {
  return getUserImpl(db as any, userId);
}

export async function deleteUser(
  db: IdentityDb, userId: Uuid, actorUserId: Uuid,
): Promise<void> {
  return deleteUserImpl(db as any, userId, actorUserId);
}
