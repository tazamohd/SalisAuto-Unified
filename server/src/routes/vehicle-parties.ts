/** Who pays for this job card / this invoice (V5-05).
 *
 *    GET /jobs/:id/responsible-payer       (jobcards:v)
 *    GET /invoices/:id/responsible-payer   (invoices:v)
 *
 *  Both read the responsible payer from `vehicle_parties` for the vehicle the
 *  record names (`responsiblePayerFor`). They are gated on the record's own
 *  module rather than `vehicles`, so the cashier raising an invoice can see who
 *  pays without holding a grant on the vehicle register.
 *
 *  `:id` is the ULID or the business code, as on every detail route. A record
 *  in another tenant is a 404, never a 403 — the lookup runs under RLS and
 *  sees nothing.
 *
 *  The day the answer is for: `?on=YYYY-MM-DD` when given; otherwise an
 *  issued invoice's issue date (who was the payer when the document was
 *  issued), otherwise today (UTC, the convention `todayIso` documents).
 *
 *  This is a read. It does not change who an invoice is addressed to: the
 *  buyer on an invoice is part of the ZATCA document and is set by the person
 *  raising it. The screens pre-fill and show the payer from here.
 */
import { and, eq, isNull, or } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { isoDate } from '@salis/contract'
import { invoices, jobCards } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest, forbidden, notFound } from '../http/errors'
import { requirePermission } from '../security/permissions'
import { isoDateOf, todayIso } from '../compliance-derive'
import { responsiblePayerFor } from '../vehicle-parties'
import type { RouteDeps } from './collections'

/** A portal login may read its own job cards and invoices, but 0104 hides
 *  every `vehicle_parties` row from `self` and `external`. Answering anyway
 *  would fall through to the vehicle record and name the customer as payer
 *  when a company pays — a wrong answer, so none is given. */
function refusePortal(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('The responsible payer is shown to workshop staff only.')
  }
}

function onDateOf(query: unknown): string | null {
  const raw = (query as { on?: unknown } | undefined)?.on
  if (raw === undefined) return null
  const parsed = isoDate.safeParse(raw)
  if (!parsed.success) throw badRequest('Expected a date as YYYY-MM-DD.', 'on')
  return parsed.data
}

export function registerVehiclePartyRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/responsible-payer', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    refusePortal(principal)
    const { id } = request.params as { id: string }
    const on = onDateOf(request.query)
    return withTenant(deps.db, principal, async (tx) => {
      const [job] = await tx
        .select({ vehicleId: jobCards.vehicleId })
        .from(jobCards)
        .where(and(or(eq(jobCards.id, id), eq(jobCards.code, id)), isNull(jobCards.deletedAt)))
        .limit(1)
      if (!job) throw notFound('Job card')
      return responsiblePayerFor(tx, job.vehicleId, on ?? todayIso())
    })
  })

  app.get('/invoices/:id/responsible-payer', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    refusePortal(principal)
    const { id } = request.params as { id: string }
    const on = onDateOf(request.query)
    return withTenant(deps.db, principal, async (tx) => {
      const [invoice] = await tx
        .select({ vehicleId: invoices.vehicleId, issuedAt: invoices.issuedAt })
        .from(invoices)
        .where(and(or(eq(invoices.id, id), eq(invoices.code, id)), isNull(invoices.deletedAt)))
        .limit(1)
      if (!invoice) throw notFound('Invoice')
      return responsiblePayerFor(tx, invoice.vehicleId, on ?? isoDateOf(invoice.issuedAt) ?? todayIso())
    })
  })
}
