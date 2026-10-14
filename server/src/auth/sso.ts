/** Enterprise SSO over generic OpenID Connect — authorization code flow with
 *  PKCE (S256), `state` and `nonce`, per-organization identity providers.
 *
 *  The properties a reviewer should check:
 *
 *  - **The tenant is fixed at `start`, server-side.** The caller names an
 *    organization by slug; its IdP is resolved and the org id is stored with
 *    the state. The callback never takes an org from the request or from the
 *    token — so an IdP configured for org A can only ever sign someone into
 *    org A.
 *  - **No auto-provisioning, anywhere.** A verified identity signs into an
 *    account that already exists *in that organization* — matched by a linked
 *    `(issuer, sub)`, or on first use by verified email (then linked). No match
 *    is a refusal, never a new user and never a user in another tenant with
 *    the same address.
 *  - **The ID token is verified**: signature against the IdP's JWKS, `iss`,
 *    `aud`, expiry, and our `nonce`. `email_verified` must be true to match by
 *    email; `allowed_domains`, when set, gates the email's domain.
 *  - **`redirect_uri` is allow-listed** (`SSO_REDIRECT_URIS`), and the state is
 *    single-use and expires — an authorization code cannot be steered to a URL
 *    we did not name, nor a state replayed.
 *  - **A per-organization issuer cannot reach our network.** An org owner
 *    names the issuer, and its discovery document names the token and JWKS
 *    endpoints the server then calls. The issuer and every discovered
 *    endpoint must be https on a public address (`security/outbound-url.ts`),
 *    checked before each call, with redirects refused and the JWKS fetched
 *    through an agent that re-checks the address it dials. The deployment IdP
 *    (`SSO_ISSUER_URL`) is operator configuration, not tenant input, and may
 *    be an internal host.
 */
import { createHash, randomBytes } from 'node:crypto'
import { Agent as HttpsAgent } from 'node:https'
import { and, eq, isNull } from 'drizzle-orm'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { ulid } from 'ulid'
import type { Database } from '../db/client'
import { authChallenges, orgIdentityProviders, organizations, userIdentities, users } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import { assertPublicUrl, publicOnlyLookup, UnsafeOutboundUrl, type HostResolver } from '../security/outbound-url'
import { createSecretBox, type SecretBox } from '../security/secretbox'
import type { AuthConfig } from './config'
import { withAuthPlane } from './context'
import { ProviderNotConfigured } from './providers'
import type { AuthService, RequestFacts } from './service'

export const SSO_KEYS = ['SSO_ISSUER_URL', 'SSO_CLIENT_ID', 'SSO_CLIENT_SECRET', 'SSO_ORG_SLUG', 'SSO_REDIRECT_URIS'] as const

export class SsoRefused extends Error {
  readonly status: 400 | 401 | 403
  constructor(message: string, status: 400 | 401 | 403 = 400) {
    super(message)
    this.name = 'SsoRefused'
    this.status = status
  }
}

interface ResolvedIdp {
  orgId: string
  issuer: string
  clientId: string
  clientSecret: string
  scopes: string
  allowedDomains: string[]
  source: 'org' | 'deployment'
}

interface Discovery {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri: string
}

const b64url = (bytes: Buffer) => bytes.toString('base64url')
const sha256 = (value: string) => createHash('sha256').update(value).digest()

