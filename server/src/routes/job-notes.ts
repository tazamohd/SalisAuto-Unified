/** Notes on a job card (BOARD-007, drizzle 0201).
 *
 *    GET   /jobs/:id/notes   jobcards:v  the newest notes, and how many there are
 *    POST  /jobs/:id/notes   jobcards:e  add one
 *
 *  Staff only. A customer holds `jobcards:v` on their own card, so portal
 *  logins (`self`, `external`) are refused here and RLS shows them no row.
 *  Under a technician's scope RLS limits both to their own cards; any other
 *  card, and any other organization's, reads as not found.
 *
 *  The rules live in `modules/job-notes/job-notes.service.ts`. */
import type { FastifyInstance } from 'fastify'
import { jobCardNoteCreate } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as jobNotes from '../modules/job-notes/job-notes.service'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Job card notes are for workshop staff.',
      ar: 'ملاحظات بطاقة العمل مخصصة لموظفي الورشة.',
    })
  }
}

export function registerJobNoteRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/notes', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => jobNotes.readNotesOnCard(tx, id))
  })

  app.post('/jobs/:id/notes', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }
    const body = jobCardNoteCreate.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid note.', 'body')
    const notes = await withTenant(deps.db, principal, (tx) =>
      jobNotes.addNoteToCard(tx, principal, id, body.data.body, metaOf(request)),
    )
    return reply.status(201).send(notes)
  })
}
