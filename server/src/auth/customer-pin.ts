/** The customer PIN (owner request 2026-12-05): a 4–6 digit number a customer
 *  can use instead of receiving a texted code every time. An addition to the
 *  OTP, never a replacement — the code paths are untouched and stay available.
 *
 *  ### What a PIN can do
 *
 *  - **Sign an estimate while signed in** (`POST /estimates/:id/sign-with-pin`,
 *    `customer_signature_channel = 'pin'`). The session already proves who
 *    the customer is; the PIN is their deliberate "yes" to one estimate.
 *  - **Sign in, but only on a device that has already completed a code.** A
 *    PIN on its own is four to six digits — far too small to be a sign-in
 *    secret for a phone number anyone can type. So PIN sign-in needs a device
 *    token as well, issued only to a device that has just answered a texted
 *    code (sign-up with a PIN, setting the PIN, or `POST
 *    /auth/customer/pin/devices`). Stealing the PIN is then not enough
 *    without the device, and stealing the device is not enough without the
 *    PIN. A new phone gets one code and then goes back to the PIN.
 *
 *  ### What protects it
 *
 *  - argon2id via the password primitive (`./password.ts`), never a fast hash.
 *  - Five wrong tries lock the PIN for fifteen minutes, counted per account on
 *    the row (so trying from many devices or addresses does not reset it);
 *    every failure and every lock is audited. The routes are rate-limited like
 *    the OTP routes on top.
 *  - The third lock since the PIN was last set ends it: every trusted device
 *    is revoked and the PIN does nothing until it is set again with a fresh
 *    code (`reset_required`). Three locks is fifteen wrong guesses — not a
 *    customer who forgot, but someone working through the space.
 *  - A try made while locked or awaiting reset never reaches the hash; it is
 *    counted on the row (`locked_attempts`) and audited, so a lock that is
 *    being hammered shows up as such.
 *  - A PIN that is one digit repeated or a plain run (1234, 4321) is refused
 *    when set (`isTrivialPin` in the contract).
 *  - Setting or changing the PIN needs a fresh texted code bound to this
 *    account (`customer_pin`), so a stolen session cannot plant a PIN and
 *    then sign estimates with it. The same code gates a customer's passkey
 *    enrolment (`consumeCredentialCode`, used by `/auth/biometric/enrol/verify`)
 *    for the same reason. Changing it also revokes every trusted
 *    device; the device that changed it is trusted again in the same answer.
 *  - Rows are the account's own under RLS (0187): staff — the owner included —
 *    cannot read a customer's PIN hash or devices.
 */
import { createHash, randomBytes } from 'node:crypto'
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { customerPinDevices, customerPins, users } from '../db/schema'
import { familyOf } from './devices'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import type { AuthConfig } from './config'
import { withAuthPlane } from './context'
import { ownPrincipal } from './mfa'
import {
  assertCanDeliver,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  type OtpTransport,
} from './otp'
import { isTrivialPin } from '@salis/contract'
import { hashPassword, verifyPassword } from './password'
import { AuthFailure, LockedOut, type AuthService, type RequestFacts } from './service'

export const PIN_MAX_ATTEMPTS = 5
export const PIN_LOCK_MINUTES = 15
/** The lock that ends the PIN: after this many, it needs a reset with a code. */
export const PIN_MAX_LOCKS = 3
const DEVICE_TTL_DAYS = 90

/** A refusal the route answers with its own status: `not_customer` 403,
 *  `no_pin` 409, `reset_required` 409, `no_phone` 400, `code_rejected` 401,
 *  `trivial_pin` 400. */
export class PinRefused extends Error {
  constructor(
    readonly code: 'not_customer' | 'no_pin' | 'reset_required' | 'no_phone' | 'code_rejected' | 'trivial_pin',
    message: string,
    readonly messages?: { en: string; ar: string },
  ) {
    super(message)
    this.name = 'PinRefused'
  }
}

