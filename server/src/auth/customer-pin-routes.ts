/** The signed-in customer's PIN management (`./customer-pin.ts`).
 *
 *  All authenticated: the session says whose PIN it is, and the body never
 *  names an account. PIN sign-in, which runs before a session exists, is in
 *  `routes.ts` beside the other sign-ins, so it shares their refresh-token
 *  transport. Every change needs a fresh code bound to this account
 *  (`request-otp` first), except removal, which only takes a capability away.
 *
 *  Each change refuses while the caller is impersonating (OC-07), for the
 *  reason `factor-routes.ts` gives: a credential an operator set outlives the
 *  impersonation window.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { customerPinSetBody, customerPinTrustBody } from '@salis/contract'
import { principalOf } from '../http/context'
import { assertNotImpersonating } from '../security/impersonation'
import type { AuthConfig } from './config'
import { PinRefused, type CustomerPinService } from './customer-pin'
import { ResendTooSoon, TransportUnavailable } from './otp'
import { facts, parse, unavailable } from './routes'

const STATUS: Record<PinRefused['code'], { status: number; code: string }> = {
  not_customer: { status: 403, code: 'forbidden' },
  no_pin: { status: 409, code: 'conflict' },
  reset_required: { status: 409, code: 'conflict' },
  no_phone: { status: 400, code: 'bad_request' },
  code_rejected: { status: 401, code: 'unauthenticated' },
  trivial_pin: { status: 400, code: 'bad_request' },
}

/** The shared envelope for a `PinRefused`, also used by the passkey
 *  enrolment route that consumes the same code. */
export function pinRefusalReply(reply: FastifyReply, request: FastifyRequest, error: PinRefused) {
  const mapped = STATUS[error.code]
  return reply.code(mapped.status).send({
    error: {
      code: mapped.code,
      message: error.message,
      ...(error.messages ? { messages: error.messages } : {}),
      requestId: request.id,
    },
  })
}

function handle(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof PinRefused) return pinRefusalReply(reply, request, error)
  if (error instanceof ResendTooSoon) {
    reply.header('retry-after', String(error.retryAfterSeconds))
    return reply.code(429).send({ error: { code: 'rate_limited', message: error.message, requestId: request.id } })
  }
  if (error instanceof TransportUnavailable) return unavailable(reply, request, `${error.message} ${error.detail}`)
  throw error
}

export function registerCustomerPinRoutes(
  app: FastifyInstance,
  deps: { config: AuthConfig; customerPin: CustomerPinService },
): void {
  const { config, customerPin } = deps
  const limit = { config: { rateLimit: { max: config.LOGIN_RATE_LIMIT_PER_MINUTE, timeWindow: '1 minute' } } }

  app.get('/auth/customer/pin', async (request, reply) => {
    try {
      return reply.code(200).send(await customerPin.status(principalOf(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/customer/pin/request-otp', limit, async (request, reply) => {
    try {
      return reply.code(202).send(await customerPin.requestCode(principalOf(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.put('/auth/customer/pin', limit, async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const body = parse(customerPinSetBody, request.body)
    try {
      return reply.code(200).send(await customerPin.set(principal, body, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.post('/auth/customer/pin/devices', limit, async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const body = parse(customerPinTrustBody, request.body)
    try {
      return reply.code(201).send(await customerPin.trustDevice(principal, body, facts(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.get('/auth/customer/pin/devices', async (request, reply) => {
    try {
      return reply.code(200).send(await customerPin.listDevices(principalOf(request)))
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.delete('/auth/customer/pin/devices/:id', async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    const { id } = request.params as { id: string }
    try {
      /* Not this account's, already revoked, or unknown: one 404 for all. */
      const revoked = /^[0-9A-HJKMNP-TV-Z]{26}$/.test(id) && (await customerPin.revokeDevice(principal, id, facts(request)))
      if (!revoked) {
        return reply.code(404).send({ error: { code: 'not_found', message: 'No such trusted device.', requestId: request.id } })
      }
      return reply.code(204).send()
    } catch (error) {
      return handle(reply, request, error)
    }
  })

  app.delete('/auth/customer/pin', async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'credentials')
    try {
      const removed = await customerPin.remove(principal, facts(request))
      if (!removed) {
        return reply.code(404).send({ error: { code: 'not_found', message: 'No PIN is set.', requestId: request.id } })
      }
      return reply.code(204).send()
    } catch (error) {
      return handle(reply, request, error)
    }
  })
}
