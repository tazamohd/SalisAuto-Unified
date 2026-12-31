/** The authentication service: everything `API_ENDPOINTS.md` §Auth promises,
 *  with the database work in one place and the HTTP shape in `routes.ts`.
 *
 *  The properties worth stating, because they are the ones a reviewer should
 *  check rather than take on trust:
 *
 *  - **The role always comes from the database, never from a token.** A refresh
 *    re-reads the user row, so a role that was revoked or downgraded stops
 *    working within the access token's fifteen minutes rather than within the
 *    refresh token's thirty days.
 *  - **Failure messages do not distinguish "no such user" from "wrong
 *    password".** Both are `invalid credentials`, and both pay for an argon2
 *    verification, so neither the message nor the clock enumerates accounts.
 *  - **`forgot-password` always answers the same way.** Whether or not the
 *    address exists. Anything else is a user directory with a web form.
 *  - **A password change signs every device out.** Changing a password because
 *    it may have leaked is worthless if the sessions opened with it survive.
 */
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  CR_NUMBER_TAKEN_MESSAGE,
  IMPERSONATION_MAX_MINUTES,
  ORGANIZATION_KIND_META,
  accountExpired,
  defaultServicesFor,
  normalizeLoginPhone,
  type PhoneSignInChoice,
  type PhoneSignInSelection,
  ROLE_IDS,
  STAFF_ACCOUNT_ROLES,
  roleId,
  scopeOf,
  type ImpersonationBanner,
  type ImpersonationRow,
  type ImpersonationStart,
  type InviteMembership,
  type InvitePreview,
  type OrganizationKind,
  type PublicGarage,
  type PublicGarageQuery,
  type RoleId,
  type StaffCreationWarning,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import {
  branches,
  customers,
  customerPinDevices,
  customerPins,
  deviceTokens,
  garageApplications,
  notificationPreferences,
  organizations,
  services,
  technicians,
  userLoginDevices,
  userMfa,
  users,
} from '../db/schema'
import { seedFinanceSetup } from '../accounting/templates/seed-finance-setup'
import { seedOrganizationDefaults } from '../modules/org-defaults/org-defaults.service'
import {
  activateEmployeeRecordForAcceptedInvite,
  ensureEmployeeRecordForStaff,
  type EmployeeRecordOutcome,
} from '../modules/staff-records/staff-records.service'
import { linkTechnicianAccount } from '../writers/technician-writers'
import type { Database } from '../db/client'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { sessionPrincipal, withAuthPlane } from './context'
import { AlertUndeliverable, unconfiguredAlerts, type SecurityAlertSink } from './alerts'
import type { AuthConfig } from './config'
import { deviceIdentity, recordLoginDevice } from './devices'
import {
  ResendTooSoon,
  assertCanDeliver,
  deliverableChannels,
  issueChallenge,
  peekRecoveryToken,
  recoveryToken,
  splitRecoveryToken,
  verifyChallenge,
  verifyRecoveryToken,
  reportCodeUsed,
  type OtpChannel,
  type OtpDeliveryChannel,
  type OtpTransport,
  type PhoneDelivery,
} from './otp'
import {
  checkPasswordPolicy,
  generateTemporaryPassword,
  hashPassword,
  needsRehash,
  verifyPassword,
} from './password'
import { phoneAccounts, spendTicket, ticketFor } from './phone-accounts'
import {
  createSession,
  judge,
  listSessions,
  loadSession,
  newFamilyId,
  newSessionId,
  retire,
  revokeAllSessions,
  revokeFamily,
  revokeSession,
  revokeUserSessions,
  type DeviceSummary,
} from './sessions'
import { InvalidRefreshToken, digestsMatch, hashSecret, type TokenSigner } from './tokens'
/* ── OC-06: the administrator IP allowlist ── */
import {
  evaluateAdminIpAllowlist,
  isAllowlistSubject,
  normalizeClientIp,
  refusesSignIn,
} from '../security/admin-ip-allowlist'
/* ── end OC-06 ── */

import * as impersonations from './impersonation'

export class AuthFailure extends Error {
  readonly code:
    | 'invalid_credentials'
    | 'account_disabled'
    | 'session_invalid'
    | 'reuse_detected'
    /* ── BLK-013 pack Q: platform administration ── */
    | 'organization_suspended'
    /* ── end pack Q ── */
    /* ── OC-06: the organization's IP allowlist refused this address ── */
    | 'admin_ip_not_allowed'
    /* ── end OC-06 ── */

    /* ── OC-07: support impersonation and time-limited accounts ── */
    /** The account has passed `users.expires_at`. Distinct from
     *  `account_disabled`: a disabled account can be re-enabled by an
     *  administrator, while an expired one has reached a date somebody set,
     *  and the fix is a new expiry rather than a status change. */
    | 'account_expired'
    /** The impersonation this session ran under has been ended or has run
     *  out. Not `session_invalid`: the refresh token itself is sound, the
     *  authority behind it is not, and the operator needs to know which. */
    | 'impersonation_ended'
    /* ── end OC-07 ── */
  constructor(code: AuthFailure['code'], message: string) {
    super(message)
    this.name = 'AuthFailure'
    this.code = code
  }
}

export class LockedOut extends Error {
  readonly retryAfterSeconds: number
  constructor(retryAfterSeconds: number) {
    super(`Too many failed sign-in attempts. Try again in ${retryAfterSeconds}s.`)
    this.name = 'LockedOut'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export interface AuthenticatedUser {
  id: string
  email: string
  name: string
  /** The role every check runs against: the acting role when one is set. */
  role: RoleId
  /** The role the account actually holds. Differs from `role` only while the
   *  `test` account is acting as another one. */
  baseRole: RoleId
  orgId: string
  branchId: string | null
  /** The `customers` row this account is, for a portal login; null for staff.
   *  Read from the row on every login and refresh rather than carried forward,
   *  so unlinking an account takes effect within an access token's lifetime. */
  customerId: string | null
  status: string
  /** When this account stops working, ISO-8601, or null for one that does not
   *  (OC-07). Read from the row on every login and refresh rather than carried
   *  forward, so moving or clearing an expiry takes effect within an access
   *  token's lifetime rather than a refresh token's — the same reasoning
   *  `customerId` above is re-read for. */
  expiresAt: string | null
  /** An administrator reset this account's password, so the credential it just
   *  signed in with is one somebody else chose and knows. Read from `users` on
   *  every login and refresh, and carried into the access token, so clearing it
   *  takes effect within the token's lifetime. */
  mustChangePassword: boolean
}

/** The only role permitted to act as another one. */
const SWITCHABLE_BASE_ROLE: RoleId = 'test'

/** Roles the test account may act as: every role in the matrix whose data
 *  scope stays inside one tenant. Derived from `ROLE_META`, not listed by hand,
 *  so a role later given `platform` scope drops out automatically rather than
 *  waiting for someone to remember this list. `superadmin` is also named
 *  explicitly, as a second and independent reason to refuse it: acting as it
 *  used to mint a `platform`-scope token, and `app_scope() = 'platform'` is the
 *  branch every row-level policy bypasses on — the test account became a
 *  cross-tenant reader (S0-T4). `test` itself stays in the list (scope `all`),
 *  because acting as `test` is how the account returns to itself. */
export const SWITCHABLE_TARGET_ROLES: readonly RoleId[] = ROLE_IDS.filter(
  (role) => role !== 'superadmin' && scopeOf(role) !== 'platform',
)

export class RegistrationRefused extends Error {
  readonly code: 'email_taken' | 'weak_password' | 'unknown_garage' | 'invalid_phone' | 'cr_number_taken'
  readonly field: string
  constructor(code: RegistrationRefused['code'], message: string, field: string) {
    super(message)
    this.name = 'RegistrationRefused'
    this.code = code
    this.field = field
  }
}

export class RoleSwitchRefused extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RoleSwitchRefused'
  }
}

export class CustomerPortalAccessRefused extends Error {
  readonly code: 'not_found' | 'no_email' | 'already_linked' | 'email_taken'
  constructor(code: CustomerPortalAccessRefused['code'], message: string) {
    super(message)
    this.name = 'CustomerPortalAccessRefused'
    this.code = code
  }
}

/* ── OC-07: support impersonation ── */
/** Why an impersonation could not be started. Each code is a different
 *  sentence to the operator — "that account is disabled" and "somebody is
 *  already acting as them" send them to different places — so the route maps
 *  the code rather than relaying one refusal for all of them. */
export class ImpersonationRefused extends Error {
  readonly code: impersonations.ImpersonationRefusal
  constructor(code: impersonations.ImpersonationRefusal, message: string) {
    super(message)
    this.name = 'ImpersonationRefused'
    this.code = code
  }
}
/** The sentence for each refusal. Separate from the class so the words live
 *  beside each other and the difference between them is reviewable: an
 *  operator told "that account is disabled" goes to the tenant's
 *  administrator, one told "somebody is already acting as them" goes to the
 *  impersonation feed, and one told nothing useful opens a support ticket
 *  about the support tool. */
export function refusalMessage(code: impersonations.ImpersonationRefusal): string {
  switch (code) {
    case 'not_found':
      return 'There is no such account.'
    case 'self':
      return 'You cannot act as your own account.'
    case 'platform_operator':
      return 'A platform operator cannot be impersonated.'
    case 'inactive':
      return 'That account is not active, so no session can be opened as it.'
    case 'expired':
      return 'That account has reached its end date, so no session can be opened as it.'
    case 'organization_suspended':
      return 'That organization is suspended, so no session can be opened inside it.'
    case 'already_active':
      return 'Somebody is already acting as that account. End that impersonation first.'
    case 'other_tenant':
      return 'That account is not in the tenant this session was opened for, so no session was started.'
    case 'window_too_long':
      return `An impersonation may not run longer than ${IMPERSONATION_MAX_MINUTES} minutes.`
  }
}
/* ── end OC-07 ── */

export class StaffCreationRefused extends Error {
  readonly code: 'email_taken' | 'invalid_role' | 'invalid_branch' | 'invalid_expiry'
  readonly field: string
  constructor(code: StaffCreationRefused['code'], message: string, field: string) {
    super(message)
    this.name = 'StaffCreationRefused'
    this.code = code
    this.field = field
  }
}

/** Internal roles `POST /admin/staff` may create — a garage's own employees.
 *
 *  `owner` and `superadmin` are excluded: nobody hands out tenant ownership or
 *  platform administration from a form. `supplier` and `customer` are
 *  excluded because they have their own onboarding paths (Phase D's
 *  supplier-as-tenant application, and `registerCustomer`/`POST /customers`
 *  respectively) — a supplier or customer created here would bypass whatever
 *  that path is responsible for. `test` is provisioning-only. */
export const STAFF_ROLES: readonly RoleId[] = [
  'manager',
  'advisor',
  'technician',
  'qc',
  'parts',
  'accountant',
  'hr',
  'frontdesk',
  'callcenter',
  'procurement',
]

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: 'Bearer'
  sessionId: string
  /** Seconds until the refresh token — and the session row behind it —
   *  expires. Internal to the API: `sendTokens` uses it to size the refresh
   *  cookie in cookie mode, and it is not added to the JSON response, which
   *  keeps the fields it has always returned. */
  refreshExpiresIn: number
}

/** Sign-in step one succeeded and a second factor is owed. No session exists
 *  yet; `mfaToken` is a five-minute ticket `POST /auth/2fa/verify` redeems. */
export interface MfaChallenge {
  mfaRequired: true
  mfaToken: string
  methods: ('totp' | 'recovery_code')[]
}

/** How a session was opened, for the audit row. */
/** `pin` is a customer's PIN on a device that has already completed a texted
 *  code (`auth/customer-pin.ts`) — never a PIN alone. */
export type SignInMethod = 'password' | 'otp' | 'totp' | 'recovery_code' | 'passkey' | 'sso' | 'pin'

export interface RequestFacts {
  ip?: string
  userAgent?: string
  requestId?: string
  /** The `salis_did` correlator the route read from the request's cookies, or
   *  the fresh one it is about to set (OC-05/T22). A correlator, never a
   *  credential: `auth/devices.ts` says what it is and is not. Absent for a
   *  caller that keeps no cookies, which makes every sign-in look like a new
   *  device — an alert too many rather than one too few. */
  deviceId?: string
}

/** What a sign-in attempt is counted against. `account` is the normalised
 *  email string; `ip` is the source address when the request has one. */
export interface ThrottleKeys {
  account: string
  ip?: string
}

/** Brute-force lockout, shared by every API instance through `login_throttle`
 *  (migration 0033). It replaced an in-process Map keyed on `email|ip`, which
 *  granted `LOGIN_MAX_ATTEMPTS` per instance, forgot everything on restart,
 *  and was reset for the same account simply by rotating the source IP.
 *
 *  Two independent counters per attempt:
 *
 *  - **account** — the normalised email *string*, never `users.id`. If only
 *    existing users could be locked, a 429 would tell an attacker which
 *    addresses exist, which is exactly what the identical-failure rule in the
 *    header comment refuses to do. An unknown address locks exactly like a
 *    known one. The lock holds regardless of source IP.
 *  - **ip** — a separate, larger budget (`LOGIN_IP_MAX_ATTEMPTS`) across all
 *    emails, so spraying many accounts from one host is throttled too.
 *
 *  Every attempt is *reserved* against both counters before the password is
 *  verified (`reserve`), so the lock bounds a parallel burst, not just a
 *  sequential one. A successful sign-in then clears the *account* counter and
 *  refunds only its own IP reservation. Clearing the IP counter outright would
 *  let an attacker holding one valid account reset their own IP bucket
 *  between guesses at other people's.
 *
 *  Trade-off, stated: anyone can lock a known address out for
 *  `LOGIN_LOCKOUT_SECONDS` by failing against it. That denial is bounded by the
 *  lockout length and is the price of a lock that cannot be dodged by changing
 *  IP; the per-route rate limiter still caps how fast anyone can do it.
 *
 *  Every read and write happens on the auth plane: the table is FORCE RLS with
 *  a platform-scope-only policy, so no tenant route can see or clear it. Time
 *  comes from the database's `now()`, never the app instance's clock, so clock
 *  skew between instances cannot shorten or stretch a lock. Keys are stored as
 *  `sha256(kind:value)`. The reservation runs identically for known and
 *  unknown addresses, before the user lookup, so it adds no timing signal; the
 *  dummy-hash path in `verifyPassword` is untouched. */
export class LoginThrottle {
  /** Failures older than this stop counting. The in-process version forgot on
   *  restart; now that state persists, occasional typos spread over days must
   *  not accumulate into a lockout. At least the lockout length, so a window
   *  never closes before the lock it produced expires. */
  private readonly windowSeconds: number

  constructor(
    private readonly db: Database,
    private readonly config: AuthConfig,
  ) {
    this.windowSeconds = Math.max(900, config.LOGIN_LOCKOUT_SECONDS)
  }

  private subjects(keys: ThrottleKeys): { kind: 'account' | 'ip'; hash: string; max: number }[] {
    const out: { kind: 'account' | 'ip'; hash: string; max: number }[] = [
      { kind: 'account', hash: hashSecret(`account:${keys.account}`), max: this.config.LOGIN_MAX_ATTEMPTS },
    ]
    if (keys.ip) {
      out.push({ kind: 'ip', hash: hashSecret(`ip:${keys.ip}`), max: this.config.LOGIN_IP_MAX_ATTEMPTS })
    }
    return out
  }

