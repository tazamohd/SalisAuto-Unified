/** TOTP two-factor authentication: enrolment, confirmation, recovery codes,
 *  and redeeming the MFA ticket `login` hands out.
 *
 *  - The shared secret is sealed with `AUTH_ENCRYPTION_KEY`; without the key
 *    TOTP is unconfigured and every route answers 503 — a second factor whose
 *    secret sits in clear next to the password hash is not a second factor.
 *  - Enrolment is two steps. `enrol` stores a *pending* secret; only a correct
 *    code from the authenticator app (`confirm`) turns 2FA on, so nobody locks
 *    themselves out by scanning nothing.
 *  - A code is good once: the accepted 30-second step is recorded and that
 *    step or an earlier one is refused, under a row lock, so two requests
 *    racing with one observed code cannot both win.
 *  - Recovery codes are hashed, single-use, and shown exactly once.
 *
 *  Self-service rows are read and written under an own-scope principal, so
 *  `user_mfa`'s `r_own` policy confines them to the caller at the database.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { userMfa } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import { createSecretBox, type SecretBox } from '../security/secretbox'
import type { AuthConfig } from './config'
import { sessionPrincipal, withAuthPlane } from './context'
import { ProviderNotConfigured } from './providers'
import { AuthFailure, type AuthService, type LoginThrottle, type RequestFacts } from './service'
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  matchTotp,
  otpauthUri,
} from './totp'
import type { TokenSigner } from './tokens'

export const TOTP_KEYS = ['AUTH_ENCRYPTION_KEY'] as const

export class MfaRefused extends Error {
  readonly code: 'already_enabled' | 'not_pending' | 'not_enabled' | 'wrong_code'
  constructor(code: MfaRefused['code'], message: string) {
    super(message)
    this.name = 'MfaRefused'
    this.code = code
  }
}

export interface MfaDeps {
  db: Database
  config: AuthConfig
  signer: TokenSigner
  service: AuthService
  throttle: LoginThrottle
}

/** The caller as an own-scope principal: `r_own` then limits every read and
 *  write on `user_mfa` to their own row. */
export function ownPrincipal(principal: Principal): Principal {
  return sessionPrincipal({
    userId: principal.userId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    role: principal.role,
    customerId: principal.customerId ?? null,
  })
}

