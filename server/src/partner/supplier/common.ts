/** Shared plumbing for the supplier portal's routes.
 *
 *  Every route here is the same five steps the architecture recipe gives
 *  (`docs/partner-portals/ARCHITECTURE.md` 4): the user role's module grant,
 *  `withPartner` (active member, second factor, the GUC), the partner KIND,
 *  the member's own partner-role grant, and RLS for the rows. `supplierRoute`
 *  runs the first four so no handler can forget one; the fifth is the policy.
 *
 *  **Field roles.** `sup_driver` is a field role: it delivers what it is
 *  handed and has no business reading prices, invoices or the catalogue. Its
 *  module grant (`vc`) would let it read them, so `forbidFieldRole` closes the
 *  reads a driver has no use for, in the application as well as in the UI.
 *  What the driver may see is the deliveries assigned to them.
 */
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import { partnerCan, ulid as ulidSchema } from '@salis/contract'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import { badRequest, forbidden, notFound } from '../../http/errors'
import { principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '../context'

export type SupplierAction = 'v' | 'c' | 'e' | 'd' | 'a' | 'x'

export const SUPPLIER_MODULE = 'partnersupplier' as const

export function supplierRoute<T>(
  db: Database,
  request: FastifyRequest,
  action: SupplierAction,
  fn: (tx: Tx, ctx: PartnerContext, principal: Principal) => Promise<T>,
): Promise<T> {
  const principal = principalOf(request)
  requirePermission(principal, SUPPLIER_MODULE, action)
  return withPartner(db, principal, async (tx, ctx) => {
    requirePartnerKind(ctx, 'supplier')
    requirePartnerGrant(ctx, SUPPLIER_MODULE, action)
    return fn(tx, ctx, principal)
  })
}

/** A driver reads deliveries and nothing commercial. */
export function forbidFieldRole(ctx: PartnerContext): void {
  if (ctx.role === 'sup_driver') {
    throw forbidden('A delivery driver can see only the deliveries assigned to them.')
  }
}

export function mayExport(ctx: PartnerContext): boolean {
  return partnerCan(ctx.role, SUPPLIER_MODULE, 'x')
}

export function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

/** A malformed id is a 404 like an absent one: there is nothing to tell. */
export function idOf(params: unknown, what: string, key = 'id'): string {
  const parsed = ulidSchema.safeParse((params as Record<string, string | undefined>)[key] ?? '')
  if (!parsed.success) throw notFound(what)
  return parsed.data
}

export function intQuery(value: unknown, fallback: number, max: number): number {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : fallback
}

/** A postgres `count(*)`/`sum()` arrives as a string (bigint); money and counts
 *  here stay inside the safe-integer range. */
export function num(value: unknown): number {
  return value === null || value === undefined ? 0 : Number(value)
}

export function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

export function dateOnly(value: Date | string): string {
  return typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10)
}