  /** Reserves one attempt against every key *before* the password is looked
   *  at, and throws `LockedOut` if any key is already over budget.
   *
   *  Why reserve rather than check-then-count: the first version read the lock
   *  state with a plain SELECT, verified the password, and only then recorded
   *  the failure. argon2 queues on a small libuv threadpool, so every request
   *  already in flight when the count crossed the limit had passed the check
   *  and still had its guess evaluated. An attacker bursting N parallel
   *  requests across rotated IPs got N guesses per lockout cycle instead of
   *  `LOGIN_MAX_ATTEMPTS`. Here the check and the count are one statement per
   *  key, serialised on the row's lock, so at most `max` attempts per window
   *  ever reach `verifyPassword` — however many arrive at once, on however
   *  many instances.
   *
   *  Every attempt counts as a failure until proven otherwise; `succeed()`
   *  settles the books for the ones that were not. Row semantics per upsert:
   *
   *  - currently locked: `failures` is forced to `max + 1` — the marker for
   *    "refused" — and the lock is left alone. Refusals never extend a lock, or
   *    hammering a locked account would keep it locked forever;
   *  - lock expired, or window closed: start again from 1;
   *  - otherwise `failures + 1`, capped at `max + 1`. Reaching `max` sets the
   *    lock: the `max`-th attempt is still admitted (it is the last guess in
   *    the budget) and everything after it is refused.
   *
   *  An attempt is admitted iff the returned `failures <= max` for every key.
   *  A refusal throws inside the transaction, which rolls the whole reservation
   *  back: a request refused on its IP does not also burn a slot of the
   *  account's budget (or vice versa), and the `max + 1` marker never persists.
   *
   *  Keys are always taken in the same order (account, then ip), so two
   *  reservations cannot deadlock on each other's rows. The statement runs
   *  identically for known and unknown addresses, before the user lookup, so
   *  it adds no timing signal. */
  async reserve(keys: ThrottleKeys): Promise<void> {
    const window = this.windowSeconds
    const lockout = this.config.LOGIN_LOCKOUT_SECONDS
    await withAuthPlane(this.db, async (tx) => {
      let retryAfter = 0
      for (const subject of this.subjects(keys)) {
        /* postgres-js sends parameters untyped, hence the explicit casts.
         * `locked` is tested first in every CASE, so `fresh` is only consulted
         * for a row with no lock in force. */
        const locked = sql`(t.locked_until is not null and t.locked_until > now())`
        const fresh = sql`(t.locked_until is not null
          or t.window_started_at <= now() - ${window}::int * interval '1 second')`
        const next = sql`(case when ${fresh} then 1 else t.failures + 1 end)`
        const rows = (await tx.execute(sql`
          insert into login_throttle as t
            (kind, subject_hash, failures, window_started_at, locked_until, updated_at)
          values (
            ${subject.kind}, ${subject.hash}, 1, now(),
            case when 1 >= ${subject.max}::int then now() + ${lockout}::int * interval '1 second' end,
            now())
          on conflict (kind, subject_hash) do update set
            failures = case
              when ${locked} then ${subject.max}::int + 1
              else least(${next}, ${subject.max}::int + 1) end,
            window_started_at = case
              when ${locked} then t.window_started_at
              when ${fresh} then now()
              else t.window_started_at end,
            locked_until = case
              when ${locked} then t.locked_until
              when ${next} >= ${subject.max}::int then now() + ${lockout}::int * interval '1 second'
              else null end,
            updated_at = now()
          returning failures,
            ceil(extract(epoch from (locked_until - now())))::int as retry_after
        `)) as unknown as { failures: number; retry_after: number | null }[]
        const row = rows[0]
        if (row && Number(row.failures) > subject.max) {
          retryAfter = Math.max(retryAfter, Number(row.retry_after ?? 1), 1)
        }
      }
      /* Thrown inside the transaction on purpose: see the rollback note above. */
      if (retryAfter > 0) throw new LockedOut(retryAfter)

      /* Opportunistic pruning, so the table does not grow without bound under
       * a spray of one-off addresses. Probabilistic rather than on every
       * attempt: it is housekeeping, not a correctness property. */
      if (Math.random() < 0.01) {
        await tx.execute(sql`
          delete from login_throttle
           where updated_at < now() - interval '1 day'
             and (locked_until is null or locked_until < now())
        `)
      }
    })
  }

  /** Settles a reservation that turned out to be a successful sign-in.
   *
   *  - account: the row is deleted — a correct password forgives the typos
   *    before it, as the in-process version did;
   *  - ip: exactly this attempt's reservation is refunded, never more. Net of
   *    reserve + refund, a success leaves the IP count where it was, which is
   *    the rule the class comment states: an attacker's own valid account must
   *    not launder their IP between guesses at other people's. If this attempt
   *    was the one that reached `max` (so it set the lock), the refund brings
   *    the count back under budget and lifts that lock — nothing else could
   *    have been admitted while it held, so no other attempt's lock is lifted.
   *
   *  Both in one transaction, same key order as `reserve`. */
  async succeed(keys: ThrottleKeys): Promise<void> {
    const account = hashSecret(`account:${keys.account}`)
    const ip = keys.ip ? hashSecret(`ip:${keys.ip}`) : null
    const max = this.config.LOGIN_IP_MAX_ATTEMPTS
    await withAuthPlane(this.db, async (tx) => {
      await tx.execute(sql`delete from login_throttle where kind = 'account' and subject_hash = ${account}`)
      if (ip) {
        await tx.execute(sql`
          update login_throttle
             set failures = greatest(failures - 1, 0),
                 locked_until = case when failures - 1 < ${max}::int then null else locked_until end,
                 updated_at = now()
           where kind = 'ip' and subject_hash = ${ip}
        `)
      }
    })
  }
}

export interface AuthDeps {
  db: Database
  config: AuthConfig
  signer: TokenSigner
  transport: OtpTransport
  throttle: LoginThrottle
  /** Where a new-device sign-in alert goes (OC-05/T22). Defaults to the
   *  refusing sink, which records the alert as undelivered rather than
   *  pretending it was sent. */
  alerts?: SecurityAlertSink
  /** Whether `POST /auth/switch-role` is served at all. Off in production
   *  (`buildAuth` passes `NODE_ENV !== 'production'`): the test account is a
   *  development and QA instrument, and a deployment that happens to carry one
   *  must not also carry the means to change what it is. */
  allowRoleSwitch: boolean
}

type UserRow = typeof users.$inferSelect

function toUser(row: UserRow): AuthenticatedUser {
  const parsed = roleId.safeParse(row.role)
  if (!parsed.success) {
    /* A role in the database that is not one of the matrix's is a data defect,
     * and the safe reading of it is *no access*, not a default. Failing closed
     * here is the server-side half of F-006. */
    throw new AuthFailure(
      'account_disabled',
      'This account carries a role the system does not recognise. Contact an administrator.',
    )
  }
  /* `acting_role` is read with the same suspicion as `role`: an unparseable
   * value is a data defect, and the safe reading of a defect is the account's
   * own role rather than a guess. A stored acting role is honoured only for the
   * one account allowed to have set it, so a value written into this column for
   * any other user grants nothing. And only when it is still an allowed target:
   * a stored acting role outside `SWITCHABLE_TARGET_ROLES` — `superadmin`
   * written before that rule existed, or a row restored from another database —
   * is read as the account's own role. Not honoured, and not thrown on either:
   * the same safe reading of a defect. Without this, fixing `switchRole` alone
   * would leave such a row minting platform-scope tokens on every login and
   * refresh. */
  const acting = row.actingRole ? roleId.safeParse(row.actingRole) : null
  const effective =
    acting?.success &&
    parsed.data === SWITCHABLE_BASE_ROLE &&
    SWITCHABLE_TARGET_ROLES.includes(acting.data)
      ? acting.data
      : parsed.data
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: effective,
    baseRole: parsed.data,
    orgId: row.orgId,
    branchId: row.branchId,
    customerId: row.customerId ?? null,
    status: row.status,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    mustChangePassword: row.mustChangePassword === true,
  }
}

function principalOf(user: AuthenticatedUser): Principal {
  return sessionPrincipal({
    userId: user.id,
    orgId: user.orgId,
    branchId: user.branchId,
    role: user.role,
    customerId: user.customerId,
  })
}


/* ── BLK-013 pack Q: platform administration ── */
/** Refuses a session for a tenant the platform has suspended (or that no
 *  longer exists). Called where a token is minted — `openSession` (login,
 *  register, role switch) and `refresh` — so suspension stops every way back
 *  in, not only the front door. Runs under the session principal: `p_self`
 *  admits the user's own organization row and no other, so this cannot be
 *  pointed at somebody else's tenant.
 *
 *  In `login` it runs only after the password verified and the throttle was
 *  settled: the tenant's state is disclosed only to someone who proved the
 *  credential, and a suspended tenant's users are not also rate-locked for
 *  the attempts they make while it is suspended. */
async function assertOrganizationActive(tx: Tx, orgId: string): Promise<void> {
  const [org] = await tx
    .select({ status: organizations.status, deletedAt: organizations.deletedAt })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  if (!org || org.deletedAt || org.status !== 'active') {
    throw new AuthFailure(
      'organization_suspended',
      'This organization is suspended. Contact the platform administrator.',
    )
  }
}
/* ── end pack Q ── */

/* ── OC-06: the administrator IP allowlist ── */
export const ADMIN_IP_REFUSAL =
  'This organization only allows administrator sign-ins from its own networks. ' +
  'This address is not one of them.'

/** Refuses an administrator's session from an address the organization's
 *  allowlist does not cover, and writes the refusal to the audit log.
 *
 *  Called where a session is minted — `openSession` (login, second factor,
 *  passkey, SSO, registration, role switch) and `refresh` — so the list holds
 *  the front door and the way back in alike. An access token already issued
 *  outlives the move by its own fifteen minutes and no longer; that is the
 *  same bound `assertOrganizationActive` accepts for a suspended tenant, and
 *  it is accepted here for the same reason: a database read on every one of
 *  the hundred-odd tenant routes would buy a quarter of an hour.
 *
 *  **Which users.** `isAllowlistSubject` — anyone holding an administrative
 *  module in the matrix *as this tenant has customized it*, minus the platform
 *  operator. Not the shipped table: an organization may grant `admin` or
 *  `settings` to a role the published matrix calls ordinary, and reading the
 *  static table would wave exactly that customized administrator through. A
 *  technician on mobile data is never refused, and the platform operator is
 *  never refused by a tenant's list, which is the break-glass path
 *  (`routes/platform.ts` also turns a tenant's list off).
 *
 *  **Two transactions, deliberately.** The verdict is read in one and the
 *  audit row written in another, because the refusal is a thrown error: a row
 *  written in the transaction that then throws is a row that never existed,
 *  and an unaudited lock-out is the one outcome an administrator cannot
 *  diagnose. Nothing else is written on this path, so there is no half-done
 *  state for the second transaction to leave behind.
 *
 *  **It is not reached before the credential is proved.** `openSession` runs
 *  after the password (or the second factor, or the assertion) verified, so the
 *  refusal never tells an unauthenticated caller which networks an
 *  organization allows, or indeed that it allows any.
 */
async function assertAdminIpAllowed(
  db: Database,
  user: AuthenticatedUser,
  facts: RequestFacts,
): Promise<void> {
  const principal = principalOf(user)
  /* The *effective* matrix, not the shipped table: a tenant may grant `admin`
   * or `settings` to a role the published matrix calls ordinary, and that
   * account administers the organization for real. See `isAllowlistSubject`. */
  if (!(await isAllowlistSubject(db, principal))) return
  const ip = normalizeClientIp(facts.ip)
  const verdict = await withTenant(db, principal, (tx) =>
    evaluateAdminIpAllowlist(tx, user.orgId, ip),
  )
  if (!refusesSignIn(verdict)) return

  await withTenant(db, principal, async (tx) => {
    await writeAudit(tx, {
      actor: principal,
      action: 'command',
      entity: 'admin_ip_allowlist',
      entityId: user.orgId,
      after: {
        event: 'sign_in_refused',
        role: user.role,
        /* Null when the request carried no address this server could use —
         * which is a refusal, not a pass. Recorded as null rather than as a
         * guess, because "we could not tell" is the thing worth reading back. */
        ip,
      },
      ...facts,
    })
  })

  throw new AuthFailure('admin_ip_not_allowed', ADMIN_IP_REFUSAL)
}
/* ── end OC-06 ── */

/* ── OC-07: time-limited accounts ── */
/** Refuses a session for an account that has passed its expiry.
 *
 *  Called at every point a session is opened or renewed — `login`,
 *  `startVerifiedSession`, `refresh`, `switchRole` — beside the
 *  `status !== 'active'` check that has always been there, because the two
 *  answer different questions and either one alone leaves a hole: a status
 *  somebody has to change, and a date that arrives on its own.
 *
 *  It takes the row rather than the id, so it cannot be called without the
 *  read that would have told it the answer, and it is checked **after** the
 *  password verified wherever a password is involved — an unexpired-account
 *  oracle for an address whose password the caller does not know would make
 *  the timing-equal `invalid_credentials` pointless.
 *
 *  The comparison lives in `@salis/contract` (`accountExpired`), shared with
 *  the per-request hook in `app.ts` and with the app, so "expired" cannot come
 *  to mean three slightly different instants. */
function assertAccountNotExpired(row: { expiresAt: Date | null }, now = new Date()): void {
  if (!accountExpired(row.expiresAt, now)) return
  throw new AuthFailure(
    'account_expired',
    'This account has reached its end date. Ask an administrator to extend it.',
  )
}
/** How many seconds the access token just signed is actually good for.
 *
 *  `signAccessToken` caps an impersonated token's `exp` to the impersonation's
 *  deadline, so the configured TTL is an upper bound rather than the answer.
 *  Floored at one second: a caller that is handed zero has nothing to schedule
 *  against, and the token is refused on its next use anyway. */
function accessTokenLifetimeSeconds(
  impersonation: NonNullable<Principal['impersonation']> | undefined,
  configured: number,
): number {
  if (!impersonation) return configured
  const remaining = Math.floor((impersonation.endsAt.getTime() - Date.now()) / 1000)
  return Math.max(1, Math.min(configured, remaining))
}
/* ── end OC-07 ── */

/** A URL-safe, unique-in-the-database slug for a newly registered tenant.
 *
 *  Derived from the organization's name, falling back to the local part of the
 *  registrant's address when the name transliterates to nothing (an all-Arabic
 *  workshop name does exactly that). A numeric suffix resolves collisions;
 *  slugs are not secrets and a predictable one is fine. */