export function createMfaService(deps: MfaDeps) {
  const { db, config } = deps
  let box: SecretBox | null = null
  const sealer = (): SecretBox => {
    if (!config.totpConfigured) {
      throw new ProviderNotConfigured('totp', TOTP_KEYS, 'TOTP two-factor authentication')
    }
    box ??= createSecretBox(config.AUTH_ENCRYPTION_KEY)
    return box
  }

  async function rowFor(tx: Tx, principal: Principal, lock = false) {
    const base = tx
      .select()
      .from(userMfa)
      .where(and(eq(userMfa.userId, principal.userId), eq(userMfa.orgId, principal.orgId), isNull(userMfa.deletedAt)))
      .limit(1)
    const [row] = lock ? await base.for('update') : await base
    return row
  }

  /** Checks a TOTP code or a recovery code against a locked, confirmed row
   *  and consumes it. Returns the method that matched, or null. */
  async function consume(tx: Tx, row: typeof userMfa.$inferSelect, code: string): Promise<'totp' | 'recovery_code' | null> {
    const trimmed = code.trim()
    if (/^\d{6}$/.test(trimmed)) {
      if (!row.totpSecretSealed) return null
      const step = matchTotp(sealer().open(row.totpSecretSealed), trimmed, { lastUsedStep: row.lastUsedStep })
      if (step === null) return null
      await tx.update(userMfa).set({ lastUsedStep: step }).where(eq(userMfa.id, row.id))
      return 'totp'
    }
    const digest = hashRecoveryCode(trimmed)
    if (!row.recoveryCodeHashes.includes(digest)) return null
    await tx
      .update(userMfa)
      .set({ recoveryCodeHashes: row.recoveryCodeHashes.filter((h) => h !== digest) })
      .where(eq(userMfa.id, row.id))
    return 'recovery_code'
  }

  return {
    status(principal: Principal) {
      return withTenant(db, ownPrincipal(principal), async (tx) => {
        const row = await rowFor(tx, principal)
        return {
          configured: config.totpConfigured,
          enabled: Boolean(row?.totpConfirmedAt),
          pending: Boolean(row && !row.totpConfirmedAt),
          recoveryCodesLeft: row?.totpConfirmedAt ? row.recoveryCodeHashes.length : 0,
        }
      })
    },

    /** Step 1: a fresh secret, stored pending, returned once for the QR code. */
    async enrol(principal: Principal, account: string, facts: RequestFacts) {
      const sealed = sealer()
      const secret = generateTotpSecret()
      const own = ownPrincipal(principal)
      await withTenant(db, own, async (tx) => {
        const existing = await rowFor(tx, principal, true)
        if (existing?.totpConfirmedAt) {
          throw new MfaRefused('already_enabled', 'Two-factor authentication is already on. Turn it off first to enrol a new device.')
        }
        if (existing) {
          await tx
            .update(userMfa)
            .set({ totpSecretSealed: sealed.seal(secret), lastUsedStep: null, recoveryCodeHashes: [], updatedBy: principal.userId })
            .where(eq(userMfa.id, existing.id))
        } else {
          await tx.insert(userMfa).values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: null,
            userId: principal.userId,
            totpSecretSealed: sealed.seal(secret),
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
        }
        await writeAudit(tx, { actor: own, action: 'create', entity: 'user_mfa', entityId: principal.userId, after: { event: 'totp_enrol_started' }, ...facts })
      })
      return { secret, otpauthUri: otpauthUri({ secret, account, issuer: config.WEBAUTHN_RP_NAME }) }
    },

    /** Step 2: the first correct code turns 2FA on and yields the recovery
     *  codes — the only time they are ever shown. */
    async confirm(principal: Principal, code: string, facts: RequestFacts) {
      const sealed = sealer()
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const row = await rowFor(tx, principal, true)
        if (!row?.totpSecretSealed || row.totpConfirmedAt) {
          throw new MfaRefused('not_pending', 'There is no enrolment waiting for a code. Start again.')
        }
        const step = matchTotp(sealed.open(row.totpSecretSealed), code.trim())
        if (step === null) throw new MfaRefused('wrong_code', 'That code is not correct. Check the time on your phone and try again.')
        const recoveryCodes = generateRecoveryCodes()
        await tx
          .update(userMfa)
          .set({
            totpConfirmedAt: new Date(),
            lastUsedStep: step,
            recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
            updatedBy: principal.userId,
          })
          .where(eq(userMfa.id, row.id))
        await writeAudit(tx, { actor: own, action: 'update', entity: 'user_mfa', entityId: principal.userId, after: { event: 'totp_enabled' }, ...facts })
        return { recoveryCodes }
      })
    },

    /** Turning 2FA off takes a current code (or a recovery code): a stolen
     *  access token alone must not be able to strip the second factor. */
    async disable(principal: Principal, code: string, facts: RequestFacts) {
      sealer()
      const own = ownPrincipal(principal)
      await withTenant(db, own, async (tx) => {
        const row = await rowFor(tx, principal, true)
        if (!row?.totpConfirmedAt) throw new MfaRefused('not_enabled', 'Two-factor authentication is not on.')
        if (!(await consume(tx, row, code))) throw new MfaRefused('wrong_code', 'That code is not correct.')
        await tx.delete(userMfa).where(eq(userMfa.id, row.id))
        await writeAudit(tx, { actor: own, action: 'delete', entity: 'user_mfa', entityId: principal.userId, after: { event: 'totp_disabled' }, ...facts })
      })
    },

    async regenerateRecoveryCodes(principal: Principal, code: string, facts: RequestFacts) {
      sealer()
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const row = await rowFor(tx, principal, true)
        if (!row?.totpConfirmedAt) throw new MfaRefused('not_enabled', 'Two-factor authentication is not on.')
        if ((await consume(tx, row, code)) !== 'totp') {
          throw new MfaRefused('wrong_code', 'Enter a current code from your authenticator app.')
        }
        const recoveryCodes = generateRecoveryCodes()
        await tx.update(userMfa).set({ recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode) }).where(eq(userMfa.id, row.id))
        await writeAudit(tx, { actor: own, action: 'update', entity: 'user_mfa', entityId: principal.userId, after: { event: 'recovery_codes_regenerated' }, ...facts })
        return { recoveryCodes }
      })
    },

    /** `POST /auth/2fa/verify`: the ticket from `login` plus a code → a
     *  session. Throttled per user on top of the per-route rate limit, so the
     *  ticket's five minutes are not a million guesses. */
    async redeem(input: { mfaToken: string; code: string }, facts: RequestFacts) {
      sealer()
      const ticket = await deps.signer.verifyMfaTicket(input.mfaToken)
      if (!ticket) throw new AuthFailure('session_invalid', 'That sign-in has expired. Enter your password again.')
      /* Namespaced so it never shares a budget with the password counter for
       * an email address. Reserved before the code is checked, like a
       * password attempt, so a parallel burst cannot outrun the lock. */
      const keys = { account: `mfa|${ticket.userId}` }
      await deps.throttle.reserve(keys)
      const method = await withAuthPlane(db, async (tx) => {
        const [row] = await tx
          .select()
          .from(userMfa)
          .where(and(eq(userMfa.userId, ticket.userId), eq(userMfa.orgId, ticket.orgId), isNull(userMfa.deletedAt)))
          .limit(1)
          .for('update')
        if (!row?.totpConfirmedAt) return null
        return consume(tx, row, input.code)
      })
      if (!method) throw new AuthFailure('invalid_credentials', 'That code is not correct.')
      await deps.throttle.succeed(keys)
      return deps.service.startVerifiedSession(ticket, facts, method)
    },
  }
}

export type MfaService = ReturnType<typeof createMfaService>