export type PinVerdict =
  | { ok: true }
  | { ok: false; reason: 'wrong_pin'; attemptsLeft: number }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number }
  | { ok: false; reason: 'no_pin' }
  | { ok: false; reason: 'reset_required' }

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** Only a signed-in customer has a PIN: `self` scope with a customer link.
 *  Keyed on the scope like `signsAsCustomer` in routes/estimate-otp.ts. */
export function isCustomerPrincipal(principal: Principal): principal is Principal & { customerId: string } {
  return principal.scope === 'self' && principal.role === 'customer' && Boolean(principal.customerId)
}

const CUSTOMERS_ONLY = {
  en: 'Only a customer account has a PIN.',
  ar: 'الرمز السري متاح لحسابات العملاء فقط.',
}

function requireCustomer(principal: Principal): asserts principal is Principal & { customerId: string } {
  if (principal.scope !== 'self' || principal.role !== 'customer' || !principal.customerId) {
    throw new PinRefused('not_customer', CUSTOMERS_ONLY.en, CUSTOMERS_ONLY)
  }
}

/** All but the last three digits hidden: what a screen or an audit line may show. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

export function createCustomerPinService(deps: {
  db: Database
  config: AuthConfig
  service: AuthService
  transport: OtpTransport
}) {
  const { db, config, transport } = deps

  /** Where the credential-change code goes, and the only number it verifies
   *  against: the account's own sign-in number, `users.phone`.
   *
   *  Never `customers.phone`. That is the workshop's contact field, and the
   *  customer edits it from the portal with nothing but the session
   *  (`PATCH /portal/customer/profile`). Sending the code there would let a
   *  stolen session point it at its own phone, receive the code, and then set
   *  a PIN or enrol a passkey — the very thing the code exists to stop.
   *  `users.phone` is the number sign-up proved with a code
   *  (`registerCustomer` writes it, `verifyCustomer` activates on it) and the
   *  one phone sign-in matches; no route lets a session change it.
   *
   *  An account without one — a portal login a member of staff granted by
   *  e-mail — is refused rather than sent anywhere else. */
  async function phoneOf(principal: Principal & { customerId: string }): Promise<string> {
    const [row] = await withAuthPlane(db, (tx) =>
      tx
        .select({ phone: users.phone })
        .from(users)
        .where(
          and(
            eq(users.id, principal.userId),
            eq(users.orgId, principal.orgId),
            eq(users.customerId, principal.customerId),
            isNull(users.deletedAt),
          ),
        )
        .limit(1),
    )
    if (!row?.phone) {
      throw new PinRefused(
        'no_phone',
        'This account has no verified sign-in phone number to send a code to. Sign in with a code to your phone first, or ask the workshop.',
      )
    }
    return row.phone
  }

  /** The fresh code every PIN change needs, bound to this account. */
  async function consumeCode(principal: Principal & { customerId: string }, challengeId: string, code: string) {
    const phone = await phoneOf(principal)
    const verdict = await verifyBoundChallengeOnAuthPlane(
      db,
      { challengeId, code, destination: phone, purpose: 'customer_pin', subjectId: principal.userId },
      config,
    )
    if (verdict.kind !== 'verified') {
      throw new PinRefused('code_rejected', 'That code is not valid. Request a new one.')
    }
  }

  async function issueDevice(tx: Tx, owner: Principal, facts: RequestFacts) {
    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + DEVICE_TTL_DAYS * 86_400_000)
    await tx.insert(customerPinDevices).values({
      id: ulid(),
      orgId: owner.orgId,
      branchId: null,
      userId: owner.userId,
      tokenHash: sha256(token),
      expiresAt,
      label: familyOf(facts.userAgent),
      createdBy: owner.userId,
      updatedBy: owner.userId,
    })
    return { deviceToken: token, deviceExpiresAt: expiresAt.toISOString() }
  }

  /** Stores the hash, resets the lock, revokes every device and trusts the
   *  one making the change. One transaction under the account's own scope. */
  async function store(owner: Principal & { customerId: string }, pin: string, facts: RequestFacts, event: string) {
    /* The contract refuses these already; this is the same rule at the store,
     * so no caller can set one by going around the body schema. */
    if (isTrivialPin(pin)) throw new PinRefused('trivial_pin', 'Choose a PIN that is not one digit repeated or a run like 1234.')
    const pinHash = await hashPassword(pin, config)
    const own = ownPrincipal(owner)
    return withTenant(db, own, async (tx) => {
      const [existing] = await tx
        .select({ id: customerPins.id })
        .from(customerPins)
        .where(eq(customerPins.userId, owner.userId))
        .limit(1)
        .for('update')
      const id = existing?.id ?? ulid()
      if (existing) {
        await tx
          .update(customerPins)
          .set({
            pinHash,
            failedAttempts: 0,
            lockedUntil: null,
            lockCount: 0,
            lockedAttempts: 0,
            resetRequired: false,
            deletedAt: null,
            updatedBy: owner.userId,
            updatedAt: new Date(),
          })
          .where(eq(customerPins.id, existing.id))
      } else {
        await tx.insert(customerPins).values({
          id,
          orgId: owner.orgId,
          branchId: null,
          userId: owner.userId,
          customerId: owner.customerId,
          pinHash,
          createdBy: owner.userId,
          updatedBy: owner.userId,
        })
      }
      await tx
        .update(customerPinDevices)
        .set({ revokedAt: new Date() })
        .where(and(eq(customerPinDevices.userId, owner.userId), isNull(customerPinDevices.revokedAt)))
      const device = await issueDevice(tx, own, facts)
      await writeAudit(tx, {
        actor: own,
        action: existing ? 'update' : 'create',
        entity: 'customer_pin',
        entityId: id,
        /* Never the PIN, never its hash. */
        after: { event },
        ...facts,
      })
      return device
    })
  }

  /** One PIN attempt against the account's row, committed on its own so a
   *  failure is counted even when the caller then refuses. */
  async function attempt(owner: Principal, pin: string, facts: RequestFacts, use: 'sign' | 'sign_in'): Promise<PinVerdict> {
    const own = ownPrincipal(owner)
    return withTenant(db, own, async (tx) => {
      const [row] = await tx
        .select()
        .from(customerPins)
        .where(and(eq(customerPins.userId, owner.userId), isNull(customerPins.deletedAt)))
        .limit(1)
        .for('update')
      if (!row) {
        /* Same cost as a real check, so "no PIN set" is not a timing oracle. */
        await verifyPassword(pin, null, config)
        return { ok: false, reason: 'no_pin' } as const
      }
      const now = Date.now()
      const lockedFor = row.lockedUntil ? row.lockedUntil.getTime() - now : 0
      if (row.resetRequired || lockedFor > 0) {
        /* Never reaches the hash: a guess made while locked tells the guesser
         * nothing. Counted and audited so a hammered lock is visible. */
        const lockedAttempts = row.lockedAttempts + 1
        await tx.update(customerPins).set({ lockedAttempts }).where(eq(customerPins.id, row.id))
        await writeAudit(tx, {
          actor: own,
          action: 'update',
          entity: 'customer_pin',
          entityId: row.id,
          after: { event: row.resetRequired ? 'pin_attempt_reset_required' : 'pin_attempt_while_locked', use, lockedAttempts },
          ...facts,
        })
        return row.resetRequired
          ? ({ ok: false, reason: 'reset_required' } as const)
          : ({ ok: false, reason: 'locked', retryAfterSeconds: Math.ceil(lockedFor / 1000) } as const)
      }
      if (await verifyPassword(pin, row.pinHash, config)) {
        /* `lock_count` is not cleared by a success: it counts locks since the
         * PIN was set, so a guesser cannot have the owner's next good PIN
         * buy them three more locks. Only setting the PIN clears it. */
        if (row.failedAttempts !== 0 || row.lockedUntil) {
          await tx.update(customerPins).set({ failedAttempts: 0, lockedUntil: null }).where(eq(customerPins.id, row.id))
        }
        return { ok: true } as const
      }
      const failures = row.failedAttempts + 1
      const locks = failures >= PIN_MAX_ATTEMPTS
      const lockCount = locks ? row.lockCount + 1 : row.lockCount
      const resetRequired = lockCount >= PIN_MAX_LOCKS
      const lockedUntil = locks && !resetRequired ? new Date(now + PIN_LOCK_MINUTES * 60_000) : null
      await tx
        .update(customerPins)
        .set({ failedAttempts: locks ? 0 : failures, lockedUntil, lockCount, resetRequired })
        .where(eq(customerPins.id, row.id))
      if (resetRequired) {
        /* No device may sign in with this PIN again; a new code re-trusts. */
        await tx
          .update(customerPinDevices)
          .set({ revokedAt: new Date() })
          .where(and(eq(customerPinDevices.userId, owner.userId), isNull(customerPinDevices.revokedAt)))
      }
      await writeAudit(tx, {
        actor: own,
        action: 'update',
        entity: 'customer_pin',
        entityId: row.id,
        after: {
          event: resetRequired ? 'pin_reset_required' : locks ? 'pin_locked' : 'pin_failed',
          use,
          attempt: failures,
          lockCount,
          ...(lockedUntil ? { lockedUntil: lockedUntil.toISOString() } : {}),
        },
        ...facts,
      })
      if (resetRequired) return { ok: false, reason: 'reset_required' } as const
      return locks
        ? ({ ok: false, reason: 'locked', retryAfterSeconds: PIN_LOCK_MINUTES * 60 } as const)
        : ({ ok: false, reason: 'wrong_pin', attemptsLeft: PIN_MAX_ATTEMPTS - failures } as const)
    })
  }

  return {
    /** A customer's passkey enrolment needs the same fresh code a PIN change
     *  does: without it a stolen session could enrol its own authenticator
     *  and then passkey-sign estimates. Consumes the code or throws. */
    async consumeCredentialCode(principal: Principal, challengeId: string, code: string) {
      requireCustomer(principal)
      await consumeCode(principal, challengeId, code)
    },

    /** `POST /auth/customer/pin/request-otp` — the code a PIN change (or a
     *  customer's passkey enrolment) needs. */
    async requestCode(principal: Principal) {
      requireCustomer(principal)
      const phone = await phoneOf(principal)
      assertCanDeliver(transport, 'sms', phone)
      const challenge = await issueBoundChallengeOnAuthPlane(
        db,
        { destination: phone, binding: { purpose: 'customer_pin', subjectId: principal.userId } },
        config,
      )
      await transport.send({ channel: 'sms', destination: phone, code: challenge.code, purpose: 'sign_in_change' })
      return { challengeId: challenge.id, expiresAt: challenge.expiresAt.toISOString(), destination: maskPhone(phone) }
    },

    /** `PUT /auth/customer/pin` — set or change, with a fresh code. */
    async set(principal: Principal, input: { pin: string; challengeId: string; code: string }, facts: RequestFacts) {
      requireCustomer(principal)
      await consumeCode(principal, input.challengeId, input.code)
      return store(principal, input.pin, facts, 'pin_set')
    },

    /** At sign-up, after `/public/customers/verify-otp` verified the code:
     *  the code just answered is the fresh proof, so no second one is sent. */
    async setAtRegistration(owner: Principal & { customerId: string }, pin: string, facts: RequestFacts) {
      return store(owner, pin, facts, 'pin_set_at_registration')
    },

    /** `POST /auth/customer/pin/devices` — trust this device, with a fresh code. */
    async trustDevice(principal: Principal, input: { challengeId: string; code: string }, facts: RequestFacts) {
      requireCustomer(principal)
      await consumeCode(principal, input.challengeId, input.code)
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const [pin] = await tx
          .select({ id: customerPins.id, resetRequired: customerPins.resetRequired })
          .from(customerPins)
          .where(and(eq(customerPins.userId, principal.userId), isNull(customerPins.deletedAt)))
          .limit(1)
        if (!pin) throw new PinRefused('no_pin', 'Set a PIN first.')
        /* Trusting a device does not undo the escalation: the PIN itself must
         * be set again. */
        if (pin.resetRequired) throw new PinRefused('reset_required', 'Too many wrong PINs. Set a new PIN to use it again.')
        const device = await issueDevice(tx, own, facts)
        await writeAudit(tx, { actor: own, action: 'create', entity: 'customer_pin_device', entityId: pin.id, after: { event: 'pin_device_trusted' }, ...facts })
        return device
      })
    },

    /** `GET /auth/customer/pin`. */
    async status(principal: Principal) {
      requireCustomer(principal)
      return withTenant(db, ownPrincipal(principal), async (tx) => {
        const [pin] = await tx
          .select({ lockedUntil: customerPins.lockedUntil, resetRequired: customerPins.resetRequired })
          .from(customerPins)
          .where(and(eq(customerPins.userId, principal.userId), isNull(customerPins.deletedAt)))
          .limit(1)
        const [devices] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(customerPinDevices)
          .where(
            and(
              eq(customerPinDevices.userId, principal.userId),
              isNull(customerPinDevices.revokedAt),
              gt(customerPinDevices.expiresAt, new Date()),
            ),
          )
        const lockedUntil = pin?.lockedUntil && pin.lockedUntil.getTime() > Date.now() ? pin.lockedUntil.toISOString() : null
        return {
          hasPin: Boolean(pin),
          lockedUntil,
          resetRequired: Boolean(pin?.resetRequired),
          trustedDevices: Number(devices?.n ?? 0),
        }
      })
    },

    /** `GET /auth/customer/pin/devices` — the caller's own active trusted
     *  devices, newest first. RLS already confines the rows to this account;
     *  the `user_id` predicate says so to the planner and the reader. Never
     *  the token or its digest. */
    async listDevices(principal: Principal) {
      requireCustomer(principal)
      const rows = await withTenant(db, ownPrincipal(principal), (tx) =>
        tx
          .select({
            id: customerPinDevices.id,
            label: customerPinDevices.label,
            createdAt: customerPinDevices.createdAt,
            lastUsedAt: customerPinDevices.lastUsedAt,
            expiresAt: customerPinDevices.expiresAt,
          })
          .from(customerPinDevices)
          .where(
            and(
              eq(customerPinDevices.userId, principal.userId),
              isNull(customerPinDevices.revokedAt),
              gt(customerPinDevices.expiresAt, new Date()),
            ),
          )
          .orderBy(desc(customerPinDevices.createdAt), desc(customerPinDevices.id)),
      )
      return {
        devices: rows.map((row) => ({
          id: row.id,
          label: row.label,
          createdAt: row.createdAt.toISOString(),
          lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
          expiresAt: row.expiresAt.toISOString(),
        })),
      }
    },

    /** `DELETE /auth/customer/pin/devices/:id` — revoke one of the caller's
     *  own devices. False when no active device of theirs has that id —
     *  another account's device included, which the route answers 404 so the
     *  id's existence is not confirmed. Taking a capability away needs no code. */
    async revokeDevice(principal: Principal, deviceId: string, facts: RequestFacts): Promise<boolean> {
      requireCustomer(principal)
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const [revoked] = await tx
          .update(customerPinDevices)
          .set({ revokedAt: new Date(), updatedBy: principal.userId })
          .where(
            and(
              eq(customerPinDevices.id, deviceId),
              eq(customerPinDevices.userId, principal.userId),
              isNull(customerPinDevices.revokedAt),
            ),
          )
          .returning({ id: customerPinDevices.id })
        if (!revoked) return false
        await writeAudit(tx, {
          actor: own,
          action: 'delete',
          entity: 'customer_pin_device',
          entityId: revoked.id,
          after: { event: 'pin_device_revoked' },
          ...facts,
        })
        return true
      })
    },

    /** `DELETE /auth/customer/pin` — removing a PIN only takes a capability
     *  away, so it needs the session and no code; every device goes with it. */
    async remove(principal: Principal, facts: RequestFacts): Promise<boolean> {
      requireCustomer(principal)
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const removed = await tx
          .update(customerPins)
          .set({ deletedAt: new Date(), updatedBy: principal.userId })
          .where(and(eq(customerPins.userId, principal.userId), isNull(customerPins.deletedAt)))
          .returning({ id: customerPins.id })
        await tx
          .update(customerPinDevices)
          .set({ revokedAt: new Date() })
          .where(and(eq(customerPinDevices.userId, principal.userId), isNull(customerPinDevices.revokedAt)))
        if (removed[0]) {
          await writeAudit(tx, { actor: own, action: 'delete', entity: 'customer_pin', entityId: removed[0].id, after: { event: 'pin_removed' }, ...facts })
        }
        return removed.length > 0
      })
    },

    /** The PIN as the signed-in customer's "yes" to one estimate. */
    async checkForSigning(principal: Principal, pin: string, facts: RequestFacts): Promise<PinVerdict> {
      requireCustomer(principal)
      return attempt(principal, pin, facts, 'sign')
    },

    /** `POST /auth/customer/pin/sign-in` — device token **and** PIN. Every
     *  refusal but the lock answers the same 401, so the endpoint does not say
     *  whether a token is known, expired or revoked. */
    async signIn(input: { deviceToken: string; pin: string }, facts: RequestFacts) {
      const refuse = () => new AuthFailure('invalid_credentials', 'That PIN or device is not recognised. Sign in with a code.')
      const [device] = await withAuthPlane(db, (tx) =>
        tx
          .select({
            id: customerPinDevices.id,
            userId: customerPinDevices.userId,
            orgId: customerPinDevices.orgId,
            role: users.role,
            branchId: users.branchId,
            customerId: users.customerId,
          })
          .from(customerPinDevices)
          .innerJoin(users, and(eq(users.id, customerPinDevices.userId), eq(users.orgId, customerPinDevices.orgId)))
          .where(
            and(
              eq(customerPinDevices.tokenHash, sha256(input.deviceToken)),
              isNull(customerPinDevices.revokedAt),
              gt(customerPinDevices.expiresAt, new Date()),
              isNull(users.deletedAt),
            ),
          )
          .limit(1),
      )
      if (!device || device.role !== 'customer' || !device.customerId) {
        await verifyPassword(input.pin, null, config)
        throw refuse()
      }
      const owner: Principal = {
        userId: device.userId,
        orgId: device.orgId,
        branchId: device.branchId,
        role: 'customer',
        scope: 'self',
        customerId: device.customerId,
      }
      const verdict = await attempt(owner, input.pin, facts, 'sign_in')
      if (!verdict.ok) {
        if (verdict.reason === 'locked') throw new LockedOut(verdict.retryAfterSeconds)
        throw refuse()
      }
      await withTenant(db, ownPrincipal(owner), (tx) =>
        tx.update(customerPinDevices).set({ lastUsedAt: new Date() }).where(eq(customerPinDevices.id, device.id)),
      )
      /* The same door every verified sign-in goes through: account status,
       * expiry, tenant suspension and the device audit all apply. */
      return deps.service.startVerifiedSession({ userId: device.userId, orgId: device.orgId }, facts, 'pin')
    },
  }
}

export type CustomerPinService = ReturnType<typeof createCustomerPinService>
