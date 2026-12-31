/** Notes staff write about a customer (BOARD-012, drizzle 0220).
 *
 *    GET   /customer-register/:id/notes   customers:v  the newest notes, and how many there are
 *    POST  /customer-register/:id/notes   customers:e  add one
 *
 *  Staff only. A customer may read their own record, so portal logins (`self`,
 *  `external`) are refused here and RLS shows them no row. A customer the
 *  caller cannot read, another organization's included, reads as not found.
 *
 *  The rules live in `modules/customer-notes/customer-notes.service.ts`. */
import type { FastifyInstance } from 'fastify'
import { customerNoteCreate } from '@salis/contract'
import { notePlatformRead } from '../audit/platform-reads'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest } from '../http/errors'
import * as customerNotes from '../modules/customer-notes/customer-notes.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { requireStaff } from './crm-loyalty-common'

export function registerCustomerNoteRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/customer-register/:id/notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const found = await withTenant(deps.db, principal, (tx) => customerNotes.readNotesOnCustomer(tx, principal, id))
    notePlatformRead(request, 'customer', [found.customer])
    return found.notes
  })

  app.post('/customer-register/:id/notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const body = customerNoteCreate.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid note.', 'body')
    const notes = await withTenant(deps.db, principal, (tx) =>
      customerNotes.addNoteToCustomer(tx, principal, id, body.data.body, metaOf(request)),
    )
    return reply.status(201).send(notes)
  })
}
