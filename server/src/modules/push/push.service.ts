/** Push notification rules (MB2): registering and signing out a device, and
 *  the caller's own push preference per notification category.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `push.repository.ts`. None of this acts on another user's rows: the user
 *  is always `principal.userId`, and why there is no module permission on
 *  these routes is written at the top of `routes/push.ts`.
 */
import { ulid } from 'ulid'
import {
  notificationCategory,
  type DeviceTokenRegister,
  type DeviceTokenRow,
  type NotificationCategory,
  type NotificationPreferenceRow,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest } from '../../http/errors'
import * as repo from './push.repository'
import type { TokenRow } from './push.repository'

export type { PreferenceRow, TokenRow } from './push.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Never the token itself — the device has it, and a response body is one
 *  more place for it to be logged. */
export function presentToken(row: TokenRow): DeviceTokenRow {
  return {
    id: row.id,
    platform: row.platform as DeviceTokenRow['platform'],
    provider: row.provider as DeviceTokenRow['provider'],
    locale: row.locale as DeviceTokenRow['locale'],
    lastSeenAt: row.lastSeenAt.toISOString(),
  }
}

/* ────────────────────────────────────────────────────────────── devices */

export async function registerDevice(
  tx: Tx,
  principal: Principal,
  body: DeviceTokenRegister,
  meta: AuditMeta = {},
): Promise<{ row: TokenRow; created: boolean }> {
  const provider = body.platform === 'ios' ? 'apns' : 'fcm'

  /* Lets `r_user` (`drizzle/0029`) show this one row even if another user
   * of the org registered it — the phone changed hands without a sign-out.
   * Transaction-local, and set to nothing but the token this device just
   * sent. The update below then moves the row to the caller; its WITH
   * CHECK allows no other owner. */
  await repo.setDeviceTokenSetting(tx, body.token)
  const existing = await repo.findDeviceTokenByToken(tx, body.token)

  if (existing) {
    const claimed = existing.userId !== principal.userId
    const updated = await repo.updateDeviceToken(tx, existing.id, {
      userId: principal.userId,
      platform: body.platform,
      provider,
      locale: body.locale,
      lastSeenAt: new Date(),
      deletedAt: null,
      updatedBy: principal.userId,
    })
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
        ...meta,
      })
    }
    await repo.setDeviceTokenSetting(tx, '')
    return { row: updated, created: false }
  }

  const created = await repo.insertDeviceToken(tx, {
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
  })
  if (!created) throw badRequest('Could not register the device token.')
  await repo.setDeviceTokenSetting(tx, '')

  /* The audit entry records that a device was registered and on which
   * platform — not the token, which `presentToken` leaves out. */
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'device_token',
    entityId: created.id,
    after: presentToken(created) as unknown as Record<string, unknown>,
    ...meta,
  })
  return { row: created, created: true }
}

/** Idempotent: signing out of a device whose token was already pruned is
 *  still a successful sign-out. Returns how many rows were removed. */
export async function unregisterDevice(
  tx: Tx,
  principal: Principal,
  token: string,
  meta: AuditMeta = {},
): Promise<number> {
  const rows = await repo.deleteDeviceTokensByToken(tx, token)
  for (const row of rows) {
    await writeAudit(tx, {
      actor: principal,
      action: 'delete',
      entity: 'device_token',
      entityId: row.id,
      before: presentToken(row) as unknown as Record<string, unknown>,
      ...meta,
    })
  }
  return rows.length
}

export function devices(tx: Tx): Promise<TokenRow[]> {
  return repo.liveDeviceTokens(tx)
}

/* ────────────────────────────────────────────────────────── preferences */

export async function preferences(tx: Tx): Promise<NotificationPreferenceRow[]> {
  const rows = await repo.livePreferences(tx)
  const stored = new Map(rows.map((r) => [r.category, r.push]))
  /* Every category, with the default filled in, so the client renders a
   * complete list without knowing the default itself. */
  return notificationCategory.options.map((category) => ({
    category,
    push: stored.get(category) ?? true,
  }))
}

export async function setPreference(
  tx: Tx,
  principal: Principal,
  category: NotificationCategory,
  push: boolean,
  meta: AuditMeta = {},
): Promise<void> {
  const existing = await repo.findLivePreference(tx, category)
  if (existing) {
    const updated = await repo.updatePreference(tx, existing.id, { push, updatedBy: principal.userId })
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'notification_preference',
      entityId: existing.id,
      before: existing as Record<string, unknown>,
      after: updated as Record<string, unknown>,
      ...meta,
    })
    return
  }
  const created = await repo.insertPreference(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    userId: principal.userId,
    category,
    push,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!created) throw badRequest('Could not save the preference.')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'notification_preference',
    entityId: created.id,
    after: created as Record<string, unknown>,
    ...meta,
  })
}
