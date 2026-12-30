/** One event → one inbox row → a push to each recipient who wants it.
 *
 *  **The inbox.** The per-user inbox the B1 track is building is not merged,
 *  and its contract (`PARALLEL_TRACKS.md`) is not in this repository either.
 *  So the inbox is a port, `InboxSink`, and the adapter here writes to the one
 *  inbox that does exist: the tenant `notifications` feed (`drizzle/0023`).
 *  When a per-user inbox lands, it replaces `notificationsInbox` and nothing
 *  downstream changes — the push only ever needs the row's id and category.
 *
 *  **Order and atomicity.** The inbox row and its audit entry commit in the
 *  caller's transaction first. Push happens after, outside any transaction:
 *  holding a database transaction open across a network call to Google or
 *  Apple would couple the inbox's latency to theirs, and a provider being down
 *  must never cost anyone the inbox row. The inbox is the record; the push is
 *  the nudge.
 *
 *  **Own-scope reads.** Each recipient's preferences and tokens are read in a
 *  transaction whose principal *is* that recipient — the only principal
 *  `r_user` (`drizzle/0029`) lets see them.
 *
 *  **Honest counts.** The result says how many pushes were delivered, skipped
 *  for want of a provider, opted out, and so on. An unconfigured deployment
 *  reports `delivered: 0` and `skippedUnconfigured: n`; it never reports a
 *  push that did not happen.
 */
import { ulid } from 'ulid'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { NotificationCategory, NotificationSeverity, DevicePlatform, DeviceLocale } from '@salis/contract'
import type { Database } from '../db/client'
import { deviceTokens, notificationPreferences, notifications, users } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { writeAudit } from '../audit/audit'
import type { RequestMeta } from '../http/context'
import { PushUnavailable, type PushTransport } from './push'
import { buildPushPayload } from './templates'

export interface NotificationEvent {
  category: NotificationCategory
  severity: NotificationSeverity
  title: string
  message: string
  link?: string | null
  /** Explicit recipients. Omitted: the staff who can see the row in the
   *  inbox — every active staff user of the org, narrowed to the filer's
   *  branch when the filer is branch-bound. */
  recipientUserIds?: readonly string[]
  /** Narrows the recipients — explicit or default — to staff holding one of
   *  these roles. An event about a finished job is for the front of house,
   *  not for every technician in the branch. */
  recipientRoles?: readonly string[]
  /** Never notified: the person whose own action caused the event already
   *  knows about it. */
  excludeUserIds?: readonly string[]
}

/** The inbox port. `write` runs inside the filer's tenant transaction. */
export interface InboxSink {
  write(tx: Tx, principal: Principal, event: NotificationEvent, meta: Partial<RequestMeta>): Promise<Record<string, unknown> & { id: string }>
}

export const notificationsInbox: InboxSink = {
  async write(tx, principal, event, meta) {
    const [row] = await tx
      .insert(notifications)
      .values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        category: event.category,
        severity: event.severity,
        title: event.title,
        message: event.message,
        link: event.link ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      .returning()
    if (!row) throw new Error('the inbox row was not written')
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'notification',
      entityId: row.id,
      after: row as Record<string, unknown>,
      ...meta,
    })
    return row as Record<string, unknown> & { id: string }
  },
}

export interface PushSummary {
  transport: PushTransport['name']
  /** True when every attempted push went to the mock. */
  mock: boolean
  recipients: number
  /** Explicit recipient ids that are not active staff of this org. */
  unknownRecipients: number
  optedOut: number
  noDevice: number
  delivered: number
  failed: number
  invalidTokensRemoved: number
  skippedUnconfigured: number
  /** The keys that would turn the skipped pushes on. Empty when none were. */
  requires: string[]
}

export interface NotifyDeps {
  db: Database
  push: PushTransport
  inbox?: InboxSink
}

export interface Recipient {
  id: string
  role: string
}

/** An event whose inbox row is on file and whose recipients are resolved —
 *  the product of `fileNotificationInTx`, ready for `pushFiledNotification`. */
export interface FiledNotification {
  notification: Record<string, unknown> & { id: string }
  recipients: Recipient[]
  unknown: number
}

/** Staff only: a portal (`customer`) login is denied the `notifications`
 *  feed outright by 0023's `r_self`, so pushing it a row it can never open
 *  would be a dead link on a lock screen. */
async function resolveRecipients(
  tx: Tx,
  principal: Principal,
  event: NotificationEvent,
): Promise<{ recipients: Recipient[]; unknown: number }> {
  const explicit = event.recipientUserIds
  const conditions = [isNull(users.deletedAt), eq(users.status, 'active'), isNull(users.customerId)]
  if (explicit) {
    if (explicit.length === 0) return { recipients: [], unknown: 0 }
    conditions.push(inArray(users.id, [...explicit]))
  }
  const rows = await tx.select({ id: users.id, role: users.role, branchId: users.branchId }).from(users).where(and(...conditions))
  const visible = rows.filter(
    (u) => u.role !== 'customer' && (!principal.branchId || !u.branchId || u.branchId === principal.branchId),
  )
  const unknown = explicit ? new Set(explicit).size - visible.length : 0
  const roles = event.recipientRoles ? new Set(event.recipientRoles) : null
  const excluded = new Set(event.excludeUserIds ?? [])
  const recipients = visible.filter((u) => (!roles || roles.has(u.role)) && !excluded.has(u.id))
  return { recipients: recipients.map(({ id, role }) => ({ id, role })), unknown }
}

