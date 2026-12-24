/** WebAuthn / passkeys through `@simplewebauthn/server`.
 *
 *  - **Registration** is for a signed-in user adding a passkey to their own
 *    account. The challenge is stored server-side (`auth_challenges`) bound to
 *    that user, single-use, five minutes.
 *  - **Sign-in is username-less.** The options carry no `allowCredentials`, so
 *    the browser offers whatever passkeys it holds for this relying party and
 *    the API learns nothing about which accounts exist from the request. The
 *    assertion names its credential; the credential names its user.
 *  - **User verification is required at sign-in.** A passkey sign-in is a
 *    complete, phishing-resistant sign-in (something held + a biometric or
 *    PIN), which is why it does not then ask for a TOTP code.
 *  - The relying party (`WEBAUTHN_RP_ID`) and origin (`WEBAUTHN_ORIGIN`) must
 *    match exactly; the library checks both, plus the challenge, the signature
 *    and a non-regressing signature counter (a cloned authenticator).
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { authChallenges, webauthnCredentials } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import type { AuthConfig } from './config'
import { withAuthPlane } from './context'
import { ownPrincipal } from './mfa'
import { ProviderNotConfigured } from './providers'
import { AuthFailure, type AuthService, type RequestFacts } from './service'

export const WEBAUTHN_KEYS = ['WEBAUTHN_RP_ID', 'WEBAUTHN_ORIGIN'] as const
const CHALLENGE_TTL_MS = 5 * 60_000
/** `auth_challenges.purpose` for a customer's passkey signature on an
 *  estimate. Its own purpose, so a sign-in or punch challenge cannot sign. */
const ESTIMATE_SIGN_PURPOSE = 'estimate_passkey_sign'

export class PasskeyRefused extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PasskeyRefused'
  }
}

/** `userId`, when given, is part of the lookup: a challenge issued to someone
 *  else is not found, so it is not spent by a caller it was never meant for. */
async function takeChallenge(tx: Tx, id: string, purpose: string, userId?: string) {
  const [row] = await tx
    .select()
    .from(authChallenges)
    .where(
      and(
        eq(authChallenges.id, id),
        eq(authChallenges.purpose, purpose),
        userId === undefined ? undefined : eq(authChallenges.userId, userId),
      ),
    )
    .limit(1)
    .for('update')
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) return null
  /* Consumed before verification: a failed attempt spends the challenge too,
   * so one captured challenge is one try. */
  await tx.update(authChallenges).set({ usedAt: new Date() }).where(eq(authChallenges.id, row.id))
  return row
}

