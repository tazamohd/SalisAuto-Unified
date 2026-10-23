/** The product events that file a notification — and, through `notify()`,
 *  push it to the staff who want it.
 *
 *  **Filed by the system.** Every event is written under a system principal
 *  scoped to the record's branch, not under the person who acted. Two
 *  reasons: a customer's own action (signing an estimate) must reach staff,
 *  and a `customer` principal is denied the `notifications` feed outright by
 *  `r_self` in `drizzle/0023`; and the actor is excluded from the recipients
 *  anyway, since they already know.
 *
 *  **After the commit, never inside it.** A producer calls `emit` once its own
 *  transaction has committed, and `emit` swallows and logs every failure. The
 *  job transition, the payment, the stock movement are the record; the
 *  notification is a consequence, and an inbox or provider fault must never
 *  turn a booked payment into a 500 the client retries.
 *
 *  **Language.** The title is a fixed English phrase from `EVENT_TITLES`,
 *  which the app translates with `t()` (Arabic in `ar-supplement.ts`); the
 *  message is the record's own reference — a job code, an invoice number, a
 *  SKU — which reads the same in either language, and the link is the list
 *  screen the record lives on. The push payload is
 *  separate and carries neither (see `templates.ts`).
 */
import type { Database } from '../db/client'
import { systemPrincipal } from '../db/tenant'
import type { RequestMeta } from '../http/context'
import { notify, type NotificationEvent } from './notify'
import type { PushTransport } from './push'

/** The actor notification rows and their audit entries are written as. Not a
 *  user: a fixed id that reads as the notifier in the audit log, as
 *  `ZATCA_JOB_USER_ID` does for the e-invoicing queue. */
export const NOTIFIER_USER_ID = '01NTFYSYSTEM00000000000000'

/** Kept in step with `NOTIFICATION_EVENT_TITLES` in the app, which is what
 *  puts each title in front of `t()`. */
export const EVENT_TITLES = {
  jobReady: 'Job ready for delivery',
  estimateSigned: 'Customer approved an estimate',
  invoicePaid: 'Invoice paid in full',
  stockLow: 'Part at or below its reorder point',
  serviceDue: 'Vehicle service is due',
  serviceOverdue: 'Vehicle service is overdue',
} as const

export interface EventTarget {
  orgId: string
  branchId: string | null
  /** Whoever caused the event; never notified of it. */
  actorUserId?: string | null
}

export interface Notifier {
  emit(target: EventTarget, event: NotificationEvent, meta?: Partial<RequestMeta>): Promise<void>
}

interface Log {
  warn(details: Record<string, unknown>, message: string): void
}

export function createNotifier(deps: { db: Database; push: PushTransport }, log?: Log): Notifier {
  return {
    async emit(target, event, meta = {}) {
      const principal = { ...systemPrincipal(target.orgId, NOTIFIER_USER_ID), branchId: target.branchId }
      const excludeUserIds = [...(event.excludeUserIds ?? []), ...(target.actorUserId ? [target.actorUserId] : [])]
      try {
        await notify(deps, principal, { ...event, excludeUserIds }, meta)
      } catch (error) {
        log?.warn({ err: error, category: event.category, title: event.title }, 'a notification event was not filed')
      }
    },
  }
}

/** The four events, as the inbox records them. Recipients by role: who has
 *  something to do once it happens. */
export const events = {
  /** QC passed: the car can go back to its owner. */
  jobReady: (jobCode: string): NotificationEvent => ({
    category: 'job',
    severity: 'info',
    title: EVENT_TITLES.jobReady,
    message: jobCode,
    link: '/job-cards',
    recipientRoles: ['advisor', 'frontdesk', 'manager'],
  }),
  /** The customer signed the estimate (OTP), so the work can start. */
  estimateSigned: (estimateCode: string): NotificationEvent => ({
    category: 'job',
    severity: 'info',
    title: EVENT_TITLES.estimateSigned,
    message: estimateCode,
    link: '/estimates',
    recipientRoles: ['advisor', 'manager'],
  }),
  invoicePaid: (invoiceCode: string): NotificationEvent => ({
    category: 'invoice',
    severity: 'info',
    title: EVENT_TITLES.invoicePaid,
    message: invoiceCode,
    link: '/invoices',
    recipientRoles: ['owner', 'manager', 'accountant'],
  }),
  /** Fires once, on the movement that crosses the reorder point — not on every
   *  movement while the part stays low. */
  stockLow: (sku: string): NotificationEvent => ({
    category: 'stock',
    severity: 'warning',
    title: EVENT_TITLES.stockLow,
    message: sku,
    link: '/inventory',
    recipientRoles: ['parts', 'procurement', 'manager'],
  }),
  /** A vehicle's scheduled service has reached its due point (MM-03). Filed
   *  once per rung — `due`, then `overdue` — by the maintenance sweep. */
  serviceDue: (plate: string, serviceName: string, status: 'due' | 'overdue'): NotificationEvent => ({
    category: 'appointment',
    severity: status === 'overdue' ? 'critical' : 'warning',
    title: status === 'overdue' ? EVENT_TITLES.serviceOverdue : EVENT_TITLES.serviceDue,
    message: `${plate} · ${serviceName}`,
    link: '/vehicles',
    recipientRoles: ['advisor', 'frontdesk', 'manager'],
  }),
}

/** True when this movement took the part from above its reorder point to at
 *  or below it. A part with no reorder point set (0) only alerts at zero. */
export function crossedReorderPoint(before: number, after: number, reorderLevel: number): boolean {
  return before > reorderLevel && after <= reorderLevel
}
