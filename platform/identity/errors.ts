/**
 * Identity error taxonomy.
 *
 * Every public function in `platform/identity/` throws a subclass of
 * `IdentityError`. Auth errors are deliberately COARSE at the boundary —
 * login never reveals whether the email exists, the password was wrong, or
 * the account is locked (all surface as `InvalidCredentialsError`) to avoid
 * user-enumeration oracles. Finer-grained errors exist for internal callers
 * (signup, admin actions) where enumeration is not a concern.
 *
 * Security gate: changes here are reviewed by `security-lead` (ADR-0003).
 */

export class IdentityError extends Error {
  readonly code: string;
  /** HTTP status hint for the BFF layer. */
  readonly httpStatus: number;

  constructor(code: string, message: string, httpStatus: number, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

/**
 * Login failed. INTENTIONALLY does not say why — wrong password, unknown
 * email, locked account, and inactive account all map here so an attacker
 * cannot enumerate users. The real reason is written to `identity_audit_log`
 * (event=login_failure) with detail, never returned to the client.
 */
export class InvalidCredentialsError extends IdentityError {
  constructor(options?: ErrorOptions) {
    super("IDENTITY_INVALID_CREDENTIALS", "Invalid email or password", 401, options);
  }
}

/**
 * A second factor is required to complete this login. The client should
 * prompt for the TOTP code and re-submit. Carries an opaque short-lived
 * challenge token (NOT a session) the client echoes back.
 */
export class TwoFactorRequiredError extends IdentityError {
  readonly challengeToken: string;
  constructor(challengeToken: string, options?: ErrorOptions) {
    super("IDENTITY_2FA_REQUIRED", "Two-factor authentication required", 401, options);
    this.challengeToken = challengeToken;
  }
}

/**
 * The submitted TOTP / recovery code was wrong or expired.
 */
export class InvalidTwoFactorError extends IdentityError {
  constructor(options?: ErrorOptions) {
    super("IDENTITY_2FA_INVALID", "Invalid or expired verification code", 401, options);
  }
}

/**
 * Signup rejected because the email or phone already belongs to an active
 * user. Safe to surface on the SIGNUP path (the user is telling us their
 * own identifier); never surfaced on login.
 */
export class IdentifierTakenError extends IdentityError {
  readonly field: "email" | "phone";
  constructor(field: "email" | "phone", options?: ErrorOptions) {
    super("IDENTITY_IDENTIFIER_TAKEN", `That ${field} is already registered`, 409, options);
    this.field = field;
  }
}

/**
 * Input failed validation (malformed email, weak password, bad E.164 phone).
 * The `details` map is field → human-readable reason; safe to show the user.
 */
export class ValidationError extends IdentityError {
  readonly details: Record<string, string>;
  constructor(details: Record<string, string>, options?: ErrorOptions) {
    super("IDENTITY_VALIDATION", "Validation failed", 422, options);
    this.details = details;
  }
}

/**
 * The account exists but is suspended/locked/deleted. Used by INTERNAL/admin
 * flows only — the login path collapses this into InvalidCredentialsError.
 */
export class AccountStateError extends IdentityError {
  readonly status: string;
  constructor(status: string, options?: ErrorOptions) {
    super("IDENTITY_ACCOUNT_STATE", `Account is ${status}`, 403, options);
    this.status = status;
  }
}

/**
 * The session or refresh token was missing, expired, revoked, or its 2FA
 * window lapsed for a sensitive operation.
 */
export class SessionError extends IdentityError {
  readonly reason: "missing" | "expired" | "revoked" | "twofa_stale" | "absolute_expired";
  constructor(reason: SessionError["reason"], options?: ErrorOptions) {
    super("IDENTITY_SESSION", `Session ${reason}`, 401, options);
    this.reason = reason;
  }
}

/**
 * An OAuth callback failed validation: state mismatch (CSRF), replayed/
 * consumed nonce, provider error, or unverified email from the provider.
 */
export class OAuthError extends IdentityError {
  readonly reason: "state_mismatch" | "nonce_replay" | "provider_error" | "email_unverified" | "email_already_registered";
  constructor(reason: OAuthError["reason"], options?: ErrorOptions) {
    super("IDENTITY_OAUTH", `OAuth failed: ${reason}`, reason === "email_already_registered" ? 409 : 401, options);
    this.reason = reason;
  }
}

/**
 * The caller lacks the platform-tier role/permission for this action.
 * Distinct from AccountStateError (account is fine, just not authorized).
 */
export class AuthorizationError extends IdentityError {
  readonly required: string;
  constructor(required: string, options?: ErrorOptions) {
    super("IDENTITY_FORBIDDEN", "Not authorized", 403, options);
    this.required = required;
  }
}

/**
 * KYC tier insufficient for the requested operation (e.g. wallet top-up
 * above the tier-1 limit needs Nafath tier-2).
 */
export class KycTierError extends IdentityError {
  readonly currentTier: string;
  readonly requiredTier: string;
  constructor(currentTier: string, requiredTier: string, options?: ErrorOptions) {
    super("IDENTITY_KYC_TIER", `Requires KYC ${requiredTier} (have ${currentTier})`, 403, options);
    this.currentTier = currentTier;
    this.requiredTier = requiredTier;
  }
}

export class UserNotFoundError extends IdentityError {
  readonly userId: string;
  constructor(userId: string, options?: ErrorOptions) {
    super("IDENTITY_USER_NOT_FOUND", `User ${userId} not found`, 404, options);
    this.userId = userId;
  }
}

/**
 * Operation not yet implemented. Used by `index.ts` stubs for Plan
 * BP-IDENTITY-S2. Throwing in production is always a bug.
 */
export class NotImplementedError extends IdentityError {
  constructor(operation: string) {
    super(
      "IDENTITY_NOT_IMPLEMENTED",
      `identity.${operation}() is not implemented yet (Plan BP-IDENTITY-S2)`,
      501,
    );
  }
}