export function createWebAuthnService(deps: { db: Database; config: AuthConfig; service: AuthService }) {
  const { db, config } = deps
  const ready = () => {
    if (!config.webauthnConfigured) {
      throw new ProviderNotConfigured('webauthn', WEBAUTHN_KEYS, 'WebAuthn / biometric sign-in')
    }
  }
  const origins = () => config.WEBAUTHN_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)

  return {
    async registrationOptions(principal: Principal, account: { email: string; name: string }) {
      ready()
      const existing = await withTenant(db, ownPrincipal(principal), (tx) =>
        tx
          .select({ credentialId: webauthnCredentials.credentialId, transports: webauthnCredentials.transports })
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.userId, principal.userId), isNull(webauthnCredentials.deletedAt))),
      )
      const options = await generateRegistrationOptions({
        rpName: config.WEBAUTHN_RP_NAME,
        rpID: config.WEBAUTHN_RP_ID,
        userName: account.email,
        userDisplayName: account.name,
        userID: new TextEncoder().encode(principal.userId),
        attestationType: 'none',
        excludeCredentials: existing.map((c) => ({ id: c.credentialId, transports: c.transports })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
      })
      const challengeId = ulid()
      await withAuthPlane(db, (tx) =>
        tx.insert(authChallenges).values({
          id: challengeId,
          purpose: 'webauthn_register',
          userId: principal.userId,
          payload: { orgId: principal.orgId },
          challenge: options.challenge,
          expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
        }),
      )
      return { challengeId, options }
    },

    async register(
      principal: Principal,
      input: { challengeId: string; response: RegistrationResponseJSON; name?: string },
      facts: RequestFacts,
    ) {
      ready()
      const challenge = await withAuthPlane(db, (tx) => takeChallenge(tx, input.challengeId, 'webauthn_register', principal.userId))
      if (!challenge || challenge.userId !== principal.userId || challenge.payload.orgId !== principal.orgId) {
        throw new PasskeyRefused('That registration has expired. Start again.')
      }
      let verification: Awaited<ReturnType<typeof verifyRegistrationResponse>>
      try {
        verification = await verifyRegistrationResponse({
          response: input.response,
          expectedChallenge: challenge.challenge,
          expectedOrigin: origins(),
          expectedRPID: config.WEBAUTHN_RP_ID,
          requireUserVerification: false,
        })
      } catch (error) {
        throw new PasskeyRefused(`The passkey could not be verified: ${error instanceof Error ? error.message : 'invalid response'}`)
      }
      if (!verification.verified) throw new PasskeyRefused('The passkey could not be verified.')
      const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo
      const own = ownPrincipal(principal)
      const id = ulid()
      await withTenant(db, own, async (tx) => {
        await tx.insert(webauthnCredentials).values({
          id,
          orgId: principal.orgId,
          branchId: null,
          userId: principal.userId,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey).toString('base64url'),
          counter: credential.counter,
          transports: credential.transports ?? [],
          deviceType: credentialDeviceType,
          backedUp: credentialBackedUp,
          name: input.name?.slice(0, 80) ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        await writeAudit(tx, { actor: own, action: 'create', entity: 'webauthn_credential', entityId: id, after: { deviceType: credentialDeviceType }, ...facts })
      })
      return { id, deviceType: credentialDeviceType, backedUp: credentialBackedUp }
    },

    async authenticationOptions() {
      ready()
      const options = await generateAuthenticationOptions({ rpID: config.WEBAUTHN_RP_ID, userVerification: 'required' })
      const challengeId = ulid()
      await withAuthPlane(db, (tx) =>
        tx.insert(authChallenges).values({
          id: challengeId,
          purpose: 'webauthn_login',
          challenge: options.challenge,
          expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
        }),
      )
      return { challengeId, options }
    },

    async authenticate(input: { challengeId: string; response: AuthenticationResponseJSON }, facts: RequestFacts) {
      ready()
      const found = await withAuthPlane(db, async (tx) => {
        const challenge = await takeChallenge(tx, input.challengeId, 'webauthn_login')
        const [credential] = await tx
          .select()
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.credentialId, String(input.response?.id ?? '')), isNull(webauthnCredentials.deletedAt)))
          .limit(1)
        return { challenge, credential }
      })
      /* One message for every failure: which part failed is not the caller's
       * business, and distinguishing "unknown credential" enumerates them. */
      const refuse = () => new AuthFailure('invalid_credentials', 'That passkey could not be verified.')
      if (!found.challenge || !found.credential) throw refuse()
      const stored = found.credential

      let verification: Awaited<ReturnType<typeof verifyAuthenticationResponse>>
      try {
        verification = await verifyAuthenticationResponse({
          response: input.response,
          expectedChallenge: found.challenge.challenge,
          expectedOrigin: origins(),
          expectedRPID: config.WEBAUTHN_RP_ID,
          requireUserVerification: true,
          credential: {
            id: stored.credentialId,
            publicKey: new Uint8Array(Buffer.from(stored.publicKey, 'base64url')),
            counter: stored.counter,
            transports: stored.transports as never,
          },
        })
      } catch {
        throw refuse()
      }
      if (!verification.verified) throw refuse()

      await withAuthPlane(db, (tx) =>
        tx
          .update(webauthnCredentials)
          .set({ counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() })
          .where(eq(webauthnCredentials.id, stored.id)),
      )
      return deps.service.startVerifiedSession({ userId: stored.userId, orgId: stored.orgId }, facts, 'passkey')
    },

    /* The signed-in "device unlocked with its own biometric" check at punch.
     * Not a second sign-in: the assertion is verified against the caller's own
     * credential, user verification is required, and the result is the
     * credential id plus a `verified: true` — never a session and never any
     * biometric data. The challenge is bound to the caller so one user cannot
     * present another user's passkey. */
    async punchOptions(principal: Principal) {
      ready()
      const existing = await withTenant(db, ownPrincipal(principal), (tx) =>
        tx
          .select({ credentialId: webauthnCredentials.credentialId, transports: webauthnCredentials.transports })
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.userId, principal.userId), isNull(webauthnCredentials.deletedAt))),
      )
      if (existing.length === 0) throw new PasskeyRefused('No passkey is registered on this account.')
      const options = await generateAuthenticationOptions({
        rpID: config.WEBAUTHN_RP_ID,
        userVerification: 'required',
        allowCredentials: existing.map((c) => ({ id: c.credentialId, transports: c.transports })),
      })
      const challengeId = ulid()
      await withAuthPlane(db, (tx) =>
        tx.insert(authChallenges).values({
          id: challengeId,
          purpose: 'webauthn_punch',
          userId: principal.userId,
          payload: { orgId: principal.orgId },
          challenge: options.challenge,
          expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
        }),
      )
      return { challengeId, options }
    },

    async verifyPunch(
      principal: Principal,
      input: { challengeId: string; response: AuthenticationResponseJSON },
    ): Promise<{ verified: true; credentialId: string }> {
      ready()
      const found = await withAuthPlane(db, async (tx) => {
        const challenge = await takeChallenge(tx, input.challengeId, 'webauthn_punch')
        const [credential] = await tx
          .select()
          .from(webauthnCredentials)
          .where(
            and(
              eq(webauthnCredentials.credentialId, String(input.response?.id ?? '')),
              eq(webauthnCredentials.userId, principal.userId),
              isNull(webauthnCredentials.deletedAt),
            ),
          )
          .limit(1)
        return { challenge, credential }
      })
      const refuse = () => new PasskeyRefused('The device verification failed. Try again.')
      if (!found.challenge || found.challenge.userId !== principal.userId || !found.credential) throw refuse()
      const stored = found.credential

      let verification: Awaited<ReturnType<typeof verifyAuthenticationResponse>>
      try {
        verification = await verifyAuthenticationResponse({
          response: input.response,
          expectedChallenge: found.challenge.challenge,
          expectedOrigin: origins(),
          expectedRPID: config.WEBAUTHN_RP_ID,
          requireUserVerification: true,
          credential: {
            id: stored.credentialId,
            publicKey: new Uint8Array(Buffer.from(stored.publicKey, 'base64url')),
            counter: stored.counter,
            transports: stored.transports as never,
          },
        })
      } catch {
        throw refuse()
      }
      if (!verification.verified) throw refuse()

      await withAuthPlane(db, (tx) =>
        tx
          .update(webauthnCredentials)
          .set({ counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() })
          .where(eq(webauthnCredentials.id, stored.id)),
      )
      return { verified: true, credentialId: stored.credentialId }
    },

    /* A customer's signature on one estimate (owner request 2026-12-05) — an
     * alternative to the texted code, never a replacement for it. The
     * challenge is bound to the signed-in customer, to their own passkeys, and
     * to the estimate's id, version and total as the route read them; the
     * route re-checks version and total under a row lock before writing, so
     * an assertion made against one set of lines cannot sign an edited one.
     * Single use like every challenge here: a replayed assertion finds it
     * spent. Never a session, never biometric data. */
    async estimateSignOptions(
      principal: Principal,
      binding: { estimateId: string; version: number; totalHalalas: number },
    ) {
      ready()
      const existing = await withTenant(db, ownPrincipal(principal), (tx) =>
        tx
          .select({ credentialId: webauthnCredentials.credentialId, transports: webauthnCredentials.transports })
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.userId, principal.userId), isNull(webauthnCredentials.deletedAt))),
      )
      if (existing.length === 0) throw new PasskeyRefused('No passkey is registered on this account.')
      const options = await generateAuthenticationOptions({
        rpID: config.WEBAUTHN_RP_ID,
        userVerification: 'required',
        allowCredentials: existing.map((c) => ({ id: c.credentialId, transports: c.transports })),
      })
      const challengeId = ulid()
      await withAuthPlane(db, (tx) =>
        tx.insert(authChallenges).values({
          id: challengeId,
          purpose: ESTIMATE_SIGN_PURPOSE,
          userId: principal.userId,
          payload: { orgId: principal.orgId, ...binding },
          challenge: options.challenge,
          expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
        }),
      )
      return { challengeId, options }
    },

    async verifyEstimateSignature(
      principal: Principal,
      input: { challengeId: string; response: AuthenticationResponseJSON; estimateId: string },
    ): Promise<{ challengeId: string; credentialId: string; version: number; totalHalalas: number }> {
      ready()
      const found = await withAuthPlane(db, async (tx) => {
        const challenge = await takeChallenge(tx, input.challengeId, ESTIMATE_SIGN_PURPOSE, principal.userId)
        const [credential] = await tx
          .select()
          .from(webauthnCredentials)
          .where(
            and(
              eq(webauthnCredentials.credentialId, String(input.response?.id ?? '')),
              eq(webauthnCredentials.userId, principal.userId),
              isNull(webauthnCredentials.deletedAt),
            ),
          )
          .limit(1)
        return { challenge, credential }
      })
      /* One message for every failure, as at sign-in: which part did not match
       * (spent challenge, another estimate, another account's key) is not the
       * caller's business. */
      const refuse = () => new PasskeyRefused('The passkey signature could not be verified. Start again.')
      const challenge = found.challenge
      if (
        !challenge ||
        challenge.userId !== principal.userId ||
        challenge.payload.orgId !== principal.orgId ||
        challenge.payload.estimateId !== input.estimateId ||
        !found.credential
      ) {
        throw refuse()
      }
      const stored = found.credential
      let verification: Awaited<ReturnType<typeof verifyAuthenticationResponse>>
      try {
        verification = await verifyAuthenticationResponse({
          response: input.response,
          expectedChallenge: challenge.challenge,
          expectedOrigin: origins(),
          expectedRPID: config.WEBAUTHN_RP_ID,
          requireUserVerification: true,
          credential: {
            id: stored.credentialId,
            publicKey: new Uint8Array(Buffer.from(stored.publicKey, 'base64url')),
            counter: stored.counter,
            transports: stored.transports as never,
          },
        })
      } catch {
        throw refuse()
      }
      if (!verification.verified) throw refuse()
      await withAuthPlane(db, (tx) =>
        tx
          .update(webauthnCredentials)
          .set({ counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() })
          .where(eq(webauthnCredentials.id, stored.id)),
      )
      return {
        challengeId: challenge.id,
        credentialId: stored.credentialId,
        version: Number(challenge.payload.version),
        totalHalalas: Number(challenge.payload.totalHalalas),
      }
    },

    list(principal: Principal) {
      return withTenant(db, ownPrincipal(principal), async (tx) => {
        const rows = await tx
          .select()
          .from(webauthnCredentials)
          .where(and(eq(webauthnCredentials.userId, principal.userId), isNull(webauthnCredentials.deletedAt)))
          .orderBy(webauthnCredentials.createdAt)
        return rows.map((r) => ({
          id: r.id,
          name: r.name,
          deviceType: r.deviceType,
          backedUp: r.backedUp,
          createdAt: r.createdAt.toISOString(),
          lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
        }))
      })
    },

    async remove(principal: Principal, id: string, facts: RequestFacts): Promise<boolean> {
      const own = ownPrincipal(principal)
      return withTenant(db, own, async (tx) => {
        const removed = await tx
          .delete(webauthnCredentials)
          .where(and(eq(webauthnCredentials.id, id), eq(webauthnCredentials.userId, principal.userId)))
          .returning({ id: webauthnCredentials.id })
        if (removed.length) {
          await writeAudit(tx, { actor: own, action: 'delete', entity: 'webauthn_credential', entityId: id, ...facts })
        }
        return removed.length > 0
      })
    },
  }
}

export type WebAuthnService = ReturnType<typeof createWebAuthnService>
