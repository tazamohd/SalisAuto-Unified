/** `/platform/impersonation/*` and the one control inside an impersonated
 *  session (OC-07, N40).
 *
 *      POST   /platform/impersonation        begin acting as a tenant user
 *      GET    /platform/impersonation        the record, most recent first
 *      DELETE /platform/impersonation/:id    end one, from the console
 *      POST   /auth/impersonation/end        end this one, from the banner
 *
 *  **Who.** `requireImpersonationOperator` (`../security/impersonation.ts`) —
 *  scope `platform` AND the `impersonation` module grant — before any database
 *  access, on the three `/platform` routes. Today that is exactly
 *  `superadmin`. It is pointedly *not* `requirePlatformOperator`: the design
 *  matrix also gives `owner` and `test` the `superadmin` module, and gating on
 *  that would let a tenant owner act as any of their own staff.
 *
 *  **Why the fourth route is not under `/platform`.** The banner's one-click
 *  end runs inside the impersonated session, whose principal carries the
 *  *subject's* role and scope — it could never satisfy the operator guard, and
 *  it should not have to. It is gated by identity instead: the session's token
 *  names the impersonation it is running under, and `p_subject_end` (0112) lets
 *  that session close that row and nothing else. So the control works for the
 *  person being impersonated as well as for the operator, which is the point
 *  of a visible banner — the tenant can stop it without finding somebody.
 *
 *  **Not a CollectionDef/writer**, for the reasons `routes/platform.ts` gives
 *  for itself: the generic router gates on the module alone (so `owner` and
 *  `test` would pass), assumes a tenant-owned table reachable from the
 *  tenant's own scope, and offers an `e` verb this entity does not have — an
 *  impersonation is started and ended, never edited.
 *
 *  **Money:** none.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { impersonationStart, ulid as ulidSchema } from '@salis/contract'
import type { Database } from '../db/client'
import { badRequest, forbidden, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireImpersonationOperator } from '../security/impersonation'
import { ImpersonationRefused, type AuthService, type RequestFacts } from '../auth/service'
import type { AuthConfig } from '../auth/config'
import { presentUser } from '../auth/routes'
import { refreshCookie, secureFor } from '../auth/cookies'

export interface ImpersonationRouteDeps {
  db: Database
  service: AuthService
  config: AuthConfig
  /** `NODE_ENV === 'production'`: the refresh cookie is then `Secure` even on
   *  a loopback host. Same flag `registerAuthRoutes` takes, and for the same
   *  reason — this route issues a token pair, so it has to set the cookie the
   *  same way login does or the console would be handed a session the refresh
   *  path cannot renew. */
  production: boolean
}

/** `activeOnly` is parsed explicitly rather than with `z.coerce.boolean()`
 *  (reviewer finding on #154): coercion applies JavaScript truthiness, so the
 *  ordinary query string `activeOnly=false` is a non-empty string and becomes
 *  **true** — a client asking for the whole history was silently handed only
 *  the live rows. The accepted spellings are the ones a URL actually carries. */
const queryBoolean = z
  .enum(['true', 'false', '1', '0', ''])
  .transform((value) => value === 'true' || value === '1')

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  subjectUserId: ulidSchema.optional(),
  activeOnly: queryBoolean.optional(),
})

/** Each refusal gets the status that describes it, rather than one 400 for
 *  the lot: a target that does not exist is a 404, a target somebody is
 *  already acting as is a 409 (the state of another record is what refused
 *  it), and a target that may not be impersonated at all is a 403. */
function statusFor(code: ImpersonationRefused['code']): number {
  switch (code) {
    case 'not_found':
      return 404
    case 'already_active':
      return 409
    case 'self':
    case 'platform_operator':
      return 403
    case 'inactive':
    case 'expired':
    case 'organization_suspended':
    case 'other_tenant':
    case 'window_too_long':
      return 422
  }
}

function errorCodeFor(status: number): string {
  if (status === 404) return 'not_found'
  if (status === 409) return 'conflict'
  if (status === 403) return 'forbidden'
  return 'rule_violated'
}

