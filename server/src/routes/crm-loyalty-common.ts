/** Helpers shared by the CRM / loyalty routes (BLK-013 wave 2, pack AG):
 *  `loyalty.ts`, `referrals.ts`, `marketing-automation.ts`,
 *  `appointment-reminders.ts` and `chat.ts`.
 */
import type { SQL } from 'drizzle-orm'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeAny, output as ZodOutput } from 'zod'
import type { Principal, Tx } from '../db/tenant'
import { ApiError, badRequest, conflict, forbidden } from '../http/errors'
import { messagingStatus, type MessagingTransport, type MessagingUnavailable } from '../integrations/messaging'
import type { IntegrationConfig } from '../integrations/config'

export async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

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
  if (principal.scope === 'self') throw forbidden('This is a workshop staff tool.')
}

/** The customer-portal reads: a `self`-scoped login reading its own rows.
 *  Staff roles hold `portalcustomer: v` to preview the portal, but they are
 *  not a customer and have no ledger or chat of their own to read here. */
export function requireCustomerPortal(principal: Principal): void {
  if (principal.scope !== 'self') {
    throw forbidden('This endpoint serves a signed-in customer their own records.')
  }
}

interface DriverError {
  code?: string
  constraint_name?: string
  constraint?: string
  message?: string
}

export function driverErrorOf(error: unknown): DriverError | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const code = (current as DriverError).code
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return current as DriverError
    current = (current as { cause?: unknown }).cause
  }
  return undefined
}

function constraintOf(driver: DriverError): string {
  return driver.constraint_name ?? driver.constraint ?? ''
}

/** Translates the ledger's own database guards into the answers the route
 *  gives when it catches the same case first. The route checks under the
 *  customer lock before inserting; these only fire for a write that raced
 *  past that check, and they answer the same thing rather than a 500. */
export function ledgerError(error: unknown): unknown {
  if (error instanceof ApiError) return error
  const driver = driverErrorOf(error)
  if (!driver) return error
  const name = constraintOf(driver)
  if (driver.code === '23514' && name === 'loyalty_entries_balance_non_negative') {
    return conflict('That would leave the customer with a negative points balance.')
  }
  if (driver.code === '23514' && name === 'loyalty_entries_reversal_of_reversal') {
    return conflict('A reversal cannot itself be reversed.')
  }
  if (driver.code === '23505' && name === 'loyalty_entries_reverses_idx') {
    return conflict('That entry has already been reversed.')
  }
  if (driver.code === '23505' && name === 'loyalty_entries_org_invoice_idx') {
    return conflict('That invoice has already earned points.')
  }
  return error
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