export function createSsoService(deps: {
  db: Database
  config: AuthConfig
  service: AuthService
  fetch?: typeof fetch
  /** Development/test only — see `SSO_ALLOW_PRIVATE_ISSUERS`. */
  allowPrivateIssuers?: boolean
  /** Injected in tests; defaults to the system resolver. */
  resolveHost?: HostResolver
}) {
  const { db, config } = deps
  const fetchImpl = deps.fetch ?? fetch
  /** Re-checks the dialled address on every JWKS connection (DNS rebinding). */
  const guardedAgent = new HttpsAgent({ lookup: publicOnlyLookup })
  /** Whether an IdP's URLs must pass the SSRF guard: tenant-configured ones
   *  do, the operator's deployment IdP does not. */
  const guarded = (source: ResolvedIdp['source']) => source === 'org' && !deps.allowPrivateIssuers
  async function assertSafe(url: string, what: string, source: ResolvedIdp['source']): Promise<void> {
    if (!guarded(source)) return
    try {
      await assertPublicUrl(url, { resolve: deps.resolveHost })
    } catch (error) {
      if (!(error instanceof UnsafeOutboundUrl)) throw error
      throw new SsoRefused(`The identity provider’s ${what} ${error.message}.`, 400)
    }
  }
  let box: SecretBox | null = null
  const sealer = (): SecretBox | null => {
    if (!config.encryptionConfigured) return null
    box ??= createSecretBox(config.AUTH_ENCRYPTION_KEY)
    return box
  }
  const discoveryCache = new Map<string, { at: number; doc: Discovery }>()
  const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

  const ready = () => {
    if (!config.ssoConfigured) {
      throw new ProviderNotConfigured(
        'sso',
        config.encryptionConfigured ? ['SSO_REDIRECT_URIS'] : [...SSO_KEYS, 'or AUTH_ENCRYPTION_KEY for per-organization IdPs'],
        'Enterprise SSO',
      )
    }
  }

  async function discover(issuer: string, source: ResolvedIdp['source']): Promise<Discovery> {
    /* Keyed by whether the guard applied, so a document fetched for the
     * operator's (unguarded) IdP is never served to an org naming the same
     * URL. */
    const cacheKey = `${guarded(source) ? 'guarded' : 'trusted'}|${issuer}`
    const cached = discoveryCache.get(cacheKey)
    if (cached && Date.now() - cached.at < 10 * 60_000) return cached.doc
    await assertSafe(issuer, 'issuer URL', source)
    let doc: Discovery
    try {
      const response = await fetchImpl(`${issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`, {
        signal: AbortSignal.timeout(10_000),
        /* A redirect would skip the address check above. */
        ...(guarded(source) ? { redirect: 'error' as const } : {}),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      doc = (await response.json()) as Discovery
    } catch (error) {
      throw new SsoRefused(`The identity provider could not be reached (${error instanceof Error ? error.message : 'error'}).`, 400)
    }
    /* OIDC Discovery §4.3: the document must name the issuer it was fetched
     * for, or a compromised or mistyped URL could pose as another IdP. */
    if (doc.issuer !== issuer) throw new SsoRefused('The identity provider’s discovery document names a different issuer.')
    /* Every endpoint the document names is called (or sent to the browser)
     * later, so each is held to the same rule as the issuer. */
    for (const [field, what] of [
      ['authorization_endpoint', 'authorization endpoint'],
      ['token_endpoint', 'token endpoint'],
      ['jwks_uri', 'JWKS URL'],
    ] as const) {
      if (typeof doc[field] !== 'string') throw new SsoRefused(`The identity provider’s discovery document names no ${what}.`)
      await assertSafe(doc[field], what, source)
    }
    discoveryCache.set(cacheKey, { at: Date.now(), doc })
    return doc
  }

  /** The IdP for an organization, by id — never by anything the callback
   *  request carries. */
  async function idpForOrg(orgId: string, orgSlug: string): Promise<ResolvedIdp | null> {
    const [row] = await withAuthPlane(db, (tx) =>
      tx
        .select()
        .from(orgIdentityProviders)
        .where(and(eq(orgIdentityProviders.orgId, orgId), eq(orgIdentityProviders.enabled, true), isNull(orgIdentityProviders.deletedAt)))
        .limit(1),
    )
    if (row) {
      const sealed = sealer()
      if (!sealed || !row.clientSecretSealed) return null
      return {
        orgId,
        issuer: row.issuer,
        clientId: row.clientId,
        clientSecret: sealed.open(row.clientSecretSealed),
        scopes: row.scopes,
        allowedDomains: row.allowedDomains,
        source: 'org',
      }
    }
    if (config.ssoEnvConfigured && orgSlug === config.SSO_ORG_SLUG) {
      return {
        orgId,
        issuer: config.SSO_ISSUER_URL,
        clientId: config.SSO_CLIENT_ID,
        clientSecret: config.SSO_CLIENT_SECRET,
        scopes: 'openid email profile',
        allowedDomains: [],
        source: 'deployment',
      }
    }
    return null
  }

  return {
    async start(input: { orgSlug: string; redirectUri: string }) {
      ready()
      if (!config.ssoRedirectUris.includes(input.redirectUri)) {
        throw new SsoRefused('That redirect URI is not registered for single sign-on.')
      }
      const [org] = await withAuthPlane(db, (tx) =>
        tx
          .select({ id: organizations.id, slug: organizations.slug, status: organizations.status })
          .from(organizations)
          .where(and(eq(organizations.slug, input.orgSlug), isNull(organizations.deletedAt)))
          .limit(1),
      )
      const idp = org && org.status === 'active' ? await idpForOrg(org.id, org.slug) : null
      if (!org || !idp) throw new SsoRefused('Single sign-on is not set up for that organization.')

      const discovery = await discover(idp.issuer, idp.source)
      const state = b64url(randomBytes(32))
      const nonce = b64url(randomBytes(16))
      const verifier = b64url(randomBytes(48))
      const sealed = sealer()
      await withAuthPlane(db, (tx) =>
        tx.insert(authChallenges).values({
          id: ulid(),
          purpose: 'sso',
          challenge: b64url(sha256(state)),
          payload: {
            orgId: org.id,
            nonce,
            redirectUri: input.redirectUri,
            /* Sealed when a key exists; otherwise kept as-is — it is useless
             * without the authorization code and the client secret, and dies
             * with the state in minutes. */
            verifier: sealed ? sealed.seal(verifier) : verifier,
            sealed: Boolean(sealed),
            orgSlug: org.slug,
          },
          expiresAt: new Date(Date.now() + config.SSO_STATE_TTL_MINUTES * 60_000),
        }),
      )
      const url = new URL(discovery.authorization_endpoint)
      url.search = new URLSearchParams({
        response_type: 'code',
        client_id: idp.clientId,
        redirect_uri: input.redirectUri,
        scope: idp.scopes,
        state,
        nonce,
        code_challenge: b64url(sha256(verifier)),
        code_challenge_method: 'S256',
      }).toString()
      return { redirectUrl: url.toString(), state }
    },

    async callback(input: { code: string; state: string }, facts: RequestFacts) {
      ready()
      const pending = await withAuthPlane(db, async (tx) => {
        const [row] = await tx
          .select()
          .from(authChallenges)
          .where(and(eq(authChallenges.purpose, 'sso'), eq(authChallenges.challenge, b64url(sha256(input.state)))))
          .limit(1)
          .for('update')
        if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) return null
        await tx.update(authChallenges).set({ usedAt: new Date() }).where(eq(authChallenges.id, row.id))
        return row
      })
      const payload = pending?.payload as
        | { orgId: string; nonce: string; redirectUri: string; verifier: string; sealed: boolean; orgSlug: string }
        | undefined
      if (!pending || !payload?.orgId) throw new SsoRefused('That sign-in link has expired or was already used. Start again.', 401)
      const idp = await idpForOrg(payload.orgId, payload.orgSlug)
      if (!idp) throw new SsoRefused('Single sign-on is no longer set up for that organization.')
      const discovery = await discover(idp.issuer, idp.source)
      const verifier = payload.sealed ? (sealer()?.open(payload.verifier) ?? '') : payload.verifier

      /* Re-checked at use: the discovery document is cached for minutes, and
       * the host's DNS may have moved since. */
      await assertSafe(discovery.token_endpoint, 'token endpoint', idp.source)
      let tokenBody: { id_token?: string }
      try {
        const response = await fetchImpl(discovery.token_endpoint, {
          method: 'POST',
          ...(guarded(idp.source) ? { redirect: 'error' as const } : {}),
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            accept: 'application/json',
            authorization: `Basic ${Buffer.from(`${encodeURIComponent(idp.clientId)}:${encodeURIComponent(idp.clientSecret)}`).toString('base64')}`,
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: input.code,
            redirect_uri: payload.redirectUri,
            code_verifier: verifier,
          }).toString(),
          signal: AbortSignal.timeout(10_000),
        })
        tokenBody = (await response.json()) as { id_token?: string }
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
      } catch {
        throw new SsoRefused('The identity provider refused the sign-in.', 401)
      }
      if (!tokenBody.id_token) throw new SsoRefused('The identity provider returned no ID token.', 401)

      const jwksKey = `${guarded(idp.source) ? 'guarded' : 'trusted'}|${discovery.jwks_uri}`
      let jwks = jwksCache.get(jwksKey)
      if (!jwks) {
        /* jose fetches with node:https and does not follow redirects; the
         * guarded agent refuses a private address at connect time. */
        jwks = createRemoteJWKSet(new URL(discovery.jwks_uri), guarded(idp.source) ? { agent: guardedAgent } : {})
        jwksCache.set(jwksKey, jwks)
      }
      let claims: Record<string, unknown>
      try {
        const verified = await jwtVerify(tokenBody.id_token, jwks, { issuer: idp.issuer, audience: idp.clientId })
        claims = verified.payload as Record<string, unknown>
      } catch {
        throw new SsoRefused('The identity provider’s ID token did not verify.', 401)
      }
      if (claims.nonce !== payload.nonce) throw new SsoRefused('The ID token was not issued for this sign-in.', 401)
      const subject = typeof claims.sub === 'string' ? claims.sub : null
      if (!subject) throw new SsoRefused('The ID token names no subject.', 401)
      const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : null
      const emailVerified = claims.email_verified === true || claims.email_verified === 'true'

      if (idp.allowedDomains.length && (!email || !idp.allowedDomains.includes(email.split('@')[1] ?? ''))) {
        throw new SsoRefused('That account’s domain is not allowed to sign in to this organization.', 403)
      }

      /* Everything below is scoped to the organization the state named. */
      const orgId = payload.orgId
      const userId = await withAuthPlane(db, async (tx) => {
        const [linked] = await tx
          .select({ userId: userIdentities.userId })
          .from(userIdentities)
          .where(and(eq(userIdentities.orgId, orgId), eq(userIdentities.issuer, idp.issuer), eq(userIdentities.subject, subject)))
          .limit(1)
        if (linked) return linked.userId
        if (!email || !emailVerified) return null
        const matches = await tx
          .select({ id: users.id, branchId: users.branchId })
          .from(users)
          .where(and(eq(users.orgId, orgId), eq(users.email, email), isNull(users.deletedAt)))
        if (matches.length !== 1 || !matches[0]) return null
        await tx.insert(userIdentities).values({
          id: ulid(),
          orgId,
          branchId: null,
          userId: matches[0].id,
          issuer: idp.issuer,
          subject,
          createdBy: matches[0].id,
          updatedBy: matches[0].id,
        })
        return matches[0].id
      })
      if (!userId) {
        throw new SsoRefused(
          'No account in this organization matches that identity. Single sign-on does not create accounts — ask an administrator to invite you.',
          403,
        )
      }
      return deps.service.startVerifiedSession({ userId, orgId }, facts, 'sso')
    },

    /* ------------------------------------------------ administration */

    async getOrgIdp(principal: Principal) {
      const [row] = await withTenant(db, principal, (tx) =>
        tx
          .select()
          .from(orgIdentityProviders)
          .where(and(eq(orgIdentityProviders.orgId, principal.orgId), isNull(orgIdentityProviders.deletedAt)))
          .limit(1),
      )
      if (!row) return null
      return {
        issuer: row.issuer,
        clientId: row.clientId,
        /* Never returned — only whether one is stored. */
        hasClientSecret: Boolean(row.clientSecretSealed),
        allowedDomains: row.allowedDomains,
        scopes: row.scopes,
        enabled: row.enabled,
      }
    },

    async putOrgIdp(
      principal: Principal,
      input: { issuer: string; clientId: string; clientSecret?: string; allowedDomains: string[]; enabled: boolean; scopes?: string },
      facts: RequestFacts,
    ) {
      const sealed = sealer()
      if (!sealed) {
        throw new ProviderNotConfigured('sso', ['AUTH_ENCRYPTION_KEY'], 'Per-organization SSO')
      }
      /* Verified before it is saved: a mistyped issuer is caught here rather
       * than at the first employee's failed sign-in. */
      await discover(input.issuer, 'org')
      await withTenant(db, principal, async (tx) => {
        const [existing] = await tx
          .select()
          .from(orgIdentityProviders)
          .where(eq(orgIdentityProviders.orgId, principal.orgId))
          .limit(1)
          .for('update')
        const values = {
          issuer: input.issuer,
          clientId: input.clientId,
          allowedDomains: input.allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean),
          enabled: input.enabled,
          scopes: input.scopes ?? 'openid email profile',
          updatedBy: principal.userId,
          ...(input.clientSecret ? { clientSecretSealed: sealed.seal(input.clientSecret) } : {}),
          deletedAt: null,
        }
        if (existing) {
          await tx.update(orgIdentityProviders).set(values).where(eq(orgIdentityProviders.id, existing.id))
        } else {
          if (!input.clientSecret) throw new SsoRefused('A client secret is required when first configuring SSO.')
          await tx.insert(orgIdentityProviders).values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: null,
            createdBy: principal.userId,
            ...values,
          })
        }
        await writeAudit(tx, {
          actor: principal,
          action: existing ? 'update' : 'create',
          entity: 'org_identity_provider',
          entityId: principal.orgId,
          after: { issuer: input.issuer, clientId: input.clientId, enabled: input.enabled, secretChanged: Boolean(input.clientSecret) },
          ...facts,
        })
      })
      return this.getOrgIdp(principal)
    },

    async deleteOrgIdp(principal: Principal, facts: RequestFacts): Promise<boolean> {
      return withTenant(db, principal, async (tx) => {
        const removed = await tx
          .delete(orgIdentityProviders)
          .where(eq(orgIdentityProviders.orgId, principal.orgId))
          .returning({ id: orgIdentityProviders.id })
        if (removed.length) {
          await writeAudit(tx, { actor: principal, action: 'delete', entity: 'org_identity_provider', entityId: principal.orgId, ...facts })
        }
        return removed.length > 0
      })
    },
  }
}

export type SsoService = ReturnType<typeof createSsoService>
