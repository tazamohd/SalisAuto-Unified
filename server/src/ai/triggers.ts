import type { FastifyRequest } from 'fastify'
import type { AutomationEvent } from '@salis/contract'
import type { Principal, Tx } from '../db/tenant'

/** Successful writes that are automation events (AI3), and where the event's
 *  subject id is found: the created row's `id`, or the route's `:id`.
 *
 *  It lives here, and not beside the `onSend` hook that reads it, because the
 *  handlers themselves need it too: a triggering handler writes its outbox row
 *  inside its own transaction (`AutomationEngine.recordIn`), and the generated
 *  collection routes decide whether they are a trigger by looking themselves up
 *  in this table. A module of its own is what keeps `app.ts` and
 *  `routes/collections.ts` reading the same list instead of two copies. */
export const AUTOMATION_TRIGGERS: readonly {
  method: string
  url: string
  event: AutomationEvent
  subject: 'body' | 'param'
  /** The one status that is the event, for a route that also answers 2xx with
   *  a row it did not write. */
  status?: number
}[] = [
  { method: 'POST', url: '/api/v1/jobs', event: 'job.created', subject: 'body' },
  { method: 'POST', url: '/api/v1/jobs/:id/transition', event: 'job.stage_changed', subject: 'param' },
  { method: 'POST', url: '/api/v1/appointments', event: 'appointment.created', subject: 'body' },
  { method: 'POST', url: '/api/v1/customer-app/bookings', event: 'appointment.created', subject: 'body', status: 201 },
  { method: 'POST', url: '/api/v1/estimates', event: 'estimate.created', subject: 'body' },
  { method: 'POST', url: '/api/v1/inventory/:id/movement', event: 'part.low_stock', subject: 'param' },
  { method: 'POST', url: '/api/v1/inventory/:id/reservation', event: 'part.low_stock', subject: 'param' },
]

/** The trigger a route is, or `undefined` for the great majority of writes
 *  that are not automation events. `url` is the registered route pattern
 *  (`/api/v1/jobs/:id/transition`), not the request path. */
export function triggerFor(
  method: string,
  url: string | undefined,
): (typeof AUTOMATION_TRIGGERS)[number] | undefined {
  return AUTOMATION_TRIGGERS.find((t) => t.method === method && t.url === url)
}

/** Writes the outbox row for a triggering write on the handler's own
 *  transaction and leaves it on the request for `onSend` to queue.
 *
 *  Calling this inside the `withTenant` callback that performs the write is
 *  what makes the two atomic (AI3): the row and the write commit together or
 *  not at all, so no database failure between them can leave a write that
 *  happened with no event to drive it, or answer 500 for a write that landed.
 *  A handler that does not call it still works — `onSend` falls back to
 *  `AutomationEngine.emit`, which is durable but not atomic — and logs a
 *  warning, so the gap is visible rather than silent. */
export async function recordTrigger(
  request: FastifyRequest,
  tx: Tx,
  principal: Principal,
  event: AutomationEvent,
  subjectId: string,
): Promise<void> {
  /* `self` and `external` are refused outright by the outbox's restrictive
   * policies (0178 `r_self`, `r_external`), so a portal caller's write cannot
   * carry its own row: recording here would roll the write back with it. Those
   * are left to the `onSend` fallback, which records under a widened context
   * in a transaction of its own — durable, as today, just not atomic. Every
   * staff scope records here: the row takes its branch from the principal, so
   * `r_branch` matches for `branch`, `own` and `assigned` alike. */
  if (principal.scope === 'self' || principal.scope === 'external') return

  request.automationEvent = {
    eventId: await request.server.automation.recordIn(tx, principal, event, subjectId),
    event,
    subjectId,
  }
}