export function registerImpersonationRoutes(
  app: FastifyInstance,
  deps: ImpersonationRouteDeps,
): void {
  const { service, config, production } = deps
  const cookieMode = config.AUTH_REFRESH_TRANSPORT === 'cookie'

  const facts = (request: Parameters<typeof metaOf>[0]): RequestFacts => {
    const meta = metaOf(request)
    return { ip: meta.ip, userAgent: meta.userAgent, requestId: meta.requestId }
  }

  app.post('/platform/impersonation', async (request, reply) => {
    const principal = principalOf(request)
    requireImpersonationOperator(principal, 'c')
    const parsed = impersonationStart.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid impersonation request.', issue?.path.join('.') || undefined)
    }

    let started
    try {
      started = await service.startImpersonation(principal, parsed.data, facts(request))
    } catch (error) {
      if (error instanceof ImpersonationRefused) {
        const status = statusFor(error.code)
        return reply.code(status).send({
          error: { code: errorCodeFor(status), message: error.message, requestId: request.id },
        })
      }
      throw error
    }

    /* The impersonated session's tokens go to the **operator**, who is the one
     * holding this response — the subject is not party to the exchange and
     * never sees them. In cookie mode the refresh token moves into the cookie
     * exactly as login's does, so the console's own session is replaced by the
     * impersonated one on the same browser; ending the impersonation sends the
     * operator back through login, which is the honest consequence of there
     * being one cookie and the alternative being two live refresh tokens with
     * different authorities. */
    const body = {
      accessToken: started.tokens.accessToken,
      ...(cookieMode ? {} : { refreshToken: started.tokens.refreshToken }),
      expiresIn: started.tokens.expiresIn,
      tokenType: started.tokens.tokenType,
      user: presentUser(started.user),
      impersonation: started.impersonation,
    }
    if (cookieMode) {
      reply.header(
        'set-cookie',
        refreshCookie({
          value: started.tokens.refreshToken,
          maxAgeSeconds: config.refreshTokenTtlSeconds,
          path: config.AUTH_REFRESH_COOKIE_PATH,
          secure: secureFor(request, production),
        }),
      )
    }
    return reply.code(201).send(body)
  })

  app.get('/platform/impersonation', async (request) => {
    const principal = principalOf(request)
    requireImpersonationOperator(principal, 'v')
    const parsed = listQuery.safeParse(request.query ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.') || undefined)
    }
    return { rows: await service.listImpersonations(principal, parsed.data) }
  })

  app.delete('/platform/impersonation/:id', async (request, reply) => {
    const principal = principalOf(request)
    requireImpersonationOperator(principal, 'd')
    const { id } = request.params as { id: string }
    const ended = await service.endImpersonation(principal, id, facts(request))
    /* 404 for an id that names nothing *and* for one already ended. The second
     * is not strictly absent, but reporting the difference would tell a caller
     * which ids exist, and the only action either answer supports is the same:
     * the impersonation is not running. */
    if (!ended) throw notFound('Impersonation')
    reply.code(204)
    return null
  })

  /** The banner's control. No module grant is checked, and none would be
   *  right: the authority is the token's own impersonation claim, and the row
   *  it may close is fixed by `p_subject_end` to the one naming this user as
   *  its subject.
   *
   *  A session that is not impersonating gets a 403 rather than a quiet 204:
   *  a client calling this without an impersonation has misunderstood its own
   *  state, and answering "done" would confirm the misunderstanding. */
  app.post('/auth/impersonation/end', async (request, reply) => {
    const principal = principalOf(request)
    const active = principal.impersonation
    if (!active) throw forbidden({
      en: 'This session is not acting as another user.',
      ar: 'هذه الجلسة لا تعمل بهوية مستخدم آخر.',
    })
    /* The id comes from the signed claim, never from the body: an impersonated
     * session may end its own impersonation and no other, which is what the
     * claim says and what `p_subject_end` enforces underneath it.
     *
     * 204 whether or not a row moved. The window can close, or the operator
     * can end it from the console, between this session rendering the banner
     * and somebody pressing the button — and the impersonation is over in
     * every one of those cases, which is exactly what the caller asked for. */
    await service.endImpersonation(principal, active.id, facts(request))
    reply.code(204)
    return null
  })
}
