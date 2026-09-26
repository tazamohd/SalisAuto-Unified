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
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { and, eq, isNull, sql } from 'drizzle-orm'
import {
  deviceTokenRegister,
  deviceTokenUnregister,
  notificationCategory,
  notificationEventCreate,
  notificationPreferenceUpsert,
  type DeviceTokenRow,
  type NotificationPreferenceRow,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { deviceTokens, notificationPreferences } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { notify, type InboxSink } from '../notify/notify'
import type { PushTransport } from '../notify/push'
import { presentRow, type RouteDeps } from './collections'

export interface PushRouteDeps extends RouteDeps {
  push: PushTransport
  inbox?: InboxSink
}

type TokenRow = typeof deviceTokens.$inferSelect

/** Never the token itself — the device has it, and a response body is one
 *  more place for it to be logged. */
function presentToken(row: TokenRow): DeviceTokenRow {
  return {
    id: row.id,
    platform: row.platform as DeviceTokenRow['platform'],
    provider: row.provider as DeviceTokenRow['provider'],
    locale: row.locale as DeviceTokenRow['locale'],
    lastSeenAt: row.lastSeenAt.toISOString(),
  }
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
    const provider = body.platform === 'ios' ? 'apns' : 'fcm'

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Lets `r_user` (`drizzle/0029`) show this one row even if another user
       * of the org registered it — the phone changed hands without a sign-out.
       * Transaction-local, and set to nothing but the token this device just
       * sent. The update below then moves the row to the caller; its WITH
       * CHECK allows no other owner. */
      await tx.execute(sql`select set_config('app.device_token', ${body.token}, true)`)
      const [existing] = await tx
        .select()
        .from(deviceTokens)
        .where(eq(deviceTokens.token, body.token))
        .limit(1)

      if (existing) {
        const claimed = existing.userId !== principal.userId
        const [updated] = await tx
          .update(deviceTokens)
          .set({
            userId: principal.userId,
            platform: body.platform,
            provider,
            locale: body.locale,
            lastSeenAt: new Date(),
            deletedAt: null,
            updatedBy: principal.userId,
          })
          .where(eq(deviceTokens.id, existing.id))
          .returning()
        if (!updated) throw badRequest('Could not refresh the device token.')
        /* A claim is a change of who this phone alerts — audited, with the
         * previous holder named. A refresh by the same user is not. */
        if (claimed) {
          await writeAudit(tx, {
            actor: principal,
            action: 'update',
            entity: 'device_token',
            entityId: updated.id,
            before: { ...presentToken(existing), userId: existing.userId },
            after: { ...presentToken(updated), userId: updated.userId },
            reason: 'device registered by a different user',
            ...metaOf(request),
          })
        }
        await tx.execute(sql`select set_config('app.device_token', '', true)`)
        return { row: updated, created: false }
      }

      const [created] = await tx
        .insert(deviceTokens)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          userId: principal.userId,
          platform: body.platform,
          provider,
          token: body.token,
          locale: body.locale,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not register the device token.')
      await tx.execute(sql`select set_config('app.device_token', '', true)`)

      /* The audit entry records that a device was registered and on which
       * platform — not the token, which `presentToken` leaves out. */
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'device_token',
        entityId: created.id,
        after: presentToken(created) as unknown as Record<string, unknown>,
        ...metaOf(request),
      })
      return { row: created, created: true }
    })

    reply.code(result.created ? 201 : 200)
    return presentToken(result.row)
  })

  /* Idempotent: signing out of a device whose token was already pruned is
   * still a successful sign-out. */
  app.delete('/devices/push-token', async (request) => {
    const principal = principalOf(request)
    const body = parse(deviceTokenUnregister, request.body, 'Invalid device token.')
    const removed = await withTenant(deps.db, principal, async (tx) => {
      const rows = await tx.delete(deviceTokens).where(eq(deviceTokens.token, body.token)).returning()
      for (const row of rows) {
        await writeAudit(tx, {
          actor: principal,
          action: 'delete',
          entity: 'device_token',
          entityId: row.id,
          before: presentToken(row) as unknown as Record<string, unknown>,
          ...metaOf(request),
        })
      }
      return rows.length
    })
    return { removed }
  })

  app.get('/devices/push-tokens', async (request) => {
    const principal = principalOf(request)
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx.select().from(deviceTokens).where(isNull(deviceTokens.deletedAt)),
    )
    return { rows: rows.map(presentToken) }
  })

  /* -------------------------------------------------------- preferences */

  app.get('/notification-preferences', async (request) => {
    const principal = principalOf(request)
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select({ category: notificationPreferences.category, push: notificationPreferences.push })
        .from(notificationPreferences)
        .where(isNull(notificationPreferences.deletedAt)),
    )
    const stored = new Map(rows.map((r) => [r.category, r.push]))
    /* Every category, with the default filled in, so the client renders a
     * complete list without knowing the default itself. */
    const preferences: NotificationPreferenceRow[] = notificationCategory.options.map((category) => ({
      category,
      push: stored.get(category) ?? true,
    }))
    return { rows: preferences }
  })

  app.put('/notification-preferences/:category', async (request) => {
    const principal = principalOf(request)
    const { category: raw } = request.params as { category: string }
    const category = notificationCategory.safeParse(raw)
    if (!category.success) throw badRequest('Unknown notification category.', 'category')
    const body = parse(notificationPreferenceUpsert, request.body, 'Invalid preference.')

    await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(notificationPreferences)
        .where(and(eq(notificationPreferences.category, category.data), isNull(notificationPreferences.deletedAt)))
        .limit(1)
      if (existing) {
        const [updated] = await tx
          .update(notificationPreferences)
          .set({ push: body.push, updatedBy: principal.userId })
          .where(eq(notificationPreferences.id, existing.id))
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'notification_preference',
          entityId: existing.id,
          before: existing as Record<string, unknown>,
          after: updated as Record<string, unknown>,
          ...metaOf(request),
        })
        return
      }
      const [created] = await tx
        .insert(notificationPreferences)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          userId: principal.userId,
          category: category.data,
          push: body.push,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not save the preference.')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'notification_preference',
        entityId: created.id,
        after: created as Record<string, unknown>,
        ...metaOf(request),
      })
    })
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
