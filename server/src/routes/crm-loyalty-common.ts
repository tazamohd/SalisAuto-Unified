/** Helpers shared by the CRM / loyalty routes (BLK-013 wave 2, pack AG):
 *  `loyalty.ts`, `referrals.ts`, `marketing-automation.ts`,
 *  `appointment-reminders.ts` and `chat.ts`.
 *
 *  Nothing here reads the database: each module's queries live in its own
 *  repository under `modules/`, which keeps its own `rows()` helper.
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeAny, output as ZodOutput } from 'zod'
import type { Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { STAFF_TOOL_ONLY } from '../http/refusals'
import { messagingStatus, type MessagingTransport, type MessagingUnavailable } from '../integrations/messaging'
import type { IntegrationConfig } from '../integrations/config'

/** Re-exported for the route files that already import it from here. */
export { driverErrorOf } from '../db/driver-error'

/** The driver returns bigint sums as strings and counts as numbers. */
export function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

/** Parses a body against a contract schema, answering 400 with the first
 *  issue — the same envelope every other bespoke route uses. */
export function parseBody<S extends ZodTypeAny>(schema: S, body: unknown, fallback: string): ZodOutput<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

/** Staff tools that sit on a module a portal login also holds `v` on
 *  (`appointments`): the grant exists so the customer portal's own booking
 *  list loads, never so a customer can read the workshop's reminder log.
 *  Refused as a permission question, before any row is looked at. */
export function requireStaff(principal: Principal): void {
  if (principal.scope === 'self') throw forbidden(STAFF_TOOL_ONLY)
}

/** The customer-portal reads: a `self`-scoped login reading its own rows.
 *  Staff roles hold `portalcustomer: v` to preview the portal, but they are
 *  not a customer and have no ledger or chat of their own to read here. */
export function requireCustomerPortal(principal: Principal): void {
  if (principal.scope !== 'self') {
    throw forbidden({
      en: 'This endpoint serves a signed-in customer their own records.',
      ar: 'هذه الصفحة تعرض للعميل سجلاته هو فقط.',
    })
  }
}

/** 503 with the messaging dependency named — the same envelope the campaign
 *  send and the OTP/OBD routes use. */
export function messagingUnavailable(reply: FastifyReply, request: FastifyRequest, error: MessagingUnavailable) {
  request.log.warn({ path: request.url, requires: error.requires }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

/** What the screens say about the transport: which one is wired, and what a
 *  live one would need. `mock` means every dispatch is simulated. */
export interface MessagingState {
  transport: string
  configured: boolean
  mock: boolean
  requires: readonly string[]
}

export function messagingState(config: IntegrationConfig, transport: MessagingTransport): MessagingState {
  const status = messagingStatus(config, transport)
  return {
    transport: transport.name,
    configured: status.configured,
    mock: transport.name === 'mock',
    requires: status.requires,
  }
}
