/** Push notifications (MB2) — device registration, per-user push preference,
 *  and the system entry point that files an event.
 *
 *  **No module permission on the device and preference routes.** They act on
 *  the caller's own phone and the caller's own choices, never on shop data, so
 *  a module grant would be the wrong question — a customer's portal account
 *  (no `dashboard` grant at all) is exactly who should be able to register a
 *  device. What stops one user touching another's rows is `r_user` in
 *  `drizzle/0029`, and none of these routes accepts a user id: it is always
 *  `principal.userId`.
 *
 *  **`POST /notifications/events` is system-only.** It needs `dashboard:c`,
 *  the grant `notification.ts` reserves so a notification is filed by the
 *  system rather than typed in by staff. In-process producers call `notify()`
 *  directly; this route is the same thing over HTTP.
 *
 *  The rules live in `modules/push/push.service.ts` and the queries in
 *  `push.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import {
  deviceTokenRegister,
  deviceTokenUnregister,
  notificationCategory,
  notificationEventCreate,
  notificationPreferenceUpsert,
  type NotificationPreferenceRow,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { notify, type InboxSink } from '../notifications/notify'
import type { PushTransport } from '../notifications/push'
import { presentRow, type RouteDeps } from './collections'
import * as push from '../modules/push/push.service'

export interface PushRouteDeps extends RouteDeps {
  push: PushTransport
  inbox?: InboxSink
}

function parse<T>(schema: { safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } }, body: unknown, fallback: string): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

function notificationsDef() {
  const found = collectionByKey('notifications')
  if (!found) throw new Error('collection "notifications" is not registered')
  return found
}

export function registerPushRoutes(app: FastifyInstance, deps: PushRouteDeps): void {
  /* ------------------------------------------------------------ devices */

  app.post('/devices/push-token', async (request, reply) => {
    const principal = principalOf(request)
    const body = parse(deviceTokenRegister, request.body, 'Invalid device token.')
    const result = await withTenant(deps.db, principal, (tx) =>
      push.registerDevice(tx, principal, body, metaOf(request)),
    )
    reply.code(result.created ? 201 : 200)
    return push.presentToken(result.row)
  })

  /* Idempotent: signing out of a device whose token was already pruned is
   * still a successful sign-out. */
  app.delete('/devices/push-token', async (request) => {
    const principal = principalOf(request)
    const body = parse(deviceTokenUnregister, request.body, 'Invalid device token.')
    const removed = await withTenant(deps.db, principal, (tx) =>
      push.unregisterDevice(tx, principal, body.token, metaOf(request)),
    )
    return { removed }
  })

  app.get('/devices/push-tokens', async (request) => {
    const principal = principalOf(request)
    const rows = await withTenant(deps.db, principal, (tx) => push.devices(tx))
    return { rows: rows.map(push.presentToken) }
  })

  /* -------------------------------------------------------- preferences */

  app.get('/notification-preferences', async (request) => {
    const principal = principalOf(request)
    const rows = await withTenant(deps.db, principal, (tx) => push.preferences(tx))
    return { rows }
  })

  app.put('/notification-preferences/:category', async (request) => {
    const principal = principalOf(request)
    const { category: raw } = request.params as { category: string }
    const category = notificationCategory.safeParse(raw)
    if (!category.success) throw badRequest('Unknown notification category.', 'category')
    const body = parse(notificationPreferenceUpsert, request.body, 'Invalid preference.')

    await withTenant(deps.db, principal, (tx) =>
      push.setPreference(tx, principal, category.data, body.push, metaOf(request)),
    )
    return { category: category.data, push: body.push } satisfies NotificationPreferenceRow
  })

  /* -------------------------------------------------------------- events */

  app.post('/notifications/events', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'dashboard', 'c')
    const body = parse(notificationEventCreate, request.body, 'Invalid notification event.')
    const result = await notify(
      { db: deps.db, push: deps.push, inbox: deps.inbox },
      principal,
      {
        category: body.category ?? 'system',
        severity: body.severity ?? 'info',
        title: body.title,
        message: body.message,
        link: body.link ?? null,
        recipientUserIds: body.recipientUserIds,
      },
      metaOf(request),
    )
    /* Counts only — never recipient ids or tokens. */
    request.log.info({ notificationId: result.notification.id, push: result.push }, 'notification event filed')
    reply.code(201)
    return {
      notification: presentRow(notificationsDef(), principal, result.notification),
      push: result.push,
    }
  })
}
