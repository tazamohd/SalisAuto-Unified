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
import type { NotificationSeverity } from '@salis/contract'
import type { Database } from '../db/client'
import { systemPrincipal, type Principal, type Tx } from '../db/tenant'
import type { RequestMeta } from '../http/context'
import {
  fileNotificationInTx,
  notify,
  pushFiledNotification,
  type FiledNotification,
  type NotificationEvent,
} from './notify'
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
  /** A fleet manager answered an estimate in the fleet portal (BOARD-056). */
  fleetApproved: 'Fleet approved an estimate',
  fleetDeclined: 'Fleet declined an estimate',
  fleetAsked: 'Fleet asked about an estimate',
  invoicePaid: 'Invoice paid in full',
  /** A customer rated their visit 3 stars or fewer in their app. */
  lowReview: 'A customer left a low rating',
  stockLow: 'Part at or below its reorder point',
  serviceDue: 'Vehicle service is due',
  serviceOverdue: 'Vehicle service is overdue',
  /* ── CC-03: the technician answers an assignment (W9 · N20) ── */
  jobAssignmentAccepted: 'Technician accepted an assigned job',
  jobAssignmentRejected: 'Technician rejected an assigned job',
  jobAssignmentChangeRequested: 'Technician asked for a change on a job',
  jobAssignmentAnswered: 'Your change request was answered',
  /* ── end CC-03 ── */
  /** MM-02: a vehicle document's expiry date has come close. The message names
   *  the plate and the date. It says nothing about what follows, because
   *  nothing in this system knows. */
  documentExpiring: 'A document is close to its expiry date',
  /** A staff certificate HR recorded is within its reminder time. */
  certificateExpiring: 'A staff certificate is close to its expiry date',
  /** A driver's licence or iqama has come close to its expiry date. */
  driverDocumentExpiring: 'A driver document is close to its expiry date',
  /** A service reminder's threshold has arrived — the odometer crossed its
   *  kilometre bound, or its date has passed. */
  serviceReminderDue: 'A vehicle service reminder is due',
  /** A job card has stayed at one stage past the garage's threshold. */
  jobStuck: 'A job is stuck at its stage',
  /** ZATCA time limits and the certificate (`jobs/zatca-warnings.ts`). */
  zatcaDeadlineClose: 'A tax document is close to its ZATCA time limit',
  zatcaDeadlinePassed: 'A tax document is past its ZATCA time limit',
  zatcaCertificateExpiring: 'The e-invoicing certificate has under 30 days left',
} as const

export interface EventTarget {
  orgId: string
  branchId: string | null
  /** Whoever caused the event; never notified of it. */
  actorUserId?: string | null
}

/** An event filed by `Notifier.fileInTx` inside the producer's transaction —
 *  the inbox row is on file; `deliver` pushes it after the commit. */
export interface FiledEvent {
  target: EventTarget
  event: NotificationEvent
  filed: FiledNotification
}

export interface Notifier {
  /** Files the event and returns the inbox row's id, so a producer can point
   *  at the row it created. `undefined` when the event could not be filed —
   *  the fault is swallowed and logged, exactly as it always was. */
  emit(target: EventTarget, event: NotificationEvent, meta?: Partial<RequestMeta>): Promise<string | undefined>
  /** Files the event's inbox row inside the producer's own transaction, so the
   *  record commits atomically with what caused it. Pair with `deliver` after
   *  the commit. Throws when the row cannot be written, so the caller's
   *  transaction rolls back and the next pass retries. */
  fileInTx(tx: Tx, target: EventTarget, event: NotificationEvent, meta?: Partial<RequestMeta>): Promise<FiledEvent>
  /** Pushes an event filed by `fileInTx` to its recipients. Runs after the
   *  commit and never throws. */
  deliver(filed: FiledEvent): Promise<void>
}

interface Log {
  warn(details: Record<string, unknown>, message: string): void
}

