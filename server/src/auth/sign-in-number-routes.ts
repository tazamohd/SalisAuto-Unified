/** A staff member's own phone sign-in number (`./sign-in-number.ts`).
 *
 *  All authenticated, and none names an account: the session says whose number
 *  it is. Every change refuses while the caller is impersonating (OC-07), for
 *  the reason `factor-routes.ts` gives: a way in that an operator added
 *  outlives the impersonation window. Refused before the body is read.
 *
 *  Refusals about what was typed are 400 rather than 401, like
 *  `change-password`: the session is fine, and a client must not take a
 *  mistyped password or code for the end of it. */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { signInNumberCodeRequest, signInNumberConfirmation, signInNumberRemoval } from '@salis/contract'
import { principalOf } from '../http/context'
import { assertNotImpersonating } from '../security/impersonation'
import type { AuthConfig } from './config'
import { ResendTooSoon, TransportUnavailable } from './otp'
import { authFailureReply, facts, parse, unavailable } from './routes'
import { SignInNumberRefused, type SignInNumberService } from './sign-in-number'

function handle(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof SignInNumberRefused) {
    return reply.code(error.status).send({
      error: {
        code: error.code,
        message: error.message,
        messages: error.messages,
        ...(error.field ? { field: error.field } : {}),
        requestId: request.id,
      },
    })
  }
  if (error instanceof ResendTooSoon) {
    reply.header('retry-after', String(error.retryAfterSeconds))
    return reply.code(429).send({ error: { code: 'rate_limited', message: error.message, requestId: request.id } })
  }
  if (error instanceof TransportUnavailable) return unavailable(reply, request, `${error.message} ${error.detail}`)
  return authFailureReply(reply, request, error)
}

export function registerSignInNumberRoutes(
  app: FastifyInstance,
  deps: { config: AuthConfig; signInNumber: SignInNumberService },
): void {
  const { config, signInNumber } = deps
  const limit = { config: { rateLimit: { max: config.LOGIN_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } } }

  app.get('/auth/sign-in-number', async (request, reply) => {
    try {
      return reply.code(200).send(await signInNumber.status(principalOf(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/sign-in-number/request-code', limit, async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const body = parse(signInNumberCodeRequest, request.body)
    try {
      return reply.code(202).send(await signInNumber.requestCode(principal, body))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/sign-in-number/confirm', limit, async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const body = parse(signInNumberConfirmation, request.body)
    try {
      return reply.code(200).send(await signInNumber.confirm(principal, body, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  /* A POST, not a DELETE: it carries the password, as `delete-account` does. */
  app.post('/auth/sign-in-number/remove', limit, async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const body = parse(signInNumberRemoval, request.body)
    try {
      await signInNumber.remove(principal, body.currentPassword, facts(request))
      return reply.code(204).send()
    } catch (error) {
      return handle(reply, request, error)
    }
  })
}
