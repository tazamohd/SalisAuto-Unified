/** Telling the customer about each move on their job, and keeping the live ETA
 *  (CC-08).
 *
 *  **Two halves, kept apart.**
 *
 *   1. `refreshJobEta` runs *inside* the job-timer transaction. The estimate is
 *      state the customer's screen reads, so it commits or rolls back with the
 *      timer change that moved it.
 *   2. `announceServiceMove` runs *after* the commit, under the system
 *      principal, and swallows and logs every failure. The pause, the stop and
 *      the stage transition are the record; the notification is a consequence,
 *      and a messaging fault must never turn a booked pause into a 500. The
 *      price is that a process dying between commit and announce loses that
 *      one notification: the unique index never lets it be sent twice, and
 *      never retries it either.
 *
 *  **One notification per event.** `job_service_moves` is unique over
 *  (org, job, event, source_ref). The row is inserted first with
 *  `ON CONFLICT DO NOTHING`; only the caller whose insert landed files the
 *  inbox row and attempts the external message. A duplicate does nothing.
 *
 *  **Channels.** The in-app inbox row (`fileCustomerNotification`) is always
 *  filed: it is the push boundary, and `announceFiled` hands it to whichever
 *  push transport subscribes (none does today). On top of that, ONE external
 *  channel is attempted: WhatsApp if the customer switched it on in their
 *  portal profile, else SMS, and only if the MM-08 preference for the `service`
 *  event on that channel allows it (`mayContact`). Both go through the existing
 *  `MessagingTransport`, so an unconfigured provider answers
 *  `MessagingUnavailable`, recorded as `unavailable`; this module never talks
 *  to a provider itself and never records a delivery, only an acceptance.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  jobEtaMs,
  serviceMoveMessage,
  type ServiceMoveEvent,
} from '@salis/contract/rules'
import type { Database } from '../db/client'
import { customers, jobCards, jobServiceMoves, portalContactPrefs, users } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { MessagingUnavailable, type MessagingChannel, type MessagingTransport } from '../integrations/messaging'
import { NOTIFIER_USER_ID } from '../notify/events'
import { mayContact } from '../notify/customer-preferences'
import { announceFiled, fileCustomerNotification } from './customer-inbox'

interface Log {
  warn(details: Record<string, unknown>, message: string): void
}

/** What a caller says happened: enough to find the customer and to be unique. */
export interface ServiceMove {
  orgId: string
  jobCardId: string
  event: ServiceMoveEvent
  /** What caused the move: a pause id, or a fixed word for a once-per-job move. */
  sourceRef: string
}

export type ExternalOutcome =
  | 'sent_mock'
  | 'accepted'
  | 'unavailable'
  | 'opted_out'
  | 'no_channel'
  | 'no_phone'
  | 'failed'

export interface AnnounceResult {
  /** False when this move had already been recorded: nothing was sent. */
  filed: boolean
  externalOutcome: ExternalOutcome | null
}

/** Recomputes `eta_at` / `eta_paused` for one job from its timer entries, in
 *  the caller's transaction. Worked time follows the timer's own net rule:
 *  clocked minutes less the approved or automatic pauses. */
export async function refreshJobEta(tx: Tx, jobCardId: string): Promise<void> {
  const [job] = await tx
    .select({ expectedMinutes: jobCards.expectedMinutes })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!job) return

  const [state] = (await tx.execute(sql`
    select
      (extract(epoch from now()) * 1000)::float8 as now_ms,
      coalesce(sum(
        greatest(0,
          floor(extract(epoch from (coalesce(e.ended_at, now()) - e.started_at)) / 60)::int
          - coalesce((
              select sum(p.minutes)::int from job_pauses p
               where p.job_time_entry_id = e.id
                 and p.status in ('auto','approved')
                 and p.deleted_at is null
            ), 0))
      ), 0)::int as worked,
      bool_or(e.status = 'running') as any_running,
      bool_or(e.status = 'paused') as any_paused
    from job_time_entries e
    where e.job_card_id = ${jobCardId} and e.deleted_at is null
  `)) as unknown as Array<{ now_ms: number; worked: number; any_running: boolean | null; any_paused: boolean | null }>
  if (!state) return

  const paused = !state.any_running && Boolean(state.any_paused)
  const live = Boolean(state.any_running)
  const etaMs = live
    ? jobEtaMs({
        expectedMinutes: job.expectedMinutes,
        workedMinutes: Number(state.worked),
        paused: false,
        nowMs: Number(state.now_ms),
      })
    : null

  await tx
    .update(jobCards)
    .set({ etaAt: etaMs === null ? null : new Date(etaMs), etaPaused: paused } as never)
    .where(eq(jobCards.id, jobCardId))
}