export async function uniqueSlug(tx: Tx, orgName: string, email: string): Promise<string> {
  const base =
    orgName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || email.split('@')[0].replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'workshop'
  for (let attempt = 0; ; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`
    const clash = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, candidate))
      .limit(1)
    if (clash.length === 0) return candidate
  }
}

export function createAuthService(deps: AuthDeps) {
  const { db, config, signer, transport, throttle, allowRoleSwitch } = deps
  const alerts = deps.alerts ?? unconfiguredAlerts

  /** Issues a token pair and the session row behind it.
   *
   *  `impersonation` is set only by `startImpersonation` (OC-07). It changes
   *  two things and nothing else: the access token carries the actor claims,
   *  and `last_login_at` is left alone — the subject did not sign in, and
   *  writing their row's login timestamp would put a platform operator's
   *  working hours into the tenant's own record of when that person was at
   *  work. */
  async function openSession(
    user: AuthenticatedUser,
    facts: RequestFacts,
    familyId = newFamilyId(),
    impersonation?: NonNullable<Principal['impersonation']>,
    /** "Remember me": issue the longer remembered-session refresh token. The
     *  intent rides the signed token and is kept on every rotation; omitted or
     *  false is the ordinary session, unchanged. */
    rememberMe = false,
  ): Promise<TokenPair> {
    const principal = principalOf(user)
    /* ── OC-06: before anything is written, and before a token is signed ── */
    await assertAdminIpAllowed(db, user, facts)
    /* ── end OC-06 ── */
    /* The session id is chosen before anything is written, so the refresh token
     * can be signed for the row that is about to exist. One insert carrying the
     * real digest, rather than an insert with a placeholder and a follow-up
     * update that could be interrupted between the two. */
    const sessionId = newSessionId()
    const refresh = await signer.signRefreshToken({
      sessionId,
      familyId,
      userId: user.id,
      orgId: user.orgId,
      branchId: user.branchId,
      rememberMe,
    })
    const refreshExpiresIn = rememberMe
      ? signer.rememberMeTokenTtlSeconds
      : signer.refreshTokenTtlSeconds
    return withTenant(db, principal, async (tx) => {
      /* ── BLK-013 pack Q ── */
      await assertOrganizationActive(tx, user.orgId)
      /* ── end pack Q ── */
      await createSession(tx, principal, {
        id: sessionId,
        familyId,
        secretHash: refresh.secretHash,
        expiresAt: refresh.expiresAt,
        userAgent: facts.userAgent ?? null,
        ip: facts.ip ?? null,
      })
      if (!impersonation) {
        await tx.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id))
      }
      const accessToken = await signer.signAccessToken({
        userId: user.id,
        role: user.role,
        orgId: user.orgId,
        branchId: user.branchId,
        customerId: user.customerId,
        name: user.name,
        ...(impersonation ? { impersonation } : {}),
        mustChangePassword: user.mustChangePassword,
      })
      return {
        accessToken,
        refreshToken: refresh.token,
        /* The *signed* lifetime, not the configured one (reviewer finding on
         * #154). `signAccessToken` caps `exp` to the impersonation deadline,
         * so on a short window — or a rotation near the end of one — the
         * configured TTL overstates it, and a client that schedules its
         * renewal from this number stays locally "signed in" after the token
         * is already dead, discovering it on its next request instead. */
        expiresIn: accessTokenLifetimeSeconds(impersonation, signer.accessTokenTtlSeconds),
        tokenType: 'Bearer' as const,
        sessionId,
        refreshExpiresIn,
      }
    })
  }

  /** Records which device a sign-in came from and alerts the account holder
   *  when it is one they have not used before (OC-05/T22).
   *
   *  **It never fails a sign-in.** Every step is inside the try: a database
   *  error recording the device, an SMTP relay that is down, a deployment with
   *  no email provider at all — none of them is a reason to refuse someone who
   *  proved their password. A failure is logged as an audit row and the
   *  sign-in proceeds, which is the whole trade this feature makes: it is a
   *  notification, not a second factor.
   *
   *  **The audit row is written whether or not the email went out, and says
   *  which.** `emailed: false` with a reason is the honest record of an
   *  unconfigured deployment; a row claiming an alert nobody sent would be
   *  worse than no row.
   *
   *  A caller with no device correlator — no cookies, a server-to-server
   *  client — is not recorded and not alerted. Fingerprinting a sign-in on the
   *  user agent alone would put every such caller on one "device" and silence
   *  the alert for all of them.
   *
   *  Runs under the signing-in user's own principal: `r_user`
   *  (`drizzle/0103`) admits no other. */
  async function noteSignInDevice(
    user: AuthenticatedUser,
    facts: RequestFacts,
    method: SignInMethod,
  ): Promise<void> {
    if (!facts.deviceId) return
    const principal = principalOf(user)
    try {
      const identity = deviceIdentity(facts.deviceId, facts.userAgent)
      const device = await withTenant(db, principal, (tx) =>
        recordLoginDevice(tx, principal, { identity, ip: facts.ip ?? null }),
      )
      if (!device.isNew) return

      const at = new Date()
      let emailed = false
      let reason: string | null = null
      try {
        await alerts.newDevice({
          email: user.email,
          name: user.name,
          deviceLabel: device.label,
          ip: facts.ip ?? null,
          at,
        })
        emailed = true
      } catch (error) {
        reason =
          error instanceof AlertUndeliverable
            ? `${error.message} ${error.detail}`
            : error instanceof Error
              ? error.message
              : String(error)
      }

      await withTenant(db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'create',
          /* `session`, like the login row beside it, so the audit-log screen's
           * `auth` category picks it up without a fourth notion of what counts
           * as an authentication event (`routes/audit-log.ts`). */
          entity: 'session',
          entityId: device.id,
          after: {
            event: 'new_device',
            method,
            device: device.label,
            transport: alerts.name,
            emailed,
            ...(reason ? { reason } : {}),
          },
          ...facts,
        }),
      )
    } catch (error) {
      /* Nothing here may cost a sign-in, so the last resort is a log line
       * rather than a throw. Logging it (instead of swallowing it) is what
       * keeps a persistently broken alert path discoverable. */
      process.stderr.write(
        `[new-device alert] sign-in recorded without an alert for user ${user.id}: ` +
          `${error instanceof Error ? error.message : String(error)}\n`,
      )
    }
  }

  async function startSession(
    user: AuthenticatedUser,
    facts: RequestFacts,
    method: SignInMethod,
    rememberMe = false,
  ): Promise<{ tokens: TokenPair; user: AuthenticatedUser }> {
    const tokens = await openSession(user, facts, newFamilyId(), undefined, rememberMe)
    await withTenant(db, principalOf(user), async (tx) => {
      await writeAudit(tx, {
        actor: principalOf(user),
        action: 'create',
        entity: 'session',
        entityId: tokens.sessionId,
        after: { event: 'login', method },
        ...facts,
      })
    })
    /* After the session exists and its audit row is committed: the alert is
     * about a sign-in that happened, and awaiting it here (rather than leaving
     * it to float) is what makes the audit row a reliable record of whether
     * anybody was told. */
    await noteSignInDevice(user, facts, method)
    return { tokens, user }
  }

  /** Where every one-factor sign-in ends, a password or a texted code alike. A
   *  confirmed TOTP enrolment makes that factor one of two: no session is
   *  opened, only a short ticket naming the user, which `redeemSecondFactor`
   *  turns into one after the code checks out. Kept in one place so that
   *  turning on an authenticator cannot be sidestepped by choosing a
   *  different first factor. */
  async function finishFirstFactor(
    user: AuthenticatedUser,
    facts: RequestFacts,
    method: Extract<SignInMethod, 'password' | 'otp'>,
    rememberMe = false,
  ): Promise<{ tokens: TokenPair; user: AuthenticatedUser } | MfaChallenge> {
    const [enrolled] = await withAuthPlane(db, (tx) =>
      tx
        .select({ id: userMfa.id })
        .from(userMfa)
        .where(
          and(
            eq(userMfa.userId, user.id),
            eq(userMfa.orgId, user.orgId),
            isNotNull(userMfa.totpConfirmedAt),
            isNull(userMfa.deletedAt),
          ),
        )
        .limit(1),
    )
    if (enrolled) {
      return {
        mfaRequired: true,
        mfaToken: await signer.signMfaTicket({ userId: user.id, orgId: user.orgId, rememberMe }),
        methods: ['totp', 'recovery_code'],
      }
    }
    return startSession(user, facts, method, rememberMe)
  }

  return {
    /** `POST /auth/login`. */
    async login(
      input: { email: string; password: string; orgSlug?: string; rememberMe?: boolean },
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser } | MfaChallenge> {
      const email = input.email.trim().toLowerCase()
      const rememberMe = input.rememberMe === true
      /* Reserved before the user lookup and identically for every address, so
       * the lockout adds no signal about which addresses exist. Reserving (not
       * merely checking) is what bounds a parallel burst: see
       * `LoginThrottle.reserve`. From here on this attempt is already counted
       * as a failure; only `throttle.succeed` below settles it otherwise. */
      const throttleKeys: ThrottleKeys = { account: email, ip: facts.ip }
      await throttle.reserve(throttleKeys)

      /* The one query that genuinely spans tenants: an email address does not
       * say which organization it belongs to. Everything after this runs under
       * the user's own tenant context. */
      const matched = await withAuthPlane(db, async (tx) => {
        const rows = await tx
          .select()
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
        if (!input.orgSlug) return rows
        /* The hint is the organization's public slug (`organizations.slug`),
         * never its id. It was
         * once compared against `org_id`, so it could never match and a user
         * whose address exists in two tenants could never sign in at all.
         * Slugs are stored lower-case (`uniqueSlug`), so the hint is too. A
         * slug that names nothing leaves no candidate, which falls through to
         * the same timing-equal `invalid_credentials` as an unknown address. */
        const slug = input.orgSlug.trim().toLowerCase()
        const orgs = await tx
          .select({ id: organizations.id })
          .from(organizations)
          .where(and(eq(organizations.slug, slug), isNull(organizations.deletedAt)))
        const ids = new Set(orgs.map((org) => org.id))
        return rows.filter((row) => ids.has(row.orgId))
      })

      if (matched.length > 1) {
        /* The unique index is (org_id, email), so one address can legitimately
         * exist in two tenants. Guessing which one is meant would sign the user
         * into the wrong organization, which is a tenancy breach dressed as a
         * convenience. */
        throw new AuthFailure(
          'invalid_credentials',
          'That email address exists in more than one organization. Sign in from your organization’s address.',
        )
      }

      const row = matched[0]
      const ok = await verifyPassword(input.password, row?.passwordHash ?? null, config)
      if (!row || !ok) {
        throw new AuthFailure('invalid_credentials', 'That email or password is not correct.')
      }
      if (row.status !== 'active') {
        throw new AuthFailure('account_disabled', 'This account is not active.')
      }
      /* OC-07, and after the password for the reason the guard's own docstring
       * gives: the account's end date is disclosed only to somebody who proved
       * the credential. Before `throttle.succeed`, so an expired account's
       * attempts are not also counted as settled sign-ins. */
      assertAccountNotExpired(row)

      const user = toUser(row)
      await throttle.succeed(throttleKeys)

      /* Cost parameters can be raised without a migration: a hash made under
       * weaker settings is upgraded the moment its owner proves they know the
       * password. */
      if (row.passwordHash && needsRehash(row.passwordHash, config)) {
        const upgraded = await hashPassword(input.password, config)
        await withTenant(db, principalOf(user), async (tx) => {
          await tx.update(users).set({ passwordHash: upgraded }).where(eq(users.id, user.id))
        })
      }

      return finishFirstFactor(user, facts, 'password', rememberMe)
    },

    /** Opens a session for a user whose identity another factor has already
     *  proved — a TOTP code on an MFA ticket, a passkey assertion, an SSO
     *  callback. Re-reads the row so a disabled account or a changed role is
     *  honoured, exactly as a password sign-in would. */
    async startVerifiedSession(
      target: { userId: string; orgId: string; rememberMe?: boolean },
      facts: RequestFacts,
      method: SignInMethod,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser }> {
      const [row] = await withAuthPlane(db, (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, target.userId), eq(users.orgId, target.orgId), isNull(users.deletedAt)))
          .limit(1),
      )
      if (!row) throw new AuthFailure('invalid_credentials', 'That account no longer exists.')
      if (row.status !== 'active') throw new AuthFailure('account_disabled', 'This account is not active.')
      /* OC-07. A second factor, a passkey or an SSO callback proves identity;
       * it does not extend an account past its end date. */
      assertAccountNotExpired(row)
      return startSession(toUser(row), facts, method, target.rememberMe === true)
    },

    /** `POST /auth/register` — a brand-new organization and its first user.
     *
     *  Sign-up is the one flow with no tenant to run in: the caller is asking
     *  for the organization to exist. So it runs on the authentication plane,
     *  like `login`, and it is deliberately the smallest thing that can be
     *  called sign-up — one organization, its main branch, and one `owner` who
     *  is the owner of *that* organization and of nothing else.
     *
     *  The role is not an input. A public endpoint that took one would be a
     *  self-service grant of any role in the matrix; what a registrant gets is
     *  ownership of the tenant they just created, which is the only authority
     *  that can be handed out without anybody deciding to hand it out.
     *
     *  A taken address is answered as a conflict rather than silently, because
     *  registration cannot be made non-enumerable in any case — an address that
     *  is free can be registered, and that is observable whatever the response
     *  says. Login and password recovery, where the leak is avoidable, still
     *  answer identically for known and unknown addresses.
     */
    async register(
      input: {
        name: string
        email: string
        password: string
        phone?: string
        organizationName?: string
        organizationKind?: OrganizationKind
        crNumber?: string
      },
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser; organizationKind: OrganizationKind }> {
      const email = input.email.trim().toLowerCase()
      const name = input.name.trim()
      const phone = input.phone?.trim() ? normalizeLoginPhone(input.phone) : null
      if (input.phone?.trim() && !phone) {
        throw new RegistrationRefused(
          'invalid_phone',
          'Enter a valid mobile number, including the country code.',
          'phone',
        )
      }
      const policy = checkPasswordPolicy(input.password)
      if (policy) throw new RegistrationRefused('weak_password', policy.message, policy.field)

      const taken = await withAuthPlane(db, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1),
      )
      if (taken.length > 0) {
        throw new RegistrationRefused(
          'email_taken',
          'That email address already has an account. Sign in instead, or use password recovery.',
          'email',
        )
      }

      /* The commercial registration number is checked here and not stored: a
       * claim is made when the registration is submitted, and only a verified
       * number is exclusive. Refusing a number another registration already
       * holds tells the business now, instead of after it has filled in the
       * whole registration form. The answer names no one, like the form's. */
      if (input.crNumber) {
        const held = await withAuthPlane(db, async (tx) =>
          tx
            .select({ id: garageApplications.id })
            .from(garageApplications)
            .where(
              and(
                eq(garageApplications.crNumber, input.crNumber as string),
                eq(garageApplications.crNumberHold, true),
                isNull(garageApplications.deletedAt),
              ),
            )
            .limit(1),
        )
        if (held.length > 0) {
          throw new RegistrationRefused('cr_number_taken', CR_NUMBER_TAKEN_MESSAGE.en, 'crNumber')
        }
      }

      /* The kind is presentation, not authority (see `ORGANIZATION_KINDS`):
       * it names the business in the default name and is stored on the row,
       * and the registrant is the `owner` of that row whatever it is. */
      const kind: OrganizationKind = input.organizationKind ?? 'garage'
      const orgName = input.organizationName?.trim() || `${name}’s ${ORGANIZATION_KIND_META[kind].noun}`
      const passwordHash = await hashPassword(input.password, config)
      const orgId = ulid()
      const branchId = ulid()
      const userId = ulid()
      const defaultServices = defaultServicesFor(kind)

      const created = await withAuthPlane(db, async (tx) => {
        await tx.insert(organizations).values({
          id: orgId,
          name: orgName,
          slug: await uniqueSlug(tx, orgName, email),
          kind,
          plan: 'starter',
          status: 'active',
        })
        await tx.insert(branches).values({
          id: branchId,
          orgId,
          branchId,
          name: 'Main Branch',
          isMain: true,
          createdBy: userId,
          updatedBy: userId,
        })
        const [row] = await tx
          .insert(users)
          .values({
            id: userId,
            orgId,
            branchId,
            email,
            phone,
            name,
            role: 'owner',
            passwordHash,
            status: 'active',
            createdBy: userId,
            updatedBy: userId,
          })
          .returning()
        /* A garage opens with the design's eight services, so its first
         * booking has a list to pick from; see `DEFAULT_GARAGE_SERVICES`.
         * Org-wide (no branch), so every branch's picker reads them. In the
         * same transaction as the organization: a workshop with no services
         * is a half-registered one. */
        if (defaultServices.length > 0) {
          await tx.insert(services).values(
            defaultServices.map((service) => ({
              id: ulid(),
              orgId,
              branchId: null,
              icon: service.icon,
              label: service.label,
              createdBy: userId,
              updatedBy: userId,
            })),
          )
        }
        /* The books open with the organization: the Saudi garage chart and its
         * groups, in this same transaction, so the first invoice or payment
         * finds its accounts. Idempotent, and RLS (platform scope here) is
         * what keeps the rows inside `orgId`. */
        const finance = await seedFinanceSetup(tx, { orgId, userId })
        await seedOrganizationDefaults(tx, { orgId, branchId, actorId: userId })
        return { user: toUser(row as UserRow), financeAccounts: finance.accountsCreated }
      })

      const tokens = await openSession(created.user, facts)
      const principal = principalOf(created.user)
      await withTenant(db, principal, async (tx) => {
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'organization',
          entityId: orgId,
          after: {
            event: 'registered',
            name: orgName,
            kind,
            branchId,
            defaultServices: defaultServices.length,
            financeAccounts: created.financeAccounts,
          },
          ...facts,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'user',
          entityId: created.user.id,
          /* `phone` is recorded as *given*, not stored on the user row: there
           * is no column for it, and an audit entry claiming a field the row
           * does not carry would be a fiction the log is meant to be free of. */
          after: { event: 'registered', email, role: created.user.role, phoneProvided: !!input.phone?.trim() },
          ...facts,
        })
      })
      return { tokens, user: created.user, organizationKind: kind }
    },

    /** A customer signing themselves up at a named garage.
     *
     *  Distinct from `register` above in every way that matters. That one
     *  creates an organization and signs the owner straight in; this one joins
     *  an organization that already exists, creates no session at all, and
     *  leaves the account unusable until a code sent to the customer's phone
     *  comes back.
     *
     *  **The `customers` row and the link are the point.** An account with a
     *  `customer` role and no `users.customer_id` is not refused anywhere — it
     *  signs in and reads an empty portal, because `drizzle/0014`'s `r_self`
     *  policies compare `customer_id` against `app_customer()` and NULL matches
     *  no row. So the user, the customer and the link between them are one
     *  transaction: either the customer exists and is reachable, or nothing was
     *  written.
     *
     *  The account is `pending` until the code is verified. Nothing new
     *  enforces that — `login` already refuses any status but `active`. */
    async registerCustomer(
      input: { garageId: string; name: string; phone: string; email: string; password: string },
      facts: RequestFacts,
    ): Promise<{ status: 'pending'; expiresAt: Date }> {
      const email = input.email.trim().toLowerCase()
      const name = input.name.trim()
      const phone = normalizeLoginPhone(input.phone)
      if (!phone) {
        throw new RegistrationRefused(
          'invalid_phone',
          'Enter a valid mobile number, including the country code.',
          'phone',
        )
      }

      const policy = checkPasswordPolicy(input.password)
      if (policy) throw new RegistrationRefused('weak_password', policy.message, policy.field)

      /* Before anything is written: with no provider for phone codes, the
       * pending account and its challenge would be kept for a code that can
       * never be sent, and the challenge would start the resend cooldown
       * against the visitor's retry. */
      assertCanDeliver(transport, 'sms', phone)

      /* One message and one code for "no such garage", "suspended garage" and
       * "deleted garage" alike: an unauthenticated caller must not be able to
       * tell a real organization id from an invented one by the answer it
       * gets. */
      const refuseGarage = () =>
        new RegistrationRefused(
          'unknown_garage',
          'That workshop is not accepting registrations. Check the link you followed.',
          'garageId',
        )

      const [garage] = await withAuthPlane(db, async (tx) =>
        tx
          .select({ id: organizations.id, branchId: branches.id })
          .from(organizations)
          .leftJoin(
            branches,
            and(eq(branches.orgId, organizations.id), eq(branches.isMain, true)),
          )
          .where(
            and(
              eq(organizations.id, input.garageId),
              eq(organizations.status, 'active'),
              isNull(organizations.deletedAt),
            ),
          )
          .limit(1),
      )
      if (!garage) throw refuseGarage()

      const [taken] = await withAuthPlane(db, async (tx) =>
        tx
          .select({
            id: users.id,
            role: users.role,
            status: users.status,
            orgId: users.orgId,
            customerId: users.customerId,
          })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1),
      )
      /* A registration that never finished is restarted, not refused. The
       * person mistyped their number, closed the tab before the code came, or
       * went back to pick another garage; "that address already has an
       * account" would strand them, since the pending account can neither
       * sign in nor be recovered. Nothing about a pending account is proven —
       * the code never came back — so nothing of the old attempt is kept:
       * the name, phone, password and garage are the ones sent now, and a
       * fresh code goes to the number sent now. The address stays the same
       * person's by the same measure it ever was (nobody has proven it), the
       * per-destination cooldown still bounds how often a code goes out, and
       * an `active` account is refused exactly as before. */
      const pendingAgain = taken && taken.role === 'customer' && taken.status === 'pending' ? taken : null
      if (taken && !pendingAgain) {
        throw new RegistrationRefused(
          'email_taken',
          'That email address already has an account. Sign in instead, or use password recovery.',
          'email',
        )
      }

      const passwordHash = await hashPassword(input.password, config)
      const userId = pendingAgain?.id ?? ulid()
      /* The customer row stays when the garage does; a different garage gets
       * its own row, since a customer belongs to one organization. */
      const keepCustomer = Boolean(pendingAgain && pendingAgain.orgId === garage.id && pendingAgain.customerId)
      const customerId = keepCustomer ? (pendingAgain?.customerId as string) : ulid()
      const now = new Date()

      const issued = await withAuthPlane(db, async (tx) => {
        if (pendingAgain?.customerId && !keepCustomer) {
          await tx
            .update(customers)
            .set({ deletedAt: now, updatedAt: now, updatedBy: userId })
            .where(eq(customers.id, pendingAgain.customerId))
        }
        if (keepCustomer) {
          await tx
            .update(customers)
            .set({ name, phone, branchId: garage.branchId, updatedAt: now, updatedBy: userId })
            .where(eq(customers.id, customerId))
        } else {
          await tx.insert(customers).values({
            id: customerId,
            orgId: garage.id,
            branchId: garage.branchId,
            name,
            phone,
            type: 'individual',
            createdBy: userId,
            updatedBy: userId,
          })
        }
        if (pendingAgain) {
          await tx
            .update(users)
            .set({
              orgId: garage.id,
              branchId: garage.branchId,
              name,
              phone,
              customerId,
              passwordHash,
              status: 'pending',
              updatedAt: now,
              updatedBy: userId,
            })
            .where(eq(users.id, userId))
        } else {
          await tx.insert(users).values({
            id: userId,
            orgId: garage.id,
            branchId: garage.branchId,
            email,
            phone,
            name,
            role: 'customer',
            customerId,
            passwordHash,
            /* Not `active`. `login` refuses anything else, so the account cannot
             * be used before the code below is verified. */
            status: 'pending',
            createdBy: userId,
            updatedBy: userId,
          })
        }
        /* Inside the same transaction: a challenge issued against a
         * registration that then failed to write would leave a code in the
         * table for an account that does not exist — and a restart refused
         * by the cooldown changes nothing. */
        return issueChallenge(tx, { channel: 'sms', destination: phone }, config)
      })

      /* After the commit, never inside it: a live send reserves its row in the
       * message ledger in a transaction of its own on the same pool, so sending
       * while this one held its connection could deadlock the pool (at once
       * with DATABASE_POOL_MAX=1). A deployment with no provider was refused
       * above; a provider failing here leaves the pending account, and the
       * retry waits out the cooldown. */
      await transport.send({ channel: 'sms', destination: phone, code: issued.code, purpose: 'registration' })

      const principal: Principal = {
        userId,
        orgId: garage.id,
        branchId: garage.branchId,
        role: 'customer',
        scope: 'self',
        customerId,
        name,
      }
      await withTenant(db, principal, async (tx) => {
        await writeAudit(tx, {
          actor: principal,
          action: pendingAgain ? 'update' : 'create',
          entity: 'customer',
          entityId: customerId,
          /* The phone number is the OTP destination and is on the row already;
           * it is not repeated into the log. */
          after: { event: pendingAgain ? 'self_registration_restarted' : 'self_registered', name, email, userId },
          ...facts,
        })
      })

      return { status: 'pending', expiresAt: issued.expiresAt }
    },

    /** The code, against the number it was sent to. Activates the account.
     *
     *  Answers the same way whether the number has no pending account or the
     *  code is simply wrong: a caller must not learn which phone numbers have
     *  registered here by watching the error change. */
    async verifyCustomer(
      phone: string,
      code: string,
      facts: RequestFacts,
    ): Promise<{ userId: string; orgId: string; branchId: string | null; customerId: string }> {
      const destination = normalizeLoginPhone(phone)
      if (!destination) {
        throw new AuthFailure('invalid_credentials', 'That code is not valid. Request a new one.')
      }
      const verdict = await withAuthPlane(db, (tx) =>
        verifyChallenge(tx, { destination, code: code.trim(), channel: 'sms' }, config),
      )
      reportCodeUsed(transport, verdict)
      if (verdict.kind !== 'verified') {
        throw new AuthFailure('invalid_credentials', 'That code is not valid. Request a new one.')
      }

      const activated = await withAuthPlane(db, async (tx) => {
        const [row] = await tx
          .update(users)
          .set({ status: 'active', updatedAt: new Date() })
          .where(
            and(
              eq(users.role, 'customer'),
              eq(users.status, 'pending'),
              isNull(users.deletedAt),
              /* The account's own sign-in phone — the number `registerCustomer`
               * wrote and texted — ties the code to the account. Never the
               * `customers.phone` contact field: staff with `customers:e`
               * can edit that, and since this answer can now open the
               * customer's session, matching on it would let them point a
               * pending account at their own phone and sign in as the
               * customer. A staff-created pending account with no login phone
               * of its own simply never matches here. */
              eq(users.phone, destination),
              /* 0185: a record flagged as another's duplicate, or deleted, is
               * never the one a code is for — the record of reference is. */
              inArray(
                users.customerId,
                tx
                  .select({ id: customers.id })
                  .from(customers)
                  .where(and(isNull(customers.deletedAt), isNull(customers.duplicateOfId))),
              ),
            ),
          )
          .returning({ id: users.id, orgId: users.orgId, branchId: users.branchId, customerId: users.customerId })
        return row
      })
      if (!activated) {
        throw new AuthFailure('invalid_credentials', 'That code is not valid. Request a new one.')
      }

      const principal: Principal = {
        userId: activated.id,
        orgId: activated.orgId,
        branchId: activated.branchId,
        role: 'customer',
        scope: 'self',
        customerId: activated.customerId,
      }
      await withTenant(db, principal, async (tx) => {
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: activated.id,
          before: { status: 'pending' },
          after: { event: 'phone_verified', status: 'active' },
          ...facts,
        })
      })
      /* The activated identity, for a caller that opens the session in the
       * same answer (`signIn` / `pin` on `/public/customers/verify-otp`). The
       * link is never null here: the update above matched on it. */
      return {
        userId: activated.id,
        orgId: activated.orgId,
        branchId: activated.branchId,
        customerId: activated.customerId as string,
      }
    },

    /** Another code to the same number. `issueChallenge` enforces the cooldown,
     *  and the caller is told nothing about whether the number is registered. */
    async resendCustomerCode(phone: string): Promise<void> {
      const destination = normalizeLoginPhone(phone)
      /* Before the lookup, so a deployment with no provider answers every
       * number alike instead of refusing only those awaiting a code. */
      assertCanDeliver(transport, 'sms', destination)
      if (!destination) return
      const pending = await withAuthPlane(db, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              /* The account's sign-in phone, as `verifyCustomer` matches it —
               * never the staff-editable `customers.phone`. */
              eq(users.phone, destination),
              eq(users.role, 'customer'),
              /* 0185: a record flagged as another's duplicate, or deleted, is
               * never the one a code is for — the record of reference is. */
              inArray(
                users.customerId,
                tx
                  .select({ id: customers.id })
                  .from(customers)
                  .where(and(isNull(customers.deletedAt), isNull(customers.duplicateOfId))),
              ),
              eq(users.status, 'pending'),
              isNull(users.deletedAt),
            ),
          )
          .limit(1),
      )
      /* No pending account is not an error the caller sees — that would make
       * this endpoint a phone-number oracle. The cooldown still applies to the
       * request, so it is not a free probe either. */
      if (pending.length === 0) return

      const issued = await withAuthPlane(db, (tx) =>
        issueChallenge(tx, { channel: 'sms', destination }, config),
      )
      /* After the commit, as in `registerCustomer`. */
      await transport.send({ channel: 'sms', destination, code: issued.code, purpose: 'registration' })
    },

    /** `GET /admin/staff` — the organization's own accounts, for the Users &
     *  Teams screen. Customers are excluded: they have their own list
     *  (`customers`), and a portal login is not "staff". */
    async listStaffUsers(principal: Principal): Promise<AuthenticatedUser[]> {
      const rows = await withTenant(db, principal, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(isNull(users.deletedAt), ne(users.role, 'customer')))
          .orderBy(asc(users.name)),
      )
      return rows.map((row) => toUser(row as UserRow))
    },

    /* ── OC-07: time-limited accounts ── */

    /** `PATCH /admin/staff/:id/expiry` — set, move or clear an account's end
     *  date.
     *
     *  **A past date is accepted here**, unlike on the create path. Cutting an
     *  account off *now* is what an administrator reaches for when somebody
     *  leaves mid-shift, and refusing it would send them to the status field
     *  instead — which revokes nothing and leaves every live session running.
     *  So when the expiry it sets has already passed, this revokes that
     *  account's sessions, which is the difference between recording a
     *  decision and enforcing one.
     *
     *  It does not revoke anything for a future date, on purpose: the
     *  per-request check in `app.ts` and the re-read on every refresh are what
     *  enforce that one, and signing somebody out now because their account
     *  ends on Friday would be a bug with a plausible-looking cause.
     *
     *  Runs under the caller's own tenant context, so `p_tenant` is the floor:
     *  an id in another organization reads back as nothing and gets the same
     *  "no such account" as one that does not exist. */
    async setUserExpiry(
      principal: Principal,
      userId: string,
      input: { expiresAt: string | null; reason?: string },
      facts: RequestFacts,
    ): Promise<AuthenticatedUser | null> {
      let expiresAt: Date | null = null
      if (input.expiresAt) {
        expiresAt = new Date(input.expiresAt)
        if (Number.isNaN(expiresAt.getTime())) {
          throw new StaffCreationRefused('invalid_expiry', 'That end date is not a date.', 'expiresAt')
        }
      }

      return withTenant(db, principal, async (tx) => {
        /* Three predicates, and the last two were missing (reviewer finding on
         * #154).
         *
         * `org_id = principal.orgId` is the one that matters most. RLS is the
         * floor for a *tenant* principal, but a platform-scoped `superadmin`
         * holds `admin:e` and `p_tenant` admits every organization to it — so
         * without this, a tenant-administration endpoint re-dated any user in
         * any tenant and could revoke all of their sessions. The same
         * reasoning `createStaffUser` already applies to the branch it is
         * handed (DEF-010): RLS does not say "this tenant" to a platform
         * caller, so the query has to.
         *
         * `role <> 'customer'` keeps the route to the staff it is named for.
         * A customer's portal account is granted and revoked through
         * `/customers/:id/portal-access`, which has its own audience. */
        const [before] = await tx
          .select()
          .from(users)
          .where(
            and(
              eq(users.id, userId),
              eq(users.orgId, principal.orgId),
              ne(users.role, 'customer'),
              isNull(users.deletedAt),
            ),
          )
          .limit(1)
        if (!before) return null
        /* An account may not re-date itself. Not a permission question — the
         * caller holds `admin:e` or it would not be here — but a control one:
         * an expiry the holder can move is not a limit on the holder. */
        if (before.id === principal.userId) {
          throw new StaffCreationRefused(
            'invalid_expiry',
            'You cannot change your own account’s end date.',
            'expiresAt',
          )
        }

        const [row] = await tx
          .update(users)
          .set({ expiresAt, updatedBy: principal.userId })
          .where(and(eq(users.id, userId), eq(users.orgId, principal.orgId)))
          .returning()
        const already = accountExpired(expiresAt)
        const revoked = already ? await revokeUserSessions(tx, principal, userId) : 0
        /* The impersonation record is deliberately *not* closed here, though
         * the reviewer's finding about it is real (#154). A tenant
         * administrator has no read on `impersonation_sessions` — by design —
         * and an UPDATE that reports what it changed needs one, so this
         * context cannot do it. It is done by the operator's feed instead
         * (`listImpersonations` sweeps a subject that has been cut off and
         * records `revoked`), and the access is stopped on the very next
         * request by the per-request checks in `app.ts`. */
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: userId,
          reason: input.reason ?? null,
          before: { expiresAt: before.expiresAt?.toISOString() ?? null },
          after: {
            event: 'account_expiry_set',
            expiresAt: expiresAt?.toISOString() ?? null,
            /* Recorded even when zero: "nobody was signed out" is a fact a
             * reviewer asking what this change did needs, and its absence
             * would read as the question not having been asked. */
            sessionsRevoked: revoked,
          },
          ...facts,
        })
        return toUser(row as UserRow)
      })
    },

    /* ── end OC-07 ── */

    /** `POST /admin/staff` — a garage's own employee account, made by its
     *  owner or manager rather than by the person themselves.
     *
     *  Two modes, chosen by the caller per person:
     *  - `direct`: active immediately, with a generated password returned
     *    **once** in this response for the admin to relay in person. Never
     *    logged, never stored in plaintext.
     *  - `invite`: created `pending`, with a `channel: 'invite'` recovery
     *    token emailed to the new hire — the same mechanism `forgotPassword`
     *    uses for `reset`, so accepting it is `acceptInvite` below rather
     *    than a second credential system.
     *
     *  Runs under the caller's own tenant context (`withTenant`), unlike
     *  `register`/`registerCustomer`: there is already an organization and an
     *  authenticated principal here, so this is an ordinary tenant write, not
     *  the auth plane. Only the `otp_challenges` step — a table with no
     *  tenant column — reaches for `withAuthPlane`, exactly as
     *  `forgotPassword` does. */
    async createStaffUser(
      principal: Principal,
      input: {
        name: string
        email: string
        role: string
        branchId?: string | null
        mode: 'direct' | 'invite'
        /** OC-07. The day this account stops working, or absent for one that
         *  does not. A contractor, an auditor or a locum advisor gets a date
         *  decided here instead of one somebody has to remember to act on.
         *
         *  A past date is refused on this path, unlike `setUserExpiry`:
         *  cutting an existing account off *now* is a thing an administrator
         *  genuinely reaches for, but creating an account that is already
         *  expired is a typo every time. */
        expiresAt?: string | null
      },
      facts: RequestFacts,
    ): Promise<
      | { mode: 'direct'; user: AuthenticatedUser; temporaryPassword: string; employeeRecord: EmployeeRecordOutcome; warnings: StaffCreationWarning[] }
      | { mode: 'invite'; user: AuthenticatedUser; expiresAt: Date; employeeRecord: EmployeeRecordOutcome; warnings: StaffCreationWarning[] }
    > {
      const email = input.email.trim().toLowerCase()
      const name = input.name.trim()

      const parsedRole = roleId.safeParse(input.role)
      if (!parsedRole.success || !STAFF_ROLES.includes(parsedRole.data)) {
        throw new StaffCreationRefused(
          'invalid_role',
          `"${input.role}" is not a role this endpoint may create.`,
          'role',
        )
      }
      const role = parsedRole.data

      const taken = await withTenant(db, principal, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1),
      )
      if (taken.length > 0) {
        throw new StaffCreationRefused(
          'email_taken',
          'That email address already has an account in this organization.',
          'email',
        )
      }
      /* A name the organization already uses is a warning, never a refusal.
       *
       *  Two members of staff may be called the same thing, and the account
       *  the administrator asked for is still the account they asked for: a
       *  duplicate is worth saying out loud, not worth refusing. So the
       *  answer carries a warning and the account is created - the warning
       *  never becomes a rollback.
       *
       *  The comparison is against this organization's *staff accounts* only
       *  (`STAFF_ACCOUNT_ROLES`). The `users` table also holds the customer
       *  and supplier portal logins, and a garage with a thousand customer
       *  accounts must not be told that every new employee collides with
       *  somebody who once booked a repair.
       *
       *  The comparison is case-insensitive, because "Omar" and "omar" are
       *  the same name on a board, and it is scoped to this organization:
       *  another tenant's staff are none of this caller's business. The
       *  organization predicate is explicit for the same reason the branch
       *  check below is: a platform principal sees every tenant's users. */
      const warnings: StaffCreationWarning[] = []
      const sameName = await withTenant(db, principal, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.orgId, principal.orgId),
              inArray(users.role, [...STAFF_ACCOUNT_ROLES]),
              sql`lower(${users.name}) = lower(${name})`,
              isNull(users.deletedAt),
            ),
          )
          .limit(1),
      )
      if (sameName.length > 0) {
        warnings.push({
          code: 'duplicate_name',
          name,
          message: 'Another staff account in this organization already uses this name.',
        })
      }

      /* OC-07. When an end date is given it is checked here — before the
       * branch read below and before anything is written — so a refused date
       * never reaches the insert. An absent date means no expiry.
       *
       * The check is not query-free: the email and the duplicate-name reads
       * above have already run by this point. What it buys is that no
       * account row is written for a date the account could never use. */
      let expiresAt: Date | null = null
      if (input.expiresAt) {
        const parsed = new Date(input.expiresAt)
        if (Number.isNaN(parsed.getTime())) {
          throw new StaffCreationRefused('invalid_expiry', 'That end date is not a date.', 'expiresAt')
        }
        if (parsed.getTime() <= Date.now()) {
          throw new StaffCreationRefused(
            'invalid_expiry',
            'That end date has already passed, so the account could never be used.',
            'expiresAt',
          )
        }
        expiresAt = parsed
      }

      const requestedBranchId = input.branchId?.trim() || principal.branchId || null
      if (requestedBranchId) {
        /* The branch must be one of *this* org's (DEF-010). RLS alone does not
         * say so for a platform principal — a superadmin sees every tenant's
         * branches — and the user row below is always stamped with
         * `principal.orgId`, so without the org predicate another tenant's
         * branch id would pass and pair a foreign branch with this org. */
        const [branch] = await withTenant(db, principal, async (tx) =>
          tx
            .select({ id: branches.id })
            .from(branches)
            .where(
              and(
                eq(branches.id, requestedBranchId),
                eq(branches.orgId, principal.orgId),
                isNull(branches.deletedAt),
              ),
            )
            .limit(1),
        )
        if (!branch) {
          throw new StaffCreationRefused('invalid_branch', 'That branch does not exist.', 'branchId')
        }
      }

      const userId = ulid()
      const insertTechnician = async (tx: Tx) => {
        if (role !== 'technician') return
        if (await linkTechnicianAccount(tx, principal, { userId, name, branchId: requestedBranchId })) return
        await tx.insert(technicians).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: requestedBranchId,
          name,
          userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }

      if (input.mode === 'direct') {
        const temporaryPassword = generateTemporaryPassword()
        const passwordHash = await hashPassword(temporaryPassword, config)
        const created = await withTenant(db, principal, async (tx) => {
          const [row] = await tx
            .insert(users)
            .values({
              id: userId,
              orgId: principal.orgId,
              branchId: requestedBranchId,
              email,
              name,
              role,
              passwordHash,
              /* The temporary password below is shown to the administrator
               * who created the account, so they know it too. The new
               * employee signs in with it and gets exactly one thing: the
               * change-password screen (OC-05/T13). Without this, a
               * credential two people hold would stay a working login for as
               * long as nobody got round to changing it. */
              mustChangePassword: true,
              status: 'active',
              expiresAt,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          await insertTechnician(tx)
          const employeeRecord = await ensureEmployeeRecordForStaff(tx, {
            orgId: principal.orgId,
            userId,
            name,
            branchId: requestedBranchId,
            accountStatus: row.status,
            actor: principal,
          })
          await writeAudit(tx, {
            actor: principal,
            action: 'create',
            entity: 'user',
            entityId: userId,
            after: {
              event: 'staff_created',
              email,
              role,
              mode: 'direct',
              expiresAt: expiresAt?.toISOString() ?? null,
              mustChangePassword: true,
            },
            ...facts,
          })
          return { user: toUser(row as UserRow), employeeRecord }
        })
        return { mode: 'direct', user: created.user, temporaryPassword, employeeRecord: created.employeeRecord, warnings }
      }

      const created = await withTenant(db, principal, async (tx) => {
        const [row] = await tx
          .insert(users)
          .values({
            id: userId,
            orgId: principal.orgId,
            branchId: requestedBranchId,
            email,
            name,
            role,
            /* Not `active` — `login` refuses anything else, the same
             * invariant `registerCustomer` relies on for its own pending
             * accounts. */
            status: 'pending',
            expiresAt,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        await insertTechnician(tx)
        const employeeRecord = await ensureEmployeeRecordForStaff(tx, {
          orgId: principal.orgId,
          userId,
          name,
          branchId: requestedBranchId,
          accountStatus: row.status,
          actor: principal,
        })
        return { user: toUser(row as UserRow), employeeRecord }
      })

      /* Inside no single transaction with the insert above by necessity —
       * `otp_challenges` has no tenant column and can only be reached from
       * `withAuthPlane` — but issued only once the user row exists, so a
       * challenge is never issued for an account that was not actually
       * created. */
      const issued = await withAuthPlane(db, (tx) =>
        issueChallenge(tx, { channel: 'invite', destination: userId }, config),
      )
      await transport.send({ channel: 'invite', destination: email, code: recoveryToken(issued) })

      await withTenant(db, principal, async (tx) => {
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'user',
          entityId: userId,
          after: { event: 'staff_invited', email, role, expiresAt: expiresAt?.toISOString() ?? null },
          ...facts,
        })
      })

      return { mode: 'invite', user: created.user, expiresAt: issued.expiresAt, employeeRecord: created.employeeRecord, warnings }
    },

    /** `GET /auth/invite/:token` — a read-only look, so the acceptance screen
     *  can show who the invite is for before anyone commits to a password.
     *  Consumes nothing; only `acceptInvite` does that.
     *
     *  **Why this one counts attempts even though it consumes nothing (S-02).**
     *  A recovery token is `<challengeId>.<code>`: a ULID nobody can guess, and
     *  six digits anybody can. Every *consuming* path through that code —
     *  `acceptInvite`, `resetPassword` — goes through `otp.ts`'s `settle`,
     *  which counts a wrong guess on `otp_challenges.attempts` and declares the
     *  row `exhausted` at `OTP_MAX_ATTEMPTS`, under `SELECT … FOR UPDATE` so a
     *  parallel burst serialises instead of racing the counter. That half of
     *  the finding was already closed.
     *
     *  `peekRecoveryToken` is the exception, and deliberately so: it must not
     *  burn a live invite merely because the acceptance screen was opened. But
     *  it is reached from `GET /auth/invite/:token`, which is public
     *  (`PUBLIC_AUTH_PREFIXES`), and it answers 200-with-a-name on a correct
     *  code and 404 on a wrong one. That is a free oracle over the six digits:
     *  guess here, where nothing is counted, and spend the hit at `/accept`
     *  with all `OTP_MAX_ATTEMPTS` still unused. The only brake was the
     *  per-minute route limiter, which resets every minute and is keyed on the
     *  caller's address.
     *
     *  So the guesses are counted where the row cannot count them: on
     *  `LoginThrottle`, the same shared `login_throttle` lockout sign-in uses,
     *  keyed on the challenge id rather than an email. A correct code settles
     *  the reservation exactly as a correct password does, so opening one's own
     *  invite link repeatedly costs nothing.
     *
     *  Two consequences, both accepted. The challenge id is a ULID delivered
     *  only in the link, so locking a particular invite out of *preview* needs
     *  the link already — and `/accept` keeps working on its own counter, so
     *  the invitee is never shut out of the thing the link is for. And a
     *  mistyped link spends the caller's shared IP budget, which is the
     *  trade-off `LoginThrottle` already documents for sign-in. */
    async previewInvite(
      token: string,
      facts: RequestFacts = {},
    ): Promise<InvitePreview | null> {
      /* Split before reserving: a token with no `.` at all names no challenge,
       * so counting it would let a caller burn an id's budget without ever
       * naming that id. */
      const parts = splitRecoveryToken(token)
      if (!parts) return null
      const keys: ThrottleKeys = { account: `invite-preview:${parts.id}`, ip: facts.ip }
      await throttle.reserve(keys)

      const preview = await withAuthPlane(db, (tx) => peekRecoveryToken(tx, token, config, 'invite'))
      if (!preview) return null
      /* The code was right, so this was not a guess — settled here rather than
       * after the lookup below, because an invite that is already accepted
       * (`status <> 'pending'`) answers 404 for a reason that is not a wrong
       * code and must not be charged as one. */
      await throttle.succeed(keys)

      /* The organization's display name comes from its own row, beside the
       * account's `org_id` and `role`: the link carries only a challenge, so
       * the screen cannot be told where the invite lands somebody from
       * anything but the membership itself. `InviteMembership` is strict, so
       * this is the whole of what the holder of a not-yet-accepted link learns
       * about the organization. */
      const [row] = await withAuthPlane(db, async (tx) =>
        tx
          .select({
            name: users.name,
            email: users.email,
            organizationName: organizations.name,
            organizationNameAr: organizations.nameAr,
            role: users.role,
          })
          .from(users)
          .innerJoin(organizations, eq(organizations.id, users.orgId))
          .where(and(eq(users.id, preview.destination), eq(users.status, 'pending')))
          .limit(1),
      )
      if (!row) return null
      return {
        name: row.name,
        email: row.email,
        membership: {
          organizationName: row.organizationName,
          organizationNameAr: row.organizationNameAr,
          role: row.role,
        },
      }
    },

    /** `POST /auth/invite/:token/accept` — sets the first password on a
     *  staff account `createStaffUser` created `pending`, and activates it.
     *  Mirrors `resetPassword` below, with `channel: 'invite'` where that one
     *  reads `'reset'` so the two token kinds can never be swapped.
     *
     *  The membership it returns is the one it wrote: the activation is a
     *  single `UPDATE … WHERE status = 'pending' … RETURNING`, so the
     *  organization and role in the answer are read off the row that just
     *  became active, and a second acceptance — the challenge is spent, and
     *  even if it were not the row is no longer pending — writes nothing and
     *  answers as an invalid link rather than a second membership. */
    async acceptInvite(
      input: { token: string; password: string },
      facts: RequestFacts,
    ): Promise<{ ok: true; membership: InviteMembership } | { ok: false; reason: string }> {
      const policy = checkPasswordPolicy(input.password)
      if (policy) return { ok: false, reason: policy.message }

      const verdict = await withAuthPlane(db, (tx) =>
        verifyRecoveryToken(tx, input.token, config, 'invite'),
      )
      if (verdict.kind !== 'verified') {
        return { ok: false, reason: 'That invite link is invalid or has expired.' }
      }

      const [row] = await withAuthPlane(db, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, verdict.destination), eq(users.status, 'pending')))
          .limit(1),
      )
      if (!row) return { ok: false, reason: 'That invite link is invalid or has expired.' }

      const user = toUser(row as UserRow)
      const principal = principalOf(user)
      const hashed = await hashPassword(input.password, config)
      const membership = await withTenant(db, principal, async (tx) => {
        /* `status = 'pending'` again, in the write itself: the row was read
         * as pending above, and this is what makes that observation and the
         * activation one step. Two requests that both proved the same code
         * (a replayed body inside the refresh grace, say) cannot both pass
         * here — the second matches no row and changes nothing. */
        const [activated] = await tx
          .update(users)
          .set({ passwordHash: hashed, status: 'active', updatedBy: user.id })
          .where(and(eq(users.id, user.id), eq(users.status, 'pending')))
          .returning({ orgId: users.orgId, role: users.role })
        if (!activated) return null
        /* The organization's display name, read in the same transaction under
         * the account's own tenant (`p_self` on organizations). An account
         * whose organization cannot be read is not activated either: the
         * throw rolls the whole transaction back, so the answer never names a
         * membership that was not written complete. */
        const [organization] = await tx
          .select({ name: organizations.name, nameAr: organizations.nameAr })
          .from(organizations)
          .where(eq(organizations.id, activated.orgId))
          .limit(1)
        if (!organization) throw new Error(`invite acceptance: organization ${activated.orgId} not readable`)
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: user.id,
          before: { status: 'pending' },
          after: { event: 'invite_accepted', status: 'active' },
          ...facts,
        })
        await activateEmployeeRecordForAcceptedInvite(tx, {
          orgId: activated.orgId,
          userId: user.id,
          actor: principal,
        })
        return {
          organizationName: organization.name,
          organizationNameAr: organization.nameAr,
          role: activated.role,
        }
      })
      if (!membership) return { ok: false, reason: 'That invite link is invalid or has expired.' }
      return { ok: true, membership }
    },

    /** `POST /customers/:id/portal-access` — the second way a customer gets
     *  an account (Phase B), beside the public phone-OTP self-signup
     *  (`registerCustomer` above, untouched by this method entirely). A
     *  garage's own staff, adding or already holding a customer record, can
     *  grant that customer a login instead of waiting for them to sign up on
     *  their own.
     *
     *  Deliberately not folded into the generic `customers` collection
     *  writer (`registry.ts`): creating a `users` row is not a field update
     *  on the customer, it is provisioning a credential, and credential
     *  provisioning belongs in `src/auth/**` — the same reasoning that keeps
     *  `registerCustomer` here rather than in `routes/public.ts`.
     *
     *  Requires an email on file: the invite is a `channel: 'invite'` link,
     *  the same mechanism `createStaffUser`'s invite mode uses, and that
     *  mechanism has nowhere to send a link without an address. A customer
     *  with no email keeps the phone-OTP self-signup path open to them
     *  instead — this method does not touch it. */
    async grantCustomerPortalAccess(
      principal: Principal,
      customerId: string,
      facts: RequestFacts,
    ): Promise<{ user: AuthenticatedUser; expiresAt: Date }> {
      const [customer] = await withTenant(db, principal, async (tx) =>
        tx
          .select()
          .from(customers)
          /* This org's customer only (DEF-010): a platform principal's RLS
           * admits every tenant's, and the login below is stamped with
           * `principal.orgId`. */
          .where(
            and(
              eq(customers.id, customerId),
              eq(customers.orgId, principal.orgId),
              isNull(customers.deletedAt),
            ),
          )
          .limit(1),
      )
      if (!customer) {
        throw new CustomerPortalAccessRefused('not_found', 'That customer does not exist.')
      }

      const email = customer.email?.trim().toLowerCase()
      if (!email) {
        throw new CustomerPortalAccessRefused(
          'no_email',
          'Add an email address for this customer before granting portal access.',
        )
      }

      const existingLink = await withTenant(db, principal, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          /* A login the retention engine ended opens nothing, so it is no
           * access: the customer it belonged to may be given a new one. */
          .where(
            and(
              eq(users.customerId, customerId),
              isNull(users.deletedAt),
              or(isNull(users.expiresAt), gt(users.expiresAt, sql`now()`)),
            ),
          )
          .limit(1),
      )
      if (existingLink.length > 0) {
        throw new CustomerPortalAccessRefused('already_linked', 'This customer already has portal access.')
      }

      const taken = await withTenant(db, principal, async (tx) =>
        tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1),
      )
      if (taken.length > 0) {
        throw new CustomerPortalAccessRefused(
          'email_taken',
          'That email address already has an account.',
        )
      }

      const userId = ulid()
      await withTenant(db, principal, async (tx) => {
        /* An ended login steps aside, so the customer has one login on file
         * and whatever reads it by customer reads the live one. */
        await tx
          .update(users)
          .set({ deletedAt: sql`now()`, updatedBy: principal.userId })
          .where(and(eq(users.customerId, customerId), isNull(users.deletedAt), lte(users.expiresAt, sql`now()`)))
        await tx.insert(users).values({
          id: userId,
          orgId: principal.orgId,
          branchId: customer.branchId,
          email,
          name: customer.name,
          role: 'customer',
          customerId,
          /* Not `active` — the invite is what gives this row a password. */
          status: 'pending',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      })

      /* `otp_challenges` has no tenant column; see `createStaffUser`. */
      const issued = await withAuthPlane(db, (tx) =>
        issueChallenge(tx, { channel: 'invite', destination: userId }, config),
      )
      await transport.send({ channel: 'invite', destination: email, code: recoveryToken(issued) })

      const created = await withTenant(db, principal, async (tx) => {
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'user',
          entityId: userId,
          after: { event: 'customer_portal_access_granted', customerId, email },
          ...facts,
        })
        const [row] = await tx.select().from(users).where(eq(users.id, userId)).limit(1)
        return toUser(row as UserRow)
      })

      return { user: created, expiresAt: issued.expiresAt }
    },

    /** `POST /auth/switch-role` — the `test` account acts as another role.
     *
     *  Two things make this a feature rather than a privilege-escalation hole:
     *  the caller must already hold `test`, which no business account does and
     *  which is granted only by provisioning; and switching *narrows* as often
     *  as it widens — acting as a technician gives the `own` data scope and a
     *  zero approval ceiling, enforced by row-level security exactly as it is
     *  for a real technician.
     *
     *  The acting role is written to the user row rather than minted into a
     *  token, so every later request re-reads it: the switch survives a refresh
     *  and is revoked by one, and the audit log records who switched, from what
     *  to what, and when.
     *
     *  Two further rules bound it. The target must be a tenant-scoped role
     *  (`SWITCHABLE_TARGET_ROLES`): `superadmin`, or any role whose data scope
     *  is `platform`, is refused, because its scope is the one every row-level
     *  policy bypasses on. And the endpoint is off entirely in production
     *  (`allowRoleSwitch`), refused before the request is even parsed. Both
     *  refusals are `RoleSwitchRefused`, so both are a 403. */
    async switchRole(
      principal: Principal,
      role: string,
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser }> {
      if (!allowRoleSwitch) {
        throw new RoleSwitchRefused('Role switching is disabled in production.')
      }
      const target = roleId.safeParse(role)
      if (!target.success) {
        throw new RoleSwitchRefused(`"${role}" is not a role this system defines.`)
      }
      if (!SWITCHABLE_TARGET_ROLES.includes(target.data)) {
        /* Refused on the target before the account is even read: whoever is
         * asking, no account may act as a role that reaches past its tenant. */
        throw new RoleSwitchRefused(
          `Acting as "${target.data}" is not permitted: its data scope reaches beyond this organization.`,
        )
      }

      const [row] = await withTenant(db, { ...principal, scope: 'own' }, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
          .limit(1),
      )
      if (!row) throw new AuthFailure('session_invalid', 'That session no longer exists.')
      /* OC-07. `openSession` below mints a new token pair, so this is one of
       * the ways back in a lapsed account must not have. */
      assertAccountNotExpired(row)

      const current = toUser(row)
      if (current.baseRole !== SWITCHABLE_BASE_ROLE) {
        /* Refused on the account's *own* role, never on the acting one: an
         * account that switched into `owner` must not be able to keep switching
         * because `owner` looks powerful, and one that is not the test account
         * must not be able to switch at all. */
        throw new RoleSwitchRefused('This account may not act as another role.')
      }

      /* Acting as `test` is how the account returns to itself, so it clears the
       * column rather than storing the base role back into it. */
      const acting = target.data === SWITCHABLE_BASE_ROLE ? null : target.data
      const updated = await withTenant(db, { ...principal, scope: 'own' }, async (tx) => {
        const [next] = await tx
          .update(users)
          .set({ actingRole: acting, updatedAt: new Date(), updatedBy: current.id })
          .where(eq(users.id, current.id))
          .returning()
        const user = toUser(next as UserRow)
        await writeAudit(tx, {
          actor: principalOf(current),
          action: 'update',
          entity: 'user',
          entityId: current.id,
          before: { actingRole: current.role },
          after: { event: 'role_switched', actingRole: user.role },
          ...facts,
        })
        return user
      })

      /* A fresh pair so the caller is not carrying an access token that still
       * claims the old role for up to its full lifetime. The previous session's
       * refresh token stays valid and picks the new role up on its next
       * rotation — the role is read from the row, never from the token. */
      const tokens = await openSession(updated, facts)
      return { tokens, user: updated }
    },

    /** `POST /auth/refresh` — rotating, with reuse detection. */
    async refresh(refreshToken: string, facts: RequestFacts): Promise<{ tokens: TokenPair; user: AuthenticatedUser }> {
      let claims
      try {
        claims = await signer.verifyRefreshToken(refreshToken)
      } catch (error) {
        throw new AuthFailure(
          'session_invalid',
          error instanceof InvalidRefreshToken ? error.message : 'That refresh token is not valid.',
        )
      }

      /* Keyed by ids out of a token this server signed, and re-read rather than
       * trusted: the role on the token is never used. */
      const [row] = await withAuthPlane(db, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, claims.userId), eq(users.orgId, claims.orgId), isNull(users.deletedAt)))
          .limit(1),
      )
      if (!row) throw new AuthFailure('session_invalid', 'That session no longer exists.')
      if (row.status !== 'active') throw new AuthFailure('account_disabled', 'This account is not active.')
      /* OC-07, and this is the half that enforces an expiry on a session that
       * is already live: the row is re-read on every rotation, so an account
       * that lapses stops being renewable within an access token's lifetime
       * however long its refresh token had left. Nothing is written first — an
       * expired account's refresh is a clean 401, never read as token reuse. */
      assertAccountNotExpired(row)

      const user = toUser(row)
      const principal = principalOf(user)
      /* ── OC-06. Before `judge`, like the suspension check inside the
       * transaction below, so an administrator refreshing from outside the
       * organization's networks gets that refusal rather than having a
       * perfectly good token read as reuse — which would revoke the whole
       * family and sign out the devices that are still inside the office. ── */
      await assertAdminIpAllowed(db, user, facts)
      /* ── end OC-06 ── */
      const secretHash = hashSecret(claims.secret)
      /* Every successor of a remembered session keeps the longer lifetime; an
       * ordinary session stays on the default one. Fixed by the signed `rmb`
       * claim, so a client cannot ask a rotation for a lifetime the sign-in
       * did not earn. */
      const refreshExpiresIn = claims.rememberMe
        ? signer.rememberMeTokenTtlSeconds
        : signer.refreshTokenTtlSeconds

      const outcome = await withTenant(db, principal, async (tx) => {
        /* ── BLK-013 pack Q: before `judge`, so a suspended tenant's refresh is
         * the clear 401 and never read as token reuse. Nothing is written. ── */
        await assertOrganizationActive(tx, user.orgId)
        /* ── end pack Q ── */
        /* ── OC-07: before `judge`, for the same reason pack Q's check is —
         * an impersonation that has been ended or has run out is a clear 401
         * and must never be read as token reuse, and nothing is written for
         * it. The link is the `fid` the presented token already carries, so
         * there is no impersonation claim on a refresh token to forge. A
         * family with no record is an ordinary session and falls through. ── */
        const impersonation = impersonations.judge(await impersonations.byFamily(tx, claims.familyId))
        if (impersonation.kind === 'ended' || impersonation.kind === 'expired') {
          /* The window closing is recorded as `expired` the first time a
           * refresh notices, so the row says what happened rather than
           * reading as open forever. Idempotent; the operator's console and
           * the banner race this by design. */
          if (impersonation.kind === 'expired') {
            await impersonations.end(tx, principal, impersonation.row.id, 'expired')
          }
          /* Every device in the chain goes, not only the presented session:
           * an impersonation is one authority, and leaving a sibling session
           * of the same family alive would leave it running under an
           * authority that has ended. */
          await revokeFamily(tx, principal, claims.familyId)
          await writeAudit(tx, {
            actor: principal,
            action: 'reject',
            entity: 'impersonation',
            entityId: impersonation.row.id,
            orgId: impersonation.row.orgId,
            branchId: impersonation.row.branchId,
            reason: impersonation.kind === 'expired' ? 'impersonation_expired' : 'impersonation_ended',
            after: { event: 'impersonation_refresh_refused', familyId: claims.familyId },
            ...facts,
          })
          return { kind: 'impersonation_ended' as const }
        }
        /* The claims every token minted on this refresh must carry, computed
         * once from the row the check above just read. Both rotation paths
         * below use this one value: the grace path used to build its own
         * response without it, which silently promoted an impersonated
         * session to an ordinary one on a double page load. */
        const impersonationClaims: NonNullable<Principal['impersonation']> | undefined =
          impersonation.kind === 'live'
            ? {
                id: impersonation.row.id,
                actorUserId: impersonation.row.actorUserId,
                actorOrgId: impersonation.row.actorOrgId,
                actorRole: impersonation.row.actorRole as RoleId,
                endsAt: impersonation.row.expiresAt,
              }
            : undefined

        const session = await loadSession(tx, claims.sessionId)
        const verdict = judge(session, secretHash, new Date(), config.REFRESH_REUSE_GRACE_SECONDS)

        if (verdict.kind === 'rotated_recently' && verdict.session.replacedBy) {
          /* DEF-003's idempotent rotation. A second request racing the first
           * blocks on the first one's `FOR UPDATE` and, under READ COMMITTED,
           * re-reads this row already retired — so it lands here rather than
           * minting a second successor. */
          const successor = await loadSession(tx, verdict.session.replacedBy)
          const now = new Date()
          /* The last condition is what makes the grace safe to grant: the
           * successor's digest must be the one *this* token derives. A row
           * rotated before derived secrets existed fails it and is treated as
           * reuse, as it always was. */
          if (
            successor &&
            !successor.revokedAt &&
            !successor.replacedBy &&
            successor.expiresAt.getTime() > now.getTime() &&
            successor.familyId === verdict.session.familyId &&
            digestsMatch(
              successor.refreshTokenHash,
              hashSecret(signer.deriveSuccessorSecret(claims.secret, successor.id)),
            )
          ) {
            /* Same secret, same iat (recovered from the stored expiry), same
             * claims: the byte-identical refresh token the first response
             * carried. The access token is signed fresh; it is a short-lived
             * bearer credential and any valid one is as good as another. */
            const replayed = await signer.signRefreshToken(
              {
                sessionId: successor.id,
                familyId: successor.familyId,
                userId: user.id,
                orgId: user.orgId,
                branchId: user.branchId,
                rememberMe: claims.rememberMe,
              },
              {
                secret: signer.deriveSuccessorSecret(claims.secret, successor.id),
                issuedAtSeconds: Math.round(successor.expiresAt.getTime() / 1000) - refreshExpiresIn,
              },
            )
            await writeAudit(tx, {
              actor: principal,
              action: 'update',
              entity: 'session',
              entityId: successor.id,
              after: {
                event: 'refresh_rotation_replayed',
                familyId: successor.familyId,
                replayedSessionId: verdict.session.id,
              },
              ...facts,
            })
            return {
              kind: 'rotated' as const,
              sessionId: successor.id,
              refreshToken: replayed.token,
              impersonation: impersonationClaims,
            }
          }
        }

        if (verdict.kind === 'reused' || verdict.kind === 'rotated_recently') {
          /* The whole family goes. See the module comment in `sessions.ts`:
           * one refresh is the most a stolen token can buy, and the theft
           * becomes visible because the real user is signed out. */
          const revoked = await revokeFamily(tx, principal, verdict.session.familyId)
          await writeAudit(tx, {
            actor: principal,
            action: 'reject',
            entity: 'session',
            entityId: verdict.session.id,
            reason: 'refresh_token_reuse',
            after: {
              event: 'refresh_token_reuse',
              familyId: verdict.session.familyId,
              sessionsRevoked: revoked,
            },
            ...facts,
          })
          return { kind: 'reused' as const }
        }
        if (verdict.kind !== 'valid') return { kind: verdict.kind }

        const nextId = newSessionId()
        /* The successor's secret is derived from the presented one (see
         * `tokens.ts`), and its expiry is the signer's own, whole-second `exp`
         * — together they let the grace path above rebuild this exact token
         * without it ever being stored. */
        const refreshed = await signer.signRefreshToken(
          {
            sessionId: nextId,
            familyId: verdict.session.familyId,
            userId: user.id,
            orgId: user.orgId,
            branchId: user.branchId,
            rememberMe: claims.rememberMe,
          },
          { secret: signer.deriveSuccessorSecret(claims.secret, nextId) },
        )
        await createSession(tx, principal, {
          id: nextId,
          familyId: verdict.session.familyId,
          secretHash: refreshed.secretHash,
          expiresAt: refreshed.expiresAt,
          userAgent: facts.userAgent ?? verdict.session.userAgent,
          ip: facts.ip ?? verdict.session.ip,
        })
        await retire(tx, principal, verdict.session, nextId)
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'session',
          entityId: nextId,
          before: { sessionId: verdict.session.id },
          after: { event: 'refresh_rotated', familyId: verdict.session.familyId },
          ...facts,
        })
        return {
          kind: 'rotated' as const,
          sessionId: nextId,
          refreshToken: refreshed.token,
          /* Carried out of the transaction so the access token below is signed
           * with the window as the row states it — re-read on every rotation,
           * which is what makes the deadline something an operator cannot
           * extend by holding a token. */
          impersonation: impersonationClaims,
        }
      })

      if (outcome.kind === 'impersonation_ended') {
        throw new AuthFailure(
          'impersonation_ended',
          'That impersonation has ended. Start a new one if you still need it.',
        )
      }
      if (outcome.kind === 'reused') {
        throw new AuthFailure(
          'reuse_detected',
          'This refresh token was already used. Every session in its family has been signed out. Sign in again.',
        )
      }
      if (outcome.kind !== 'rotated') {
        throw new AuthFailure('session_invalid', 'That session has expired or been signed out.')
      }

      const accessToken = await signer.signAccessToken({
        userId: user.id,
        role: user.role,
        orgId: user.orgId,
        branchId: user.branchId,
        customerId: user.customerId,
        name: user.name,
        ...(outcome.impersonation ? { impersonation: outcome.impersonation } : {}),
        mustChangePassword: user.mustChangePassword,
      })
      return {
        tokens: {
          accessToken,
          refreshToken: outcome.refreshToken,
          expiresIn: accessTokenLifetimeSeconds(outcome.impersonation, signer.accessTokenTtlSeconds),
          tokenType: 'Bearer',
          sessionId: outcome.sessionId,
          refreshExpiresIn,
        },
        user,
      }
    },

    /** `POST /auth/logout` — invalidates the presented refresh token.
     *
     *  Idempotent on purpose: signing out twice is not an error, and telling a
     *  caller that a token was already invalid is information they should not
     *  need and an attacker should not get. */
    async logout(refreshToken: string, facts: RequestFacts): Promise<void> {
      let claims
      try {
        claims = await signer.verifyRefreshToken(refreshToken)
      } catch {
        return
      }
      const [row] = await withAuthPlane(db, async (tx) =>
        tx.select().from(users).where(eq(users.id, claims.userId)).limit(1),
      )
      if (!row) return
      const principal = principalOf(toUser(row))
      await withTenant(db, principal, async (tx) => {
        const revoked = await revokeSession(tx, principal, claims.sessionId)
        if (!revoked) return
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'session',
          entityId: claims.sessionId,
          after: { event: 'logout' },
          ...facts,
        })
      })
    },

    /** The device list for the signed-in user. */
    async sessions(principal: Principal, currentSessionId?: string): Promise<DeviceSummary[]> {
      return withTenant(db, { ...principal, scope: 'own' }, async (tx) =>
        listSessions(tx, principal, currentSessionId),
      )
    },

    /** Revoke one device. */
    async revokeOne(principal: Principal, sessionId: string, facts: RequestFacts): Promise<boolean> {
      return withTenant(db, { ...principal, scope: 'own' }, async (tx) => {
        const revoked = await revokeSession(tx, principal, sessionId)
        if (revoked) {
          await writeAudit(tx, {
            actor: principal,
            action: 'delete',
            entity: 'session',
            entityId: sessionId,
            after: { event: 'session_revoked' },
            ...facts,
          })
        }
        return revoked
      })
    },

    /** Revoke every device, optionally keeping the current one. */
    async revokeAll(
      principal: Principal,
      options: { exceptSessionId?: string },
      facts: RequestFacts,
    ): Promise<number> {
      return withTenant(db, { ...principal, scope: 'own' }, async (tx) => {
        const count = await revokeAllSessions(tx, principal, options.exceptSessionId)
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'session',
          entityId: null,
          after: { event: 'all_sessions_revoked', count, kept: options.exceptSessionId ?? null },
          ...facts,
        })
        return count
      })
    },

    /** `POST /auth/forgot-password`.
     *
     *  Answers identically for a known and an unknown address. The challenge is
     *  only created when there is somebody to create it for, but the caller
     *  cannot tell the difference from the response or from its timing beyond
     *  the noise a network already adds. */
    async forgotPassword(email: string, facts: RequestFacts): Promise<{ cooldownSeconds: number }> {
      const normalized = email.trim().toLowerCase()
      const rows = await withAuthPlane(db, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.email, normalized), isNull(users.deletedAt))),
      )
      if (rows.length !== 1) return { cooldownSeconds: config.OTP_RESEND_SECONDS }

      const user = toUser(rows[0] as UserRow)
      try {
        const challenge = await withAuthPlane(db, async (tx) =>
          issueChallenge(tx, { channel: 'reset', destination: user.id }, config),
        )
        await transport.send({
          channel: 'reset',
          destination: user.email,
          code: recoveryToken(challenge),
        })
        await withTenant(db, principalOf(user), async (tx) => {
          await writeAudit(tx, {
            actor: principalOf(user),
            action: 'create',
            entity: 'password_reset',
            entityId: challenge.id,
            after: { event: 'reset_requested' },
            ...facts,
          })
        })
      } catch (error) {
        if (error instanceof ResendTooSoon) return { cooldownSeconds: error.retryAfterSeconds }
        throw error
      }
      return { cooldownSeconds: config.OTP_RESEND_SECONDS }
    },

    /** `POST /auth/reset-password`. */
    async resetPassword(
      input: { token: string; password: string },
      facts: RequestFacts,
    ): Promise<{ ok: true } | { ok: false; reason: string }> {
      const policy = checkPasswordPolicy(input.password)
      if (policy) return { ok: false, reason: policy.message }

      const verdict = await withAuthPlane(db, async (tx) =>
        verifyRecoveryToken(tx, input.token, config),
      )
      if (verdict.kind !== 'verified') {
        return { ok: false, reason: 'That recovery link is invalid or has expired.' }
      }

      const [row] = await withAuthPlane(db, async (tx) =>
        tx.select().from(users).where(eq(users.id, verdict.destination)).limit(1),
      )
      if (!row) return { ok: false, reason: 'That recovery link is invalid or has expired.' }

      const user = toUser(row)
      const principal = principalOf(user)
      const hashed = await hashPassword(input.password, config)
      await withTenant(db, principal, async (tx) => {
        await tx
          .update(users)
          /* Cleared: the recovery link proved the mailbox, and the password
           * behind it is one only the account holder knows. Leaving the flag
           * set after a self-service reset would send someone who just chose a
           * password to a screen asking them to choose one. */
          .set({ passwordHash: hashed, mustChangePassword: false, updatedBy: user.id })
          .where(eq(users.id, user.id))
        /* Every device, including the one doing the reset. A password changed
         * because it may have leaked is worthless if the sessions opened with
         * it survive. */
        const revoked = await revokeAllSessions(tx, principal)
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: user.id,
          after: { event: 'password_reset', sessionsRevoked: revoked },
          ...facts,
        })
      })
      return { ok: true }
    },

    /** Sets a password directly. Used by administrative provisioning and by the
     *  test suite; never reachable without an already-authorized caller.
     *
     *  `mustChange` is **off by default**, and that default is the interesting
     *  decision. This method is how provisioning and the test suite put a
     *  password on an account, and neither is an administrator handing a
     *  colleague a credential they both now know. The flag belongs to that act
     *  specifically — `resetStaffPassword` below, and the temporary password
     *  `createStaffUser` issues — not to every write of a password hash. */
    async setPassword(
      actor: Principal,
      target: { userId: string },
      password: string,
      facts: RequestFacts,
      options: { mustChange?: boolean } = {},
    ): Promise<void> {
      const policy = checkPasswordPolicy(password)
      if (policy) throw new AuthFailure('invalid_credentials', policy.message)
      const hashed = await hashPassword(password, config)
      const mustChange = options.mustChange === true
      await withTenant(db, actor, async (tx) => {
        const updated = await tx
          .update(users)
          .set({ passwordHash: hashed, mustChangePassword: mustChange, updatedBy: actor.userId })
          /* Scoped to the actor's own organization for the same reason
           * `resetStaffPassword` is (S-01): `p_tenant` admits every
           * organization to a platform-scoped caller, so RLS alone does not
           * confine a predicate keyed only on `users.id`. No route reaches
           * here — provisioning and the suite are the only callers — but it is
           * one `app.post` away from being reachable, and the refusal message
           * below has always claimed this scoping ("No such user in this
           * organization"). Every existing caller already passes a principal
           * whose org matches the target's. */
          .where(
            and(
              eq(users.id, target.userId),
              eq(users.orgId, actor.orgId),
              isNull(users.deletedAt),
            ),
          )
          .returning({ id: users.id })
        if (updated.length === 0) {
          throw new AuthFailure('invalid_credentials', 'No such user in this organization.')
        }
        await writeAudit(tx, {
          actor,
          action: 'update',
          entity: 'user',
          entityId: target.userId,
          after: { event: 'password_set', mustChangePassword: mustChange },
          ...facts,
        })
      })
    },

    /** `POST /admin/staff/:id/reset-password` — an administrator resets one of
     *  their organization's staff passwords (OC-05/T13).
     *
     *  Three things happen together, and each is there for a reason:
     *
     *  1. **A generated temporary password**, returned once and persisted
     *     nowhere in plaintext — the same shape `createStaffUser`'s direct mode
     *     already uses. The administrator never chooses it: a password a person
     *     invents for someone else is a password they will reuse for the next
     *     person.
     *  2. **`must_change_password`**, because the administrator knows this
     *     credential. Signing in with it buys nothing but the chance to replace
     *     it (`app.ts` refuses every other route), so a reset cannot be used to
     *     *become* a colleague — only to let them back in.
     *  3. **Every one of the target's sessions is revoked.** A reset is done
     *     because the old credential is suspect, and the sessions opened with
     *     it are exactly what must end. It is also what makes (2) immediate: an
     *     access token issued before the reset carries no flag, and killing the
     *     session is what stops it being refreshed into a new one.
     *
     *  Refusing to reset one's *own* password here is deliberate: the holder of
     *  an account proves the current password through
     *  `POST /auth/change-password`, and an administrator who could hand
     *  themselves a temporary one would have an authenticated path around that
     *  check — and around the audit trail it leaves.
     *
     *  **`org_id = actor.orgId` is not redundant with RLS (S-01).** This
     *  comment used to say the RLS-scoped update was what confined the reset
     *  to the caller's own organization. That is true for a *tenant*
     *  principal and false for the one caller that matters: `p_tenant`
     *  (`drizzle/0001_rls.sql`) reads
     *  `app_scope() = 'platform' OR org_id = app_org()`, and `superadmin`
     *  holds both the `platform` data scope (`ROLE_META`) and `admin:e` — the
     *  grant this very route requires. So for a platform-scoped caller every
     *  organization's rows were in scope, and an UPDATE keyed only on
     *  `users.id` reset *any* user in *any* tenant and handed the plaintext
     *  back in the response body. `assertNotImpersonating` on the route
     *  closes the impersonation route to that, not the direct one.
     *
     *  This is the same hole, in the same shape, that the reviewer finding on
     *  #154 closed for the account-expiry endpoint a few hundred lines above:
     *  "RLS is the floor for a *tenant* principal … so the query has to" say
     *  which tenant. A platform operator who needs to reset a password in
     *  another tenant has `/platform/*` and impersonation for it; this is the
     *  tenant-administration endpoint and it stays inside one tenant.
     *
     *  With the predicate, another tenant's user matches no row and gets the
     *  same `not_found` an absent one does — which is what the route's 404
     *  comment already promised.
     */
    async resetStaffPassword(
      actor: Principal,
      target: { userId: string },
      facts: RequestFacts,
    ): Promise<{ ok: true; temporaryPassword: string; sessionsRevoked: number } | { ok: false; code: 'not_found' | 'self' }> {
      if (target.userId === actor.userId) return { ok: false, code: 'self' }

      const temporaryPassword = generateTemporaryPassword()
      const hashed = await hashPassword(temporaryPassword, config)
      const outcome = await withTenant(db, actor, async (tx) => {
        const updated = await tx
          .update(users)
          .set({ passwordHash: hashed, mustChangePassword: true, updatedBy: actor.userId })
          /* `orgId` second, and load-bearing rather than belt-and-braces: see
           * the S-01 note in this method's comment. RLS does not say "this
           * tenant" to a platform-scoped caller, so the query has to. */
          .where(
            and(
              eq(users.id, target.userId),
              eq(users.orgId, actor.orgId),
              isNull(users.deletedAt),
            ),
          )
          .returning({ id: users.id })
        if (updated.length === 0) return null
        const sessionsRevoked = await revokeUserSessions(tx, actor, target.userId)
        await writeAudit(tx, {
          actor,
          action: 'update',
          entity: 'user',
          entityId: target.userId,
          /* No password and no hash in the payload — `writeAudit` redacts both
           * by key, and nothing here hands it one to redact. */
          after: { event: 'password_reset_by_admin', mustChangePassword: true, sessionsRevoked },
          ...facts,
        })
        return { sessionsRevoked }
      })
      if (!outcome) return { ok: false, code: 'not_found' }
      return { ok: true, temporaryPassword, sessionsRevoked: outcome.sessionsRevoked }
    },

    /** `POST /auth/request-otp` — the issuing half of `verify-otp`. */
    async requestOtp(input: {
      /* Delivery channels only. The route's zod already says so; the type
       * does too, so no caller can mint an unbound 'approval' (or 'invite')
       * row through the public request path. */
      channel: OtpDeliveryChannel
      destination: string
      locale?: 'ar' | 'en'
      purpose?: 'login'
    }): Promise<{ cooldownSeconds: number; transport: string }> {
      /* WhatsApp is a way of reaching a phone, not a kind of code: the row is
       * an `sms` challenge whichever the person picked, so it verifies and
       * signs in exactly as an SMS code does and the login-channel fence in
       * `verifyChallenge` is untouched. Only the delivery differs. */
      const channel: Extract<OtpChannel, 'email' | 'sms'> = input.channel === 'email' ? 'email' : 'sms'
      const via: PhoneDelivery | undefined = input.channel === 'email' ? undefined : input.channel
      let destination = input.destination
      if (channel === 'sms' && input.purpose === 'login') {
        const normalized = normalizeLoginPhone(destination)
        if (!normalized) {
          throw new AuthFailure('invalid_credentials', 'That phone number or code is not correct.')
        }
        destination = normalized
      }
      assertCanDeliver(transport, channel, destination, via)
      const challenge = await withAuthPlane(db, async (tx) =>
        issueChallenge(tx, { channel, destination }, config),
      )
      await transport.send({
        channel,
        destination,
        code: challenge.code,
        purpose: input.purpose ?? 'verification',
        locale: input.locale,
        ...(via ? { via } : {}),
      })
      return { cooldownSeconds: config.OTP_RESEND_SECONDS, transport: transport.name }
    },

    /** The delivery channels a code can go out on right now, for the app's
     *  picker (`GET /auth/providers`). */
    otpChannels(): Record<OtpDeliveryChannel, boolean> {
      return deliverableChannels(transport)
    },

    /** `POST /auth/verify-otp` without a login purpose: verification only. */
    async verifyOtp(input: { destination: string; code: string }) {
      const verdict = await withAuthPlane(db, async (tx) =>
        verifyChallenge(tx, { destination: input.destination, code: input.code }, config),
      )
      reportCodeUsed(transport, verdict)
      return verdict
    },

    /** Exchange a fresh SMS code for an ordinary session. The code, account
     * status, account expiry, tenant status, administrator allowlist and device
     * audit all pass through the same guards as every other sign-in method.
     * The code is one factor, like a password: an account with a confirmed
     * authenticator gets the same second-factor ticket `login` returns. A
     * number held in several organizations gets a choice instead of a session. */
    async loginWithOtp(
      input: { destination: string; code: string },
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser } | MfaChallenge | PhoneSignInChoice> {
      const destination = normalizeLoginPhone(input.destination)
      if (!destination) {
        throw new AuthFailure('invalid_credentials', 'That phone number or code is not correct.')
      }
      const throttleKeys: ThrottleKeys = { account: destination, ip: facts.ip }
      await throttle.reserve(throttleKeys)

      const verdict = await withAuthPlane(db, (tx) =>
        verifyChallenge(tx, { destination, code: input.code, channel: 'sms' }, config),
      )
      reportCodeUsed(transport, verdict)
      if (verdict.kind !== 'verified') {
        throw new AuthFailure('invalid_credentials', 'That phone number or code is not correct.')
      }

      const accounts = await withAuthPlane(db, (tx) => phoneAccounts(tx, destination))
      const usable = accounts.filter((account) => account.usable)
      if (usable.length > 1) {
        /* Never a licence to guess which organization the caller meant. */
        const ticket = await withAuthPlane(db, (tx) => ticketFor(tx, verdict.challengeId, destination))
        await throttle.succeed(throttleKeys)
        return {
          orgChoiceRequired: true,
          choiceToken: await signer.signOrgChoiceTicket(ticket),
          organizations: usable.map((account) => account.option),
        }
      }
      /* One account that can open, or, when none can, one whose refusal below
       * is the reason. */
      const row = (usable[0] ?? accounts[0])?.user
      if (!row) {
        throw new AuthFailure('invalid_credentials', 'That phone number or code is not correct.')
      }
      if (row.status !== 'active') {
        throw new AuthFailure('account_disabled', 'This account is not active.')
      }
      assertAccountNotExpired(row)
      const user = toUser(row)
      await throttle.succeed(throttleKeys)
      return finishFirstFactor(user, facts, 'otp')
    },

    /** The organization picked from `loginWithOtp`'s list, turned into a
     *  sign-in. An organization the number holds nothing in, one that has since
     *  stopped being usable and a spent ticket all get the same refusal, and
     *  the first two leave the ticket good for another pick. A refusal further
     *  on, such as the administrator address list, has already spent it: that
     *  person asks for a new code. */
    async chooseOtpOrganization(
      input: PhoneSignInSelection,
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser } | MfaChallenge> {
      const ticket = await signer.verifyOrgChoiceTicket(input.choiceToken)
      const account = ticket
        ? await withAuthPlane(db, async (tx) => {
            const [found] = await phoneAccounts(tx, ticket.phone, input.orgId)
            return found?.usable && (await spendTicket(tx, ticket)) ? found : null
          })
        : null
      if (!account) {
        throw new AuthFailure('session_invalid', 'That sign-in has expired. Request a new code.')
      }
      return finishFirstFactor(toUser(account.user), facts, 'otp')
    },

    /* ── OC-07: support impersonation ── */

    /** `POST /platform/impersonation` — begin acting as a tenant user.
     *
     *  The authority check is the route's (`requireImpersonationOperator`).
     *
     *  **Two transactions, by necessity.** The record and its audit row are
     *  written under the **operator's** platform-scoped principal — they are
     *  the only part of this that has to cross a tenant boundary — and the
     *  session is opened under the **subject's**, which is what makes the
     *  impersonated session an ordinary tenant session in every respect a
     *  handler can see. One transaction carries one `app.*` context, so they
     *  cannot be the same one; `createStaffUser` below is split for the
     *  mirror-image reason.
     *
     *  That leaves one gap, and it is closed rather than described: if opening
     *  the session fails, the record would name an impersonation that never
     *  happened and would hold the subject's one live slot against the next
     *  attempt. So the record is ended, with `revoked` — the reason that says
     *  the session was cut off underneath it rather than finished.
     *
     *  The audit row is filed in the **subject's** tenant with the operator as
     *  its actor. That is the one disclosure this feature makes to a tenant
     *  about a platform operator, and it is deliberate: an outsider driving
     *  one of your accounts is exactly the thing your own audit log should be
     *  able to tell you. */
    async startImpersonation(
      operator: Principal,
      input: ImpersonationStart,
      facts: RequestFacts,
    ): Promise<{ tokens: TokenPair; user: AuthenticatedUser; impersonation: ImpersonationBanner }> {
      const now = new Date()
      const expiresAt = new Date(now.getTime() + input.minutes * 60_000)
      /* Belt and braces over the schema's own ceiling: this is the value that
       * reaches the row's CHECK, and a caller that reached the service
       * directly would otherwise be the one path the ceiling did not bind. */
      const maxEndsAt = new Date(now.getTime() + IMPERSONATION_MAX_MINUTES * 60_000)
      if (expiresAt.getTime() > maxEndsAt.getTime()) {
        throw new ImpersonationRefused('window_too_long', refusalMessage('window_too_long'))
      }

      /* The operator's own row and the target's, both under the operator's
       * platform scope — the one scope that can read across tenants at all.
       * The operator's address and name are snapshotted onto the record (see
       * the column's note in `db/schema/auth.ts`): the banner is rendered by the
       * subject's session, which cannot read an operator in another org. */
      const id = impersonations.newImpersonationId()
      const familyId = newFamilyId()

      /* One transaction for the operator's row, the target's, the lapsed-row
       * sweep and the insert (reviewer finding on #154). The first pass
       * resolved the target in one transaction and inserted in another, so two
       * operators starting on the same subject at the same moment could both
       * read "none live" and both insert. The window between the check and the
       * write is now closed on three sides: it is one transaction,
       * `endLapsedFor` clears a stale slot inside it, and
       * `impersonation_sessions_one_live_idx` is the floor underneath both —
       * a concurrent insert gets 23505 rather than a second live record. */
      const resolved = await withTenant(db, operator, async (tx) => {
        const [row] = await tx
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(and(eq(users.id, operator.userId), isNull(users.deletedAt)))
          .limit(1)
        if (!row) return { ok: false as const, refusal: 'operator_unknown' as const }
        await impersonations.endLapsedFor(tx, operator, input.userId, now)
        const target = await impersonations.resolveTarget(tx, operator, input.userId, now)
        if (!target.ok) return target
        if (input.expectOrgId && target.target.orgId !== input.expectOrgId) {
          return { ok: false as const, refusal: 'other_tenant' as const }
        }
        const actorRow: impersonations.ImpersonationActor = {
          userId: operator.userId,
          orgId: operator.orgId,
          role: operator.role,
          email: row.email,
          name: row.name,
        }
        const created = await impersonations.create(tx, {
          id,
          familyId,
          reason: input.reason,
          expiresAt,
          subject: {
            userId: target.target.userId,
            orgId: target.target.orgId,
            branchId: target.target.branchId,
            role: target.target.role,
          },
          actor: actorRow,
        })
        /* The race `impersonation_sessions_one_live_idx` decides: another
         * operator inserted between this transaction's check and its write.
         * It means exactly what the check means, so it is reported with the
         * same words rather than as a 500. */
        if (!created) return { ok: false as const, refusal: 'already_active' as const }
        await writeAudit(tx, {
          actor: operator,
          action: 'create',
          entity: 'impersonation',
          entityId: id,
          reason: input.reason,
          /* Explicit, because the actor is platform-scoped and `auditTargetOf`
           * would otherwise have to infer the tenant from a payload that is a
           * summary rather than a row. */
          orgId: target.target.orgId,
          branchId: target.target.branchId,
          after: {
            event: 'impersonation_started',
            subjectUserId: target.target.userId,
            subjectEmail: target.target.email,
            subjectRole: target.target.role,
            expiresAt: expiresAt.toISOString(),
            minutes: input.minutes,
          },
          ...facts,
        })
        return { ...target, actor: actorRow }
      })
      if (!resolved.ok) {
        /* An operator whose own row is gone is not a refusal about the target,
         * and must not be reported as one: the record cannot name who
         * authorised it, so there is nothing honest to write. */
        if (resolved.refusal === 'operator_unknown') {
          throw new AuthFailure('session_invalid', 'That operator account no longer exists.')
        }
        throw new ImpersonationRefused(resolved.refusal, refusalMessage(resolved.refusal))
      }
      const { target, actor } = resolved

      const subjectUser: AuthenticatedUser = {
        id: target.userId,
        email: target.email,
        name: target.name,
        role: target.role,
        baseRole: target.role,
        orgId: target.orgId,
        branchId: target.branchId,
        /* Carried from the target row, not forced to null (reviewer finding on
         * #154). `app_customer()` is what every `r_self` policy narrows by, so
         * a null here meant an impersonated *customer* session could see none
         * of that customer's own records until its first refresh re-read the
         * row — support looking at a blank portal and concluding the portal
         * was broken. Null for staff, which is everybody else. */
        customerId: target.customerId,
        status: 'active',
        expiresAt: null,
        /* An impersonated session is already confined by its own window and
         * audit trail; forcing the subject's pending password change onto the
         * operator would only block support from seeing what the user sees,
         * and the flag is enforced on the user's own next sign-in regardless. */
        mustChangePassword: false,
      }
      const banner: NonNullable<Principal['impersonation']> = {
        id,
        actorUserId: operator.userId,
        actorOrgId: operator.orgId,
        actorRole: operator.role,
        endsAt: expiresAt,
      }

      let tokens: TokenPair
      try {
        tokens = await openSession(subjectUser, facts, familyId, banner)
      } catch (error) {
        /* See the docstring: the record must not outlive a session that was
         * never opened. Best-effort, and it cannot mask the original failure —
         * the operator is told what actually went wrong. */
        await withTenant(db, operator, (tx) =>
          impersonations.end(tx, operator, id, 'revoked'),
        ).catch(() => undefined)
        throw error
      }

      return {
        tokens,
        user: subjectUser,
        impersonation: {
          id,
          actorEmail: actor.email,
          actorName: actor.name,
          reason: input.reason,
          expiresAt: expiresAt.toISOString(),
        },
      }
    },

    /** End an impersonation — `DELETE /platform/impersonation/:id` for the
     *  operator, `POST /auth/impersonation/end` for the banner's one-click
     *  control inside the impersonated session itself.
     *
     *  Both arrive here, and both are idempotent: the row's `ended_at IS NULL`
     *  predicate means the first writer wins, so the banner and the console
     *  racing each other is a non-event rather than an error on one of them.
     *  `revokeFamily` then signs out every device in the chain, which is what
     *  makes ending it take effect on the refresh path; the access token the
     *  operator is holding dies at its own `exp`, which was capped to the
     *  window when it was signed.
     *
     *  Runs under whichever principal called it. The operator's platform scope
     *  reaches any row; the subject's own session reaches exactly one —
     *  `p_subject_end` admits `subject_user_id = app_user()` and nothing else —
     *  so the same code is safe for both callers without branching on who
     *  asked. */
    async endImpersonation(
      principal: Principal,
      id: string,
      facts: RequestFacts,
    ): Promise<boolean> {
      return withTenant(db, principal, async (tx) => {
        const row = await impersonations.byId(tx, id)
        if (!row) return false
        const ended = await impersonations.end(tx, principal, id, 'ended')
        if (!ended) return false
        await revokeFamily(tx, principal, row.familyId)
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'impersonation',
          entityId: id,
          orgId: row.orgId,
          branchId: row.branchId,
          reason: row.reason,
          before: { active: true, expiresAt: row.expiresAt.toISOString() },
          after: {
            event: 'impersonation_ended',
            subjectUserId: row.subjectUserId,
            actorUserId: row.actorUserId,
            /* Who pressed the button, which is not always the operator: the
             * banner's control is in the subject's own session. */
            endedBy: principal.userId,
          },
          ...facts,
        })
        return true
      })
    },

    /** `GET /platform/impersonation` — the operator's feed.
     *
     *  Sweeps passed windows to `expired` first, so the feed cannot show a
     *  stale "active" row. That is a record-keeping write, not a control: a
     *  passed window already grants nothing (`judge` refuses it, and the
     *  token's own `exp` was capped to it). */
    async listImpersonations(
      operator: Principal,
      options: { limit: number; subjectUserId?: string; activeOnly?: boolean },
    ): Promise<ImpersonationRow[]> {
      return withTenant(db, operator, async (tx) => {
        /* Two sweeps, in this order: a window that ran out is `expired`, and a
         * subject that was cut off underneath a still-open window is
         * `revoked`. Both are record-keeping, not control — a passed window
         * grants nothing and a cut-off subject is refused per request — but
         * this is the only place these rows are read, so it is the place a
         * stale "active" has to be corrected before a human sees it. */
        await impersonations.sweepExpired(tx, operator)
        await impersonations.revokeCutOffSubjects(tx, operator)
        return impersonations.list(tx, options)
      })
    },

    /** What an impersonated session is told about itself, for `GET /auth/me`.
     *
     *  Null for every ordinary session, and null for an impersonated one whose
     *  row has gone or has been ended — a session cannot be shown a banner it
     *  cannot end.
     *
     *  One read, of one row the subject's own `p_subject_read` policy admits
     *  (`subject_user_id = app_user()`). The operator's address and name come
     *  off that row rather than from a join: a subject cannot read the `users`
     *  row of an operator in another organization, and a platform operator
     *  normally is in another one. */
    async impersonationBanner(principal: Principal): Promise<ImpersonationBanner | null> {
      const active = principal.impersonation
      if (!active) return null
      return withTenant(db, principal, async (tx) => {
        const row = await impersonations.byId(tx, active.id)
        if (!row || row.endedAt) return null
        return {
          id: row.id,
          actorEmail: row.actorEmail,
          actorName: row.actorName,
          reason: row.reason,
          expiresAt: row.expiresAt.toISOString(),
        }
      })
    },

    /* ── end OC-07 ── */

    /** `GET /auth/me`. */
    async me(principal: Principal): Promise<AuthenticatedUser | null> {
      const [row] = await withTenant(db, principal, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
          .limit(1),
      )
      return row ? toUser(row) : null
    },

    /** `GET /auth/me` → `organization`: the one organization the signed-in
     *  account belongs to, by display name.
     *
     *  An account belongs to exactly one organization (`users.org_id`), and a
     *  session is bound to it: this is the whole of the permitted membership,
     *  not the first of a list. Read under the account's own tenant, where
     *  `p_self` on `organizations` admits its own row and no other, so another
     *  tenant's name cannot be reached by this route whatever principal is
     *  presented. Null when the account is gone — the same answer `me` gives. */
    async organization(
      principal: Principal,
    ): Promise<{ id: string; name: string; nameAr: string | null } | null> {
      const [row] = await withTenant(db, principal, async (tx) =>
        tx
          .select({ id: organizations.id, name: organizations.name, nameAr: organizations.nameAr })
          .from(organizations)
          .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
          .limit(1),
      )
      return row ?? null
    },

    /** `PATCH /auth/me`. The only self-editable field is `name` — email is the
     *  sign-in identity and changing it is a separate, verification-gated flow
     *  no screen calls yet; `nameAr` has no reader anywhere in `/auth/me`'s own
     *  response or `SessionUser`, so adding it here would write a column
     *  nothing downstream reads, which is its own kind of fake completion. */
    async updateProfile(
      principal: Principal,
      input: { name: string },
      facts: RequestFacts,
    ): Promise<AuthenticatedUser> {
      const name = input.name.trim()
      if (!name) throw new AuthFailure('invalid_credentials', 'Please enter your name.')
      const [row] = await withTenant(db, principal, async (tx) => {
        const [updated] = await tx
          .update(users)
          .set({ name, updatedBy: principal.userId })
          .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
          .returning()
        if (updated) {
          await writeAudit(tx, {
            actor: principal,
            action: 'update',
            entity: 'user',
            entityId: principal.userId,
            after: { event: 'profile_updated' },
            ...facts,
          })
        }
        return updated ? [updated] : []
      })
      if (!row) throw new AuthFailure('account_disabled', 'This account no longer exists.')
      return toUser(row)
    },

    /** `POST /auth/change-password`. Verifies the caller's current password —
     *  the one property `setPassword` (administrative provisioning) doesn't
     *  need and can't check, since nothing there proves the caller ever knew
     *  the old one. Every session is revoked on success, the same reasoning
     *  `resetPassword` already uses: a session opened with the old credential
     *  is worthless to keep alive at the exact moment that credential stops
     *  being the account's password. The caller is responsible for signing
     *  itself out client-side; this only guarantees the old credential and
     *  every refresh token issued under it are dead. */
    async changePassword(
      principal: Principal,
      input: { currentPassword: string; newPassword: string },
      facts: RequestFacts,
    ): Promise<{ ok: true } | { ok: false; reason: string; field: 'current' | 'next' }> {
      const [row] = await withTenant(db, principal, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
          .limit(1),
      )
      if (!row) return { ok: false, reason: 'This account no longer exists.', field: 'current' }

      const verified = await verifyPassword(input.currentPassword, row.passwordHash, config)
      if (!verified) {
        return { ok: false, reason: 'That current password is incorrect.', field: 'current' }
      }

      const policy = checkPasswordPolicy(input.newPassword)
      if (policy) return { ok: false, reason: policy.message, field: 'next' }

      const hashed = await hashPassword(input.newPassword, config)
      await withTenant(db, principal, async (tx) => {
        await tx
          .update(users)
          /* The flag's one exit: the caller proved the current password and
           * chose the next one, so the credential is theirs alone again. */
          .set({ passwordHash: hashed, mustChangePassword: false, updatedBy: principal.userId })
          .where(eq(users.id, principal.userId))
        const revoked = await revokeAllSessions(tx, principal)
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: principal.userId,
          after: { event: 'password_changed', sessionsRevoked: revoked },
          ...facts,
        })
      })
      return { ok: true }
    },

    /** `POST /auth/delete-account` — the account holder deletes their own
     *  account (App Store Guideline 5.1.1(v); Google Play's account-deletion
     *  policy).
     *
     *  **What goes:** the ability to sign in and everything that identifies
     *  the person *as an account* — every session, every push device and
     *  preference, the password, and the name and email on the `users` row,
     *  which is overwritten rather than kept behind a flag. A customer's
     *  mobile number, PIN and trusted devices are erased with them. `status`
     *  becomes `deleted`, which `login` already refuses.
     *
     *  **What stays, and why:** the row's id and role, so the audit trail —
     *  append-only by design — still resolves "who did this" to *a* deleted
     *  account rather than to nothing. And the workshop's own business
     *  records: a portal customer's `customers` row, their vehicles and their
     *  invoices belong to the workshop (the controller under the DPA), and a
     *  tax invoice is a record the workshop must keep. Unlinking
     *  `customer_id` is what severs the account from them.
     *
     *  **Refused** for the last active owner of an organization: deleting
     *  them would leave a tenant nobody can administer. They transfer
     *  ownership first.
     *
     *  Re-authenticates with the current password — a stolen access token
     *  alone must not be able to erase an account. */
    async deleteAccount(
      principal: Principal,
      input: { password: string },
      facts: RequestFacts,
    ): Promise<
      | { ok: true; sessionsRevoked: number; devicesRemoved: number }
      | { ok: false; code: 'invalid_credentials' | 'last_owner' | 'gone'; reason: string }
    > {
      const [row] = await withTenant(db, principal, async (tx) =>
        tx
          .select()
          .from(users)
          .where(and(eq(users.id, principal.userId), isNull(users.deletedAt)))
          .limit(1),
      )
      if (!row) return { ok: false, code: 'gone', reason: 'This account no longer exists.' }

      const verified = await verifyPassword(input.password, row.passwordHash, config)
      if (!verified) {
        return { ok: false, code: 'invalid_credentials', reason: 'That password is incorrect.' }
      }

      return withTenant(db, principal, async (tx) => {
        if (row.role === 'owner') {
          /* Serialises owner departures per organization (same pattern as
           * `integrations/messaging.ts`). Without it two owners deleting at
           * once each see the other still active under READ COMMITTED, both
           * pass the check below, and the tenant is left with no owner. With
           * it the second waits for the first to commit; its count — a fresh
           * snapshot, taken after the lock — then sees the first one gone and
           * refuses. Released with the transaction. */
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`owner-departure:${principal.orgId}`}))`)
          /* Read under the caller's own context: an owner's scope is the whole
           * organization, so every other owner is visible here. */
          const others = await tx
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                eq(users.role, 'owner'),
                eq(users.status, 'active'),
                isNull(users.deletedAt),
                ne(users.id, principal.userId),
              ),
            )
            .limit(1)
          if (others.length === 0) {
            return {
              ok: false as const,
              code: 'last_owner' as const,
              reason:
                'You are the only owner of this workshop. Make another user an owner before deleting your account.',
            }
          }
        }

        /* Own-scope tables (`drizzle/0029`): readable and deletable by this
         * principal and nobody else, which is exactly who is asking. */
        const devices = await tx.delete(deviceTokens).returning({ id: deviceTokens.id })
        await tx.delete(notificationPreferences)
        /* The sign-in history goes with the account (OC-05/T22). Same `r_user`
         * shape as the two above — the policy narrows the bare DELETE to this
         * principal's own rows whatever its scope — and an account whose name
         * and email have just been overwritten must not leave behind a list of
         * the devices the person used. */
        await tx.delete(userLoginDevices)
        /* A customer's PIN and the devices trusted for it (owner decision,
         * 26 December 2026). Revoked and soft-deleted rows go too. */
        await tx.delete(customerPinDevices).where(eq(customerPinDevices.userId, principal.userId))
        await tx.delete(customerPins).where(eq(customerPins.userId, principal.userId))
        const sessionsRevoked = await revokeAllSessions(tx, principal)

        await tx
          .update(users)
          .set({
            /* Unique per org, so it cannot collide, and `.invalid` can never
             * receive mail. The original address is free to register again. */
            email: `deleted+${row.id.toLowerCase()}@deleted.invalid`,
            name: 'Deleted user',
            nameAr: null,
            ...(row.role === 'customer' ? { phone: null } : {}),
            passwordHash: null,
            customerId: null,
            actingRole: null,
            status: 'deleted',
            deletedAt: new Date(),
            updatedBy: principal.userId,
          })
          .where(eq(users.id, principal.userId))

        /* No name, email or phone in the entry — recording what was erased
         * must not re-record it. */
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'user',
          entityId: principal.userId,
          after: {
            event: 'account_deleted',
            sessionsRevoked,
            devicesRemoved: devices.length,
            wasCustomerAccount: row.customerId !== null,
          },
          ...facts,
        })
        return { ok: true as const, sessionsRevoked, devicesRemoved: devices.length }
      })
    },

    /** `GET /public/garages` — the directory a visitor registers from.
     *
     *  Spans tenants on purpose, which is why it lives here: a visitor with no
     *  account has no tenant, exactly like a login. What crosses the line is
     *  the shop front — the garage's name and each pinned branch's name,
     *  address, phone and pin — and nothing else; only active, undeleted
     *  organizations and only branches that chose to be found (a pin is the
     *  opt-in). Nearest first when the caller gave a point, else by name.
     *  The whole listed set is read and ranked here rather than paged in SQL:
     *  it is a few hundred rows at most for years, and a bounding box would be
     *  an optimisation nobody has needed yet. */
    async listGarages(query: PublicGarageQuery): Promise<PublicGarage[]> {
      const rows = await withAuthPlane(db, async (tx) =>
        tx
          .select({
            garageId: organizations.id,
            name: organizations.name,
            nameAr: organizations.nameAr,
            branchId: branches.id,
            branchName: branches.name,
            branchNameAr: branches.nameAr,
            city: branches.city,
            address: branches.address,
            phone: branches.phone,
            latMicro: branches.latMicro,
            lngMicro: branches.lngMicro,
          })
          .from(branches)
          .innerJoin(organizations, eq(organizations.id, branches.orgId))
          .where(
            and(
              isNull(branches.deletedAt),
              isNotNull(branches.latMicro),
              isNotNull(branches.lngMicro),
              eq(organizations.status, 'active'),
              isNull(organizations.deletedAt),
            ),
          )
          .limit(1000),
      )
      const needle = query.q?.trim().toLowerCase() ?? ''
      const origin =
        query.lat !== undefined && query.lng !== undefined ? { lat: query.lat, lng: query.lng } : null
      const listed: PublicGarage[] = []
      for (const row of rows) {
        if (row.latMicro === null || row.lngMicro === null) continue
        const haystack = [row.name, row.nameAr, row.branchName, row.branchNameAr, row.city]
          .filter((part): part is string => Boolean(part))
          .join(' ')
          .toLowerCase()
        if (needle && !haystack.includes(needle)) continue
        const lat = row.latMicro / 1_000_000
        const lng = row.lngMicro / 1_000_000
        listed.push({
          garageId: row.garageId,
          branchId: row.branchId,
          name: row.name,
          nameAr: row.nameAr ?? null,
          branchName: row.branchName,
          branchNameAr: row.branchNameAr ?? null,
          city: row.city ?? null,
          address: row.address ?? null,
          phone: row.phone ?? null,
          lat,
          lng,
          distanceKm: origin ? Math.round(haversineKm(origin, { lat, lng }) * 10) / 10 : null,
        })
      }
      listed.sort((a, b) =>
        origin
          ? (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name) || a.branchName.localeCompare(b.branchName),
      )
      return listed.slice(0, query.limit)
    },
  }
}

/** Great-circle distance between two points, in kilometres. Good to a few
 *  metres over a city, which is all "nearest garage" needs. */
function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180
  const earthKm = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * earthKm * Math.asin(Math.min(1, Math.sqrt(h)))
}

export type AuthService = ReturnType<typeof createAuthService>
