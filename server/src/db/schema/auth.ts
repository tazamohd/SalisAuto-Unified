/** Authentication and access control: sessions, impersonation, login
 *  devices, OTP, MFA, WebAuthn, identity providers, login throttling, the RBAC
 *  matrix, access policy and grants, and the administrator IP allowlist. */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  cidr,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { users } from './tenancy'

export const userSessions = pgTable(
  'user_sessions',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    /** Rotating refresh tokens share a family; reuse of a retired token in the
     *  family is the signal that one was stolen. */
    familyId: varchar('family_id', { length: ULID_LENGTH }).notNull(),
    userAgent: text('user_agent'),
    ip: varchar('ip', { length: 64 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: varchar('replaced_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byUser: index('user_sessions_user_idx').on(t.orgId, t.userId),
    /* ADR-009 Tier 2 (`drizzle/0138`): a session belongs to one of this
     *  organization's users — a refresh token with no subject is refused. */
    user: foreignKey({
      name: 'user_sessions_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/* ── OC-07: support impersonation ── */

/** One impersonation: platform support acting as a named tenant user
 *  (`drizzle/0112`).
 *
 *  **The row is the authority, not the token.** The access token an
 *  impersonated session carries names this row and repeats its deadline, so an
 *  ordinary request can refuse an expired impersonation with no read at all —
 *  but this is what a refresh re-reads and what ending one writes to. A
 *  self-contained token cannot be taken back; a row can, which is what makes
 *  one-click end mean anything. `user_sessions` beside it is built on the same
 *  reasoning.
 *
 *  **`orgId` is the subject's organization**, not the operator's: the record is
 *  about one of that tenant's users, and it is where the audit rows the session
 *  produces are filed (`audit/target.ts`). `actorOrgId` is kept beside it
 *  because where the operator came from is a different fact.
 *
 *  **Who can read it.** The platform scope and the subject themselves, and
 *  nobody else — not the subject's own owner. See the policies in 0112: the
 *  operator's identity is not disclosed to a tenant's auditors (the rule pack Q
 *  settled for `audit/platform.ts`), and it *is* disclosed to the one person it
 *  is about, which is what the banner renders.
 *
 *  **Who can end it.** Those two and nobody else. A tenant administrator who
 *  cuts an account off cannot close its impersonation record — an UPDATE with
 *  RETURNING needs a SELECT policy for the rows it reports, and granting the
 *  tenant one would undo the non-disclosure above. The record is corrected by
 *  the operator's own feed instead, which sweeps a row whose subject has been
 *  cut off and marks it `revoked`; the access stops on the next request
 *  regardless, through the per-request checks in `app.ts`. */
export const impersonationSessions = pgTable(
  'impersonation_sessions',
  {
    ...tenant,
    /** The platform operator who started it, their home tenant and their role.
     *  The role is stored rather than re-read: it is what authorised the
     *  impersonation at the time, and a later role change must not rewrite
     *  what the record says happened. */
    actorUserId: varchar('actor_user_id', { length: ULID_LENGTH }).notNull(),
    actorOrgId: varchar('actor_org_id', { length: ULID_LENGTH }).notNull(),
    actorRole: varchar('actor_role', { length: 32 }).notNull(),
    /** The operator's address and display name as they stood when the
     *  impersonation started.
     *
     *  Snapshotted, not joined: the banner is rendered by the **subject's**
     *  session, and `users` carries `p_tenant`, so a subject cannot read the
     *  row of an operator in another organization — which a platform operator
     *  normally is. Without these the banner would name nobody in exactly the
     *  deployment that matters. They are also the truer record: the identity
     *  that authorised the session, not whatever that account is renamed to
     *  afterwards. */
    actorEmail: varchar('actor_email', { length: 254 }).notNull(),
    actorName: varchar('actor_name', { length: 200 }).notNull(),
    /** The tenant user being acted as, and the role the session therefore ran
     *  with — stored for the same reason as `actorRole`. */
    subjectUserId: varchar('subject_user_id', { length: ULID_LENGTH }).notNull(),
    subjectRole: varchar('subject_role', { length: 32 }).notNull(),
    /** Mandatory, and with a floor the database agrees with rather than trusts
     *  the route about (`length(btrim(reason)) >= 10` in 0112). It is the only
     *  part of the record a reader cannot reconstruct from the rest. */
    reason: text('reason').notNull(),
    /** The refresh **family** the impersonation runs under, not one session row.
     *
     *  A family id survives every rotation (`auth/sessions.ts`), so this link
     *  holds for the whole impersonation instead of going stale on the first
     *  refresh — which is also what lets a refresh re-read the window from the
     *  `fid` the presented token already carries, with no extra claim to
     *  forge. Ending an impersonation is `revokeFamily` on this id: the same
     *  mechanism a stolen refresh token already triggers. */
    familyId: varchar('family_id', { length: ULID_LENGTH }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    /** The deadline, inside `IMPERSONATION_MAX_MINUTES` of `startedAt` — a
     *  CHECK, not only a schema, because the row outlives both the request
     *  that made it and the token it issued. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** `ended` · `expired` · `revoked` — see `impersonationEndReason`. Null
     *  exactly while `endedAt` is. */
    endedReason: varchar('ended_reason', { length: 16 }),
  },
  (t) => ({
    byOrg: index('impersonation_sessions_org_idx').on(t.orgId, t.branchId),
    live: index('impersonation_sessions_live_idx')
      .on(t.subjectUserId, t.expiresAt)
      .where(sql`ended_at IS NULL`),
    byActor: index('impersonation_sessions_actor_idx').on(t.actorUserId, t.startedAt),
    /* One live impersonation per subject, decided by the database rather than
     * by a check the route makes a statement earlier — see 0112. */
    oneLive: uniqueIndex('impersonation_sessions_one_live_idx')
      .on(t.subjectUserId)
      .where(sql`ended_at IS NULL`),
    byFamily: uniqueIndex('impersonation_sessions_family_idx').on(t.familyId),
  }),
)
/* ── end OC-07 ── */

/** The devices an account has signed in from, one row per device per user.
 *
 *  What a "device" is here: the SHA-256 of a long-lived id this server set in
 *  the `salis_did` cookie, together with the browser and platform family read
 *  off the user agent (`auth/devices.ts`). Neither half is stored — the
 *  fingerprint is a digest, and the label is the family (`Chrome on Android`),
 *  not the agent string. A sign-in whose fingerprint is not already here is a
 *  new device: the account holder is emailed and an audit row is written
 *  (OC-05/T22). It never refuses a sign-in; it only says one happened.
 *
 *  Deliberately not `user_sessions`: a session is one sign-in and is revoked,
 *  rotated and expired, so "have I seen this device before" cannot be asked of
 *  it — a revoked session would make a familiar laptop look new. And
 *  deliberately not `device_tokens`, which is a push address a phone registers
 *  and a phone that never enables notifications has none.
 *
 *  The cookie is a correlator, not a credential: holding it proves nothing and
 *  authorizes nothing. Clearing it makes the next sign-in look new, which is
 *  the safe direction for this feature to fail in — an alert too many, never
 *  one too few.
 *
 *  The `user_id` foreign key is ON DELETE RESTRICT, the rule 0077 settled
 *  (`drizzle/0183`, release gate RB-11; 0111 created it as cascade). Users are
 *  soft-deleted, and `POST /auth/delete-account` deletes these rows explicitly
 *  before anonymising the account, so a hard delete of a `users` row must
 *  remove the user's devices first. */
export const userLoginDevices = pgTable(
  'user_login_devices',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `sha256(deviceId + '\n' + userAgentFamily)`, hex. */
    fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
    /** The user-agent family, for the alert and the device list to name. */
    label: varchar('label', { length: 120 }).notNull(),
    lastIp: varchar('last_ip', { length: 64 }),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    loginCount: integer('login_count').notNull().default(1),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose login device: an authentication surface.
     *  A single-column key until `0189`. */
    user: foreignKey({
      name: 'user_login_devices_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
    byFingerprint: uniqueIndex('user_login_devices_user_fingerprint_idx').on(
      t.orgId,
      t.userId,
      t.fingerprint,
    ),
    byUser: index('user_login_devices_user_idx').on(t.orgId, t.userId),
  }),
)

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    channel: varchar('channel', { length: 8 }).notNull(),
    destination: varchar('destination', { length: 254 }).notNull(),
    /** Hashed. A plaintext OTP column is a credential at rest. */
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** What a bound challenge proves, and about which record (0034, DEF-004).
     *  Both NULL for login, reset and invite rows; both set, and only set, on
     *  `channel = 'approval'` rows — two CHECKs hold that. Not in the
     *  application role's column UPDATE grant, so a binding cannot be moved. */
    purpose: varchar('purpose', { length: 32 }),
    subjectId: varchar('subject_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byDestination: index('otp_destination_idx').on(t.destination, t.createdAt) }),
)

/** A user's TOTP enrolment and recovery codes. The shared secret is sealed
 *  (`security/secretbox.ts`) because the server must read it back to compute
 *  a code; the recovery codes are only ever compared, so they are hashed. */
export const userMfa = pgTable(
  'user_mfa',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    totpSecretSealed: text('totp_secret_sealed'),
    /** Null while an enrolment is pending its first code. 2FA is enforced at
     *  sign-in only once this is set. */
    totpConfirmedAt: timestamp('totp_confirmed_at', { withTimezone: true }),
    /** The last 30-second step a code was accepted for; a code for this step
     *  or an earlier one is refused, so an observed code cannot be replayed. */
    lastUsedStep: bigint('last_used_step', { mode: 'number' }),
    recoveryCodeHashes: jsonb('recovery_code_hashes').$type<string[]>().notNull().default([]),
  },
  (t) => ({ perUser: uniqueIndex('user_mfa_org_user_idx').on(t.orgId, t.userId) }),
)

/** Registered passkeys / security keys (WebAuthn). */
export const webauthnCredentials = pgTable(
  'webauthn_credentials',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** base64url, as the authenticator reports it. Globally unique: one
     *  authenticator credential belongs to one account. */
    credentialId: text('credential_id').notNull(),
    /** base64url COSE public key. */
    publicKey: text('public_key').notNull(),
    counter: bigint('counter', { mode: 'number' }).notNull().default(0),
    transports: jsonb('transports').$type<string[]>().notNull().default([]),
    deviceType: varchar('device_type', { length: 16 }),
    backedUp: boolean('backed_up').notNull().default(false),
    name: varchar('name', { length: 80 }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  },
  (t) => ({
    byCredential: uniqueIndex('webauthn_credentials_credential_idx').on(t.credentialId),
    byUser: index('webauthn_credentials_user_idx').on(t.orgId, t.userId),
  }),
)

/** A customer's PIN (0187) — an alternative to a texted code for signing an
 *  estimate while signed in, and for signing in on a device that has already
 *  completed a code. One live row per account. The PIN is argon2id-hashed with
 *  the password primitive (`auth/password.ts`); five wrong tries lock it for
 *  fifteen minutes. Setting or changing it always needs a fresh code. */
export const customerPins = pgTable(
  'customer_pins',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    pinHash: text('pin_hash').notNull(),
    failedAttempts: integer('failed_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    /** Locks since the PIN was last set; the third sets `resetRequired`. */
    lockCount: integer('lock_count').notNull().default(0),
    /** Tries made while locked or awaiting reset — counted and audited. */
    lockedAttempts: integer('locked_attempts').notNull().default(0),
    /** After repeated locks the PIN does nothing until set again with a code. */
    resetRequired: boolean('reset_required').notNull().default(false),
  },
  (t) => ({
    byUser: uniqueIndex('customer_pins_user_idx').on(t.userId),
  }),
)

/** A device trusted for PIN sign-in (0187). Issued only to a device that has
 *  just answered a texted code; the token is 256 random bits, shown once and
 *  stored as its SHA-256. Revoked when the PIN changes or is removed. */
export const customerPinDevices = pgTable(
  'customer_pin_devices',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    /** Browser and platform, versions dropped (`familyOf`); never the raw agent. */
    label: varchar('label', { length: 80 }).notNull().default('Unknown device'),
  },
  (t) => ({
    byToken: uniqueIndex('customer_pin_devices_token_idx').on(t.tokenHash),
    byUser: index('customer_pin_devices_user_idx').on(t.orgId, t.userId),
  }),
)

/** Short-lived, single-use challenges for flows that start before a session
 *  exists — a WebAuthn ceremony, an OIDC authorization request. Auth plane
 *  only (`auth/context.ts`), like `otp_challenges`; not tenant-owned. */
export const authChallenges = pgTable(
  'auth_challenges',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    /** `webauthn_register` · `webauthn_login` · `webauthn_punch` · `sso` ·
     *  `estimate_passkey_sign` (a customer's passkey signature on one
     *  estimate; the payload carries the estimate id, version and total). */
    purpose: varchar('purpose', { length: 24 }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }),
    /** The WebAuthn challenge, or a SHA-256 of the OIDC `state`. */
    challenge: text('challenge').notNull(),
    /** Flow data: for SSO the organization the state was issued for (fixed
     *  server-side at start), the nonce and the PKCE verifier; for a WebAuthn
     *  registration the organization of the registering user. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byChallenge: index('auth_challenges_challenge_idx').on(t.purpose, t.challenge) }),
)

/** An organization's own OIDC identity provider — one per organization. The
 *  client secret is sealed. `allowed_domains`, when non-empty, is an extra
 *  gate on the verified email's domain. */
export const orgIdentityProviders = pgTable(
  'org_identity_providers',
  {
    ...tenant,
    issuer: varchar('issuer', { length: 300 }).notNull(),
    clientId: varchar('client_id', { length: 200 }).notNull(),
    clientSecretSealed: text('client_secret_sealed'),
    allowedDomains: jsonb('allowed_domains').$type<string[]>().notNull().default([]),
    scopes: varchar('scopes', { length: 200 }).notNull().default('openid email profile'),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => ({ perOrg: uniqueIndex('org_identity_providers_org_idx').on(t.orgId) }),
)

/** A user's link to an external identity (`issuer` + `sub`). After the first
 *  SSO sign-in matches a user by verified email, later ones match by this. */
export const userIdentities = pgTable(
  'user_identities',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    issuer: varchar('issuer', { length: 300 }).notNull(),
    subject: varchar('subject', { length: 255 }).notNull(),
  },
  (t) => ({ bySubject: uniqueIndex('user_identities_org_subject_idx').on(t.orgId, t.issuer, t.subject) }),
)

/** Failed sign-in counters shared by every API instance (migration 0033).
 *
 *  Pre-tenant by nature, so no `org_id`; FORCE RLS with a platform-scope-only
 *  policy confines every read and write to the auth plane
 *  (`src/auth/context.ts`). `kind` is
 *  `account` (keyed on the normalised email string, never the user id, so a
 *  lockout does not enumerate accounts) or `ip`. `subject_hash` is
 *  `sha256(kind:value)` — no raw address at rest. See `LoginThrottle` in
 *  `src/auth/service.ts`. */
export const loginThrottle = pgTable(
  'login_throttle',
  {
    kind: varchar('kind', { length: 8 }).notNull(),
    subjectHash: varchar('subject_hash', { length: 64 }).notNull(),
    failures: integer('failures').notNull().default(0),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.kind, t.subjectHash] }),
    byUpdated: index('login_throttle_updated_idx').on(t.updatedAt),
  }),
)

/* ── RBAC matrix (admin) ──
 *
 *  Editable PERMS cells: one row per (org, module, role). Authorization reads
 *  the effective matrix — static `PERMS` with this org's active rows overlaid —
 *  resolved once per request by the auth hook (`security/permission-matrix.ts`).
 *  Empty table ⇒ pure static `PERMS`. Soft-deleted rows do not authorize.
 *
 *  Written by `routes/rbac-matrix.ts` (static-gated editor; every write
 *  invalidates that org's matrix cache).
 *
 *  One cell per (org, module, role) is enforced by a partial unique index
 *  rather than a composite primary key: `...tenant` already supplies the `id`
 *  primary key that every other table here uses, and a second PRIMARY KEY on
 *  the same table is invalid in PostgreSQL. Partial on `deleted_at is null`
 *  so a soft-deleted cell does not block re-creating it — the same shape as
 *  `users_org_email_idx` and the other tenant-scoped uniques above. */
/** The tenant's access policy — one row per organization.
 *
 *  Two switches, both defaulting to the behaviour that shipped, so an existing
 *  deployment changes nothing by migrating. `access_model` decides how much
 *  authority `user_access_grants` carries; `branch_confinement` decides
 *  whether a role whose scope is `all` is narrowed to its own branch at the
 *  database. See `packages/contract/src/entities/user-access.ts` for what each
 *  value means — this table stores the choice, it does not define it. */
export const orgAccessPolicy = pgTable(
  'org_access_policy',
  {
    ...tenant,
    accessModel: varchar('access_model', { length: 16 }).notNull().default('role'),
    branchConfinement: varchar('branch_confinement', { length: 16 }).notNull().default('off'),
    /** OC-06. The switch for `admin_ip_allowlist`, on the row that already
     *  holds one-per-organization access configuration rather than in a table
     *  of its own for one boolean. Off by default and off for every existing
     *  row, so an upgrade changes nobody's sign-in: a tenant types its ranges
     *  in first and turns the list on when it is ready. */
    adminIpAllowlistEnabled: boolean('admin_ip_allowlist_enabled').notNull().default(false),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    onePerOrg: uniqueIndex('org_access_policy_org_idx')
      .on(t.orgId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Per-user access grants — the "what may *this person* do" axis.
 *
 *  Inert while the org's `access_model` is `role`: the rows are stored and
 *  editable, and the resolver ignores them. That is deliberate, so a tenant can
 *  prepare a full set of assignments and switch models once, rather than
 *  switching first and locking people out while the grants are typed in.
 *
 *  An empty `actions` is a value, not an absence: under `role_user` it revokes
 *  a module the role grants. A missing row means nothing was said. */
export const userAccessGrants = pgTable(
  'user_access_grants',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    module: varchar('module', { length: 32 }).notNull(),
    actions: varchar('actions', { length: 6 }).notNull().default(''),
    reason: text('reason'),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    cellPerUser: uniqueIndex('user_access_grants_org_user_module_idx')
      .on(t.orgId, t.userId, t.module)
      .where(sql`${t.deletedAt} is null`),
    byUser: index('user_access_grants_user_idx').on(t.orgId, t.userId),
  }),
)

/* ── OC-06: the administrator IP allowlist ── */

/** One allowed network per row. Inert until
 *  `org_access_policy.admin_ip_allowlist_enabled` is true.
 *
 *  `cidr`, not `varchar`: the column refuses anything that is not a network,
 *  stores it masked (`10.0.0.5/8` is kept as `10.0.0.0/8`), and lets the match
 *  be `$ip::inet <<= cidr` — PostgreSQL's own containment, rather than address
 *  arithmetic written twice and agreeing by luck. It also makes the two
 *  families behave: an IPv4 address is never contained in an IPv6 range, which
 *  is the correct answer and not one a string comparison would have reached.
 *
 *  Organization-owned, like the policy row it hangs off: `branch_id` is always
 *  null, so a branch-scoped administrator reads the same list the owner does.
 *  Nobody signs in "to a branch". */
export const adminIpAllowlist = pgTable(
  'admin_ip_allowlist',
  {
    ...tenant,
    cidr: cidr('cidr').notNull(),
    label: varchar('label', { length: 120 }),
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    oncePerOrg: uniqueIndex('admin_ip_allowlist_org_cidr_idx')
      .on(t.orgId, t.cidr)
      .where(sql`${t.deletedAt} is null`),
  }),
)
/* ── end OC-06 ── */

/** One organization's override of a shipped `PERMS` cell. It applies to every
 *  branch, so `branch_id` is always NULL here: 0195 enforces that with
 *  `rbac_matrix_org_level_check`, because `r_branch` would hide a stamped row
 *  from the other branches and hand them the default back. */
export const rbacMatrix = pgTable(
  'rbac_matrix',
  {
    ...tenant,
    module: varchar('module', { length: 32 }).notNull(),
    role: varchar('role', { length: 32 }).notNull(),
    actions: varchar('actions', { length: 6 }).notNull().default(''),
    /** Who last edited this cell, for audit. */
    updatedBy: varchar('updated_by', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    cellPerOrg: uniqueIndex('rbac_matrix_org_module_role_idx')
      .on(t.orgId, t.module, t.role)
      .where(sql`${t.deletedAt} is null`),
  }),
)
/* ── end RBAC matrix ── */