interface Recipient {
  language: 'en' | 'ar'
  channel: MessagingChannel | null
  phone: string | null
}

/** Who to tell, and how. The preferred channel is read from the customer's
 *  portal profile (keyed by their login), the phone from the customer record. */
async function recipientOf(tx: Tx, customerId: string): Promise<Recipient> {
  const [customer] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  const [prefs] = await tx
    .select({
      language: portalContactPrefs.preferredLanguage,
      sms: portalContactPrefs.notifySms,
      whatsapp: portalContactPrefs.notifyWhatsapp,
    })
    .from(portalContactPrefs)
    .innerJoin(users, eq(users.id, portalContactPrefs.userId))
    .where(and(eq(users.customerId, customerId), isNull(portalContactPrefs.deletedAt)))
    .limit(1)
  return {
    language: prefs?.language === 'en' ? 'en' : 'ar',
    channel: prefs?.whatsapp ? 'whatsapp' : prefs?.sms ? 'sms' : null,
    phone: customer?.phone ?? null,
  }
}

/** Files one customer-visible move, once, and tries the one external channel.
 *  Never throws: every failure is logged and the move is simply not announced. */
export async function announceServiceMove(
  deps: { db: Database; messaging?: MessagingTransport; log?: Log },
  move: ServiceMove,
): Promise<AnnounceResult> {
  const principal: Principal = systemPrincipal(move.orgId, NOTIFIER_USER_ID)
  try {
    const recorded = await withTenant(deps.db, principal, async (tx) => {
      const [job] = await tx
        .select({ id: jobCards.id, code: jobCards.code, customerId: jobCards.customerId, branchId: jobCards.branchId })
        .from(jobCards)
        .where(and(eq(jobCards.id, move.jobCardId), isNull(jobCards.deletedAt)))
        .limit(1)
      /* A walk-in job with no customer record has nobody to tell. */
      if (!job || !job.customerId) return null

      const [row] = await tx
        .insert(jobServiceMoves)
        .values({
          id: ulid(),
          orgId: move.orgId,
          branchId: job.branchId,
          jobCardId: job.id,
          customerId: job.customerId,
          event: move.event,
          sourceRef: move.sourceRef,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .onConflictDoNothing()
        .returning({ id: jobServiceMoves.id })
      if (!row) return null

      const recipient = await recipientOf(tx, job.customerId)
      const text = serviceMoveMessage(move.event, recipient.language, job.code)
      const notification = await fileCustomerNotification(tx, principal, {
        customerId: job.customerId,
        category: 'service',
        title: text.title,
        body: text.body,
        link: '/client-portal-live-tracking',
      })
      await tx
        .update(jobServiceMoves)
        .set({ notificationId: notification.id })
        .where(eq(jobServiceMoves.id, row.id))
      return { moveId: row.id, customerId: job.customerId, jobCode: job.code, notification, recipient, text }
    })
    if (!recorded) return { filed: false, externalOutcome: null }

    await announceFiled(recorded.notification)

    const { outcome, channel } = await attemptExternal(deps, principal, recorded)
    await withTenant(deps.db, principal, (tx) =>
      tx
        .update(jobServiceMoves)
        .set({ externalChannel: channel, externalOutcome: outcome })
        .where(eq(jobServiceMoves.id, recorded.moveId)),
    )
    return { filed: true, externalOutcome: outcome }
  } catch (error) {
    deps.log?.warn({ err: error, event: move.event, jobCardId: move.jobCardId }, 'a service move was not announced')
    return { filed: false, externalOutcome: null }
  }
}

async function attemptExternal(
  deps: { db: Database; messaging?: MessagingTransport },
  principal: Principal,
  recorded: { moveId: string; customerId: string; recipient: Recipient; text: { title: string; body: string } },
): Promise<{ outcome: ExternalOutcome; channel: MessagingChannel | null }> {
  const { recipient } = recorded
  if (!recipient.channel) return { outcome: 'no_channel', channel: null }
  const channel = recipient.channel
  if (!recipient.phone) return { outcome: 'no_phone', channel }
  const decision = await mayContact(deps.db, principal, {
    customerId: recorded.customerId,
    channel,
    event: 'service',
  })
  if (!decision.allowed) return { outcome: 'opted_out', channel }
  if (!deps.messaging) return { outcome: 'unavailable', channel }
  try {
    const result = await deps.messaging.dispatch({
      kind: 'message',
      channel,
      to: recipient.phone,
      body: `${recorded.text.title}. ${recorded.text.body}`,
      reference: { entity: 'job_service_move', id: recorded.moveId },
    })
    return { outcome: result.mock ? 'sent_mock' : 'accepted', channel }
  } catch (error) {
    if (error instanceof MessagingUnavailable) return { outcome: 'unavailable', channel }
    return { outcome: 'failed', channel }
  }
}