export function createNotifier(deps: { db: Database; push: PushTransport }, log?: Log): Notifier {
  const principalFor = (target: EventTarget): Principal => ({
    ...systemPrincipal(target.orgId, NOTIFIER_USER_ID),
    branchId: target.branchId,
  })
  const addressed = (target: EventTarget, event: NotificationEvent): NotificationEvent => ({
    ...event,
    excludeUserIds: [...(event.excludeUserIds ?? []), ...(target.actorUserId ? [target.actorUserId] : [])],
  })
  return {
    async emit(target, event, meta = {}) {
      try {
        const { notification } = await notify(deps, principalFor(target), addressed(target, event), meta)
        return notification.id
      } catch (error) {
        log?.warn({ err: error, category: event.category, title: event.title }, 'a notification event was not filed')
        return undefined
      }
    },
    async fileInTx(tx, target, event, meta = {}) {
      const effective = addressed(target, event)
      const filed = await fileNotificationInTx(tx, principalFor(target), effective, meta)
      return { target, event: effective, filed }
    },
    async deliver(entry) {
      try {
        await pushFiledNotification(deps, principalFor(entry.target), entry.event, entry.filed)
      } catch (error) {
        log?.warn({ err: error, category: entry.event.category, title: entry.event.title }, 'a filed notification could not be pushed')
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
  /** A job card has stayed at its stage past the garage's threshold
   *  (`workshop.stuck*Minutes`). Filed once per stay by the stuck-job worker
   *  (`jobs/stuck-jobs.ts`). The message is the job code, the stage and how
   *  long it has been there; the title carries the meaning in both
   *  languages. Managers and the owner, who can unblock it, and the advisor
   *  who answers for the car. */
  /* The message is the job code alone, like the other events: the inbox shows
   * it verbatim, so a stage key or an English duration would reach Arabic
   * readers untranslated. The stage and how long are on Blocked Work, where
   * the link lands and both are rendered in the reader's language. */
  jobStuck: (jobCode: string): NotificationEvent => ({
    category: 'job',
    severity: 'warning',
    title: EVENT_TITLES.jobStuck,
    message: jobCode,
    link: '/blocked-work',
    recipientRoles: ['owner', 'manager', 'advisor'],
  }),
  /** A document is still waiting for ZATCA near, or past, its limit. The
   *  message is the document's code and nothing about the customer. */
  zatcaDeadlineClose: (documentCode: string): NotificationEvent => ({
    category: 'invoice',
    severity: 'warning',
    title: EVENT_TITLES.zatcaDeadlineClose,
    message: documentCode,
    link: '/zatca-settings',
    recipientRoles: ['owner', 'manager', 'accountant'],
  }),
  zatcaDeadlinePassed: (documentCode: string): NotificationEvent => ({
    category: 'invoice',
    severity: 'critical',
    title: EVENT_TITLES.zatcaDeadlinePassed,
    message: documentCode,
    link: '/zatca-settings',
    recipientRoles: ['owner', 'manager', 'accountant'],
  }),
  /** The unit's name and the day its certificate runs out. */
  zatcaCertificateExpiring: (unitName: string, day: string): NotificationEvent => ({
    category: 'invoice',
    severity: 'warning',
    title: EVENT_TITLES.zatcaCertificateExpiring,
    message: `${unitName} · ${day}`,
    link: '/zatca-settings',
    recipientRoles: ['owner', 'manager', 'accountant'],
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
  /** The link opens the estimate itself: the question is answered there. */
  fleetDecided: (decision: 'approved' | 'declined' | 'question', estimateId: string, estimateCode: string): NotificationEvent => ({
    category: 'job',
    severity: 'info',
    title:
      decision === 'approved'
        ? EVENT_TITLES.fleetApproved
        : decision === 'declined'
          ? EVENT_TITLES.fleetDeclined
          : EVENT_TITLES.fleetAsked,
    message: estimateCode,
    link: `/estimate-detail?id=${estimateId}`,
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
  /** The stars and the job, and nothing the customer wrote: the inbox is read
   *  by every role that may open the dashboard. */
  lowReview: (rating: number, jobCode: string): NotificationEvent => ({
    category: 'job',
    severity: 'warning',
    title: EVENT_TITLES.lowReview,
    message: `${rating}★ · ${jobCode}`,
    link: '/customer-reviews-ratings',
    recipientRoles: ['owner', 'manager'],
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
  /** MM-02: a vehicle document's expiry date has come close. The message names
   *  the car and the date it runs out on — two facts and nothing else.
   *  It says nothing about what follows the date, because nothing in this
   *  system has been told what follows it.
   *
   *  The category is `system`, so the push carries the generic template and
   *  never the plate or the date: the payload is built
   *  from the category and the inbox row's id and nothing else. */
  documentExpiring: (input: {
    /** The plate of the car. */
    subjectLabel: string
    /** `YYYY-MM-DD`. */
    expiryDate: string
    severity: NotificationSeverity
  }): NotificationEvent => ({
    category: 'system',
    severity: input.severity,
    title: EVENT_TITLES.documentExpiring,
    message: `${input.subjectLabel} — ${input.expiryDate}`,
    link: '/dashboard',
    recipientRoles: ['owner', 'manager', 'advisor', 'frontdesk'],
  }),
  /** A staff certificate is within its type's reminder time. The inbox is
   *  shared: every role that may open the dashboard reads every row of it,
   *  `recipientRoles` only choosing who is pushed. So the row says nothing
   *  about whose, which or when; `/certifications` does, to those who may. */
  certificateExpiring: (input: { severity: NotificationSeverity }): NotificationEvent => ({
    category: 'system',
    severity: input.severity,
    title: EVENT_TITLES.certificateExpiring,
    message: '—',
    link: '/certifications',
    recipientRoles: ['owner', 'manager', 'hr'],
  }),
  /** A driver's licence or iqama has come close to its expiry date. The inbox
   *  is shared: every role that may open the dashboard reads every row of it,
   *  `recipientRoles` only choosing who is pushed. So the row says nothing
   *  about whose, which or when; the dashboard's expiry list does, to those
   *  who may. */
  driverDocumentExpiring: (input: { severity: NotificationSeverity }): NotificationEvent => ({
    category: 'system',
    severity: input.severity,
    title: EVENT_TITLES.driverDocumentExpiring,
    message: '—',
    link: '/dashboard',
    recipientRoles: ['owner', 'manager', 'advisor', 'frontdesk'],
  }),
  /** A service reminder has come due — the vehicle's odometer crossed its
   *  kilometre bound or its date has passed, whichever came first. The
   *  message names the vehicle and the bound that arrived; the category is
   *  `system`, so the push carries the generic template and never the plate
   *  (the same posture `documentExpiring` takes). */
  serviceReminderDue: (input: {
    plate: string
    serviceType: string
    dueKm: number | null
    dueDate: string | null
  }): NotificationEvent => ({
    category: 'system',
    severity: 'warning',
    title: EVENT_TITLES.serviceReminderDue,
    message: `${input.plate} — ${input.serviceType} — ${
      input.dueKm != null ? `${input.dueKm} km` : `due ${input.dueDate}`
    }`,
    link: '/vehicles',
    recipientRoles: ['owner', 'manager', 'advisor', 'frontdesk'],
  }),
}

/** The three answers a technician can give, as the assigner's inbox records
 *  them, and the assigner's reply as the technician's inbox records it.
 *
 *  Addressed to a *person*, not to a role: whoever made the offer is the one
 *  who has to decide what happens next, and they may be an advisor, a manager
 *  or the owner. Passing `recipientRoles` as well would narrow the explicit
 *  recipient out of their own notification whenever their role was not in the
 *  list, so these events carry only the id. The reason itself is not in the
 *  message — a notification is a nudge towards the record, and the reason is
 *  on the record (`notify.ts`: the message is the reference, in one language).
 *
 *  A rejection and a change request are `warning`: a car is waiting on an
 *  answer either way. Accepting is `info`. */
export const assignmentEvents = {
  accepted: (jobCode: string, assignerUserId: string): NotificationEvent => ({
    category: 'job',
    severity: 'info',
    title: EVENT_TITLES.jobAssignmentAccepted,
    message: jobCode,
    link: '/job-cards',
    recipientUserIds: [assignerUserId],
  }),
  rejected: (jobCode: string, assignerUserId: string): NotificationEvent => ({
    category: 'job',
    severity: 'warning',
    title: EVENT_TITLES.jobAssignmentRejected,
    message: jobCode,
    link: '/job-cards',
    recipientUserIds: [assignerUserId],
  }),
  changeRequested: (jobCode: string, assignerUserId: string): NotificationEvent => ({
    category: 'job',
    severity: 'warning',
    title: EVENT_TITLES.jobAssignmentChangeRequested,
    message: jobCode,
    link: '/job-cards',
    recipientUserIds: [assignerUserId],
  }),
  /** To the technician, once the assigner has replied — the job is theirs to
   *  answer again, so the link is their own portal, not the office board. */
  answered: (jobCode: string, technicianUserId: string): NotificationEvent => ({
    category: 'job',
    severity: 'info',
    title: EVENT_TITLES.jobAssignmentAnswered,
    message: jobCode,
    link: '/technician-portal',
    recipientUserIds: [technicianUserId],
  }),
}

/** True when this movement took the part from above its reorder point to at
 *  or below it. A part with no reorder point set (0) only alerts at zero. */
export function crossedReorderPoint(before: number, after: number, reorderLevel: number): boolean {
  return before > reorderLevel && after <= reorderLevel
}