/** The principal a recipient's own rows are read under — theirs. */
function recipientPrincipal(orgId: string, recipient: Recipient): Principal {
  return { userId: recipient.id, orgId, branchId: null, role: recipient.role as Principal['role'], scope: 'own' }
}

/** Files one event's inbox row and its audit entry inside the caller's
 *  transaction and resolves its recipients; nothing is pushed yet. A producer
 *  that must not lose the alert — the stuck-job worker — calls this beside its
 *  own write so both commit together, then calls `pushFiledNotification` after
 *  the commit. */
export async function fileNotificationInTx(
  tx: Tx,
  principal: Principal,
  event: NotificationEvent,
  meta: Partial<RequestMeta> = {},
  inbox: InboxSink = notificationsInbox,
): Promise<FiledNotification> {
  const row = await inbox.write(tx, principal, event, meta)
  const resolved = await resolveRecipients(tx, principal, event)
  return { notification: row, ...resolved }
}

/** Pushes one filed event to its recipients. Runs after its inbox row
 *  committed and never throws: a fault is counted against that recipient's
 *  push. */
export async function pushFiledNotification(
  deps: NotifyDeps,
  principal: Principal,
  event: NotificationEvent,
  filed: FiledNotification,
): Promise<PushSummary> {
  const { notification, recipients, unknown } = filed
  const summary: PushSummary = {
    transport: deps.push.name,
    mock: false,
    recipients: recipients.length,
    unknownRecipients: unknown,
    optedOut: 0,
    noDevice: 0,
    delivered: 0,
    failed: 0,
    invalidTokensRemoved: 0,
    skippedUnconfigured: 0,
    requires: [],
  }
  const requires = new Set<string>()
  let attempted = 0
  let mocked = 0

  /* The inbox row is committed above and is the record. A fault from here on
   * (a preference or device read, a token clean-up) is counted against that
   * recipient's push and never thrown: throwing would tell the producer that
   * nothing was filed, and a producer that retries would file it twice. */
  for (const recipient of recipients) {
    try {
      await pushToRecipient(recipient)
    } catch {
      summary.failed += 1
    }
  }

  async function pushToRecipient(recipient: Recipient): Promise<void> {
    const self = recipientPrincipal(principal.orgId, recipient)
    const devices = await withTenant(deps.db, self, async (tx) => {
      const [pref] = await tx
        .select({ push: notificationPreferences.push })
        .from(notificationPreferences)
        .where(and(eq(notificationPreferences.category, event.category), isNull(notificationPreferences.deletedAt)))
        .limit(1)
      if (pref && !pref.push) return null
      return tx
        .select({ id: deviceTokens.id, platform: deviceTokens.platform, token: deviceTokens.token, locale: deviceTokens.locale })
        .from(deviceTokens)
        .where(isNull(deviceTokens.deletedAt))
    })
    if (devices === null) {
      summary.optedOut += 1
      return
    }
    if (devices.length === 0) {
      summary.noDevice += 1
      return
    }

    const dead: string[] = []
    for (const device of devices) {
      const payload = buildPushPayload(event.category, device.locale as DeviceLocale, notification.id)
      const provider = deps.push.forPlatform(device.platform as DevicePlatform)
      try {
        const result = await provider.send({ token: device.token, locale: device.locale as DeviceLocale, ...payload })
        attempted += 1
        if (result.mock) mocked += 1
        if (result.outcome === 'delivered') summary.delivered += 1
        else if (result.outcome === 'invalid-token') dead.push(device.id)
        else summary.failed += 1
      } catch (error) {
        if (error instanceof PushUnavailable) {
          summary.skippedUnconfigured += 1
          error.requires.forEach((key) => requires.add(key))
        } else {
          summary.failed += 1
        }
      }
    }

    if (dead.length > 0) {
      await withTenant(deps.db, self, (tx) => tx.delete(deviceTokens).where(inArray(deviceTokens.id, dead)))
      summary.invalidTokensRemoved += dead.length
    }
  }

  summary.mock = attempted > 0 && mocked === attempted
  summary.requires = [...requires]
  return summary
}

export async function notify(
  deps: NotifyDeps,
  principal: Principal,
  event: NotificationEvent,
  meta: Partial<RequestMeta> = {},
): Promise<{ notification: Record<string, unknown> & { id: string }; push: PushSummary }> {
  const inbox = deps.inbox ?? notificationsInbox
  const filed = await withTenant(deps.db, principal, (tx) => fileNotificationInTx(tx, principal, event, meta, inbox))
  const push = await pushFiledNotification(deps, principal, event, filed)
  return { notification: filed.notification, push }
}
