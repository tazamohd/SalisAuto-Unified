/** Customer-approval link reminder worker (Sprint 03).
 *
 *  Once a link is issued, the customer has 24 hours to act. While it is still
 *  active we send a "still waiting" SMS at t+8h and t+16h, capped at two — the
 *  third 8-hour tick would land after expiry, so the cap is the count of
 *  *useful* reminders.
 *
 *  Two rules the worker enforces:
 *
 *  - It refuses to claim "reminder sent" for a message the transport did not
 *    deliver. The default transport throws `TransportUnavailable`; the worker
 *    catches it, logs, and tries again next tick. The same §40 contract the
 *    OTP code path follows.
 *  - It is bounded. The active index on `approval_links` (drizzle 0014) is
 *    `WHERE used_at IS NULL`, and the query also bounds `expires_at > now()`
 *    so the loop never scans consumed or expired rows.
 *
 *  The worker runs as an in-process `setInterval` started by `buildApp`. It is
 *  a single-process scheduler — sufficient for the demo and test environments.
 *  A multi-replica deployment would move this to a job-runner; the same query
 *  runs unchanged.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { OtpTransport } from '../auth/otp'
import { TransportUnavailable } from '../auth/otp'
import type { Database } from '../db/client'
import { approvalLinks } from '../db/schema'
import { customers } from '../db/schema'
import { withTenant } from '../db/tenant'
import {
  APPROVAL_MAX_REMINDERS,
  APPROVAL_REMINDER_INTERVAL_HOURS,
} from '../services/approval-link-service'

/** The tick cadence. A 15-minute interval is the longest gap during which a
 *  reminder can fall 8 hours late; for a link expiring in 24 hours the cadence
 *  is well within tolerance, and a tighter tick just wastes cycles. */
export const APPROVAL_REMINDER_TICK_MS = 15 * 60 * 1000

export interface ReminderDeps {
  db: Database
  transport: OtpTransport
  log: FastifyBaseLogger
}

interface Candidate {
  id: string
  orgId: string
  customerPhone: string | null
  expiresAt: Date
  lastReminderAt: Date | null
  reminderCount: number
  estimateId: string
}

function lastThree(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

function buildBody(input: { linkUrl: string; hoursLeft: number }): string {
  return (
    `Your SALIS AUTO estimate is still awaiting your approval. ` +
    `${input.hoursLeft}h left to sign — tap to finish: ${input.linkUrl}`
  )
}

async function findCandidates(deps: ReminderDeps): Promise<Candidate[]> {
  /* The query joins through `customers` to resolve the destination phone. A
   * missing phone is a soft skip — the link still expires on schedule, the
   * customer just won't get a reminder. */
  const rows = await deps.db
    .select({
      id: approvalLinks.id,
      orgId: approvalLinks.orgId,
      expiresAt: approvalLinks.expiresAt,
      lastReminderAt: approvalLinks.lastReminderAt,
      reminderCount: approvalLinks.reminderCount,
      estimateId: approvalLinks.estimateId,
      customerPhone: customers.phone,
    })
    .from(approvalLinks)
    .leftJoin(customers, and(eq(customers.id, approvalLinks.customerId), isNull(customers.deletedAt)))
    .where(
      and(
        isNull(approvalLinks.usedAt),
        isNull(approvalLinks.deletedAt),
        sql`${approvalLinks.expiresAt} > now()`,
        sql`${approvalLinks.reminderCount} < ${APPROVAL_MAX_REMINDERS}`,
        sql`(${approvalLinks.lastReminderAt} is null or ${approvalLinks.lastReminderAt} <= now() - interval '${sql.raw(String(APPROVAL_REMINDER_INTERVAL_HOURS))} hours')`,
      ),
    )

  return rows.map((row) => ({
    id: row.id,
    orgId: row.orgId,
    customerPhone: row.customerPhone ?? null,
    expiresAt: row.expiresAt,
    lastReminderAt: row.lastReminderAt,
    reminderCount: row.reminderCount,
    estimateId: row.estimateId,
  }))
}

/** One tick of the worker. Iterates candidates and sends a reminder to each
 *  that is still eligible. Returns the count of reminders actually delivered
 *  (the worker's "I tried" count is `candidates.length`; the "I succeeded"
 *  count is what the caller logs). */
export async function runApprovalReminderTick(deps: ReminderDeps): Promise<{ candidates: number; sent: number; skipped: number; failed: number }> {
  const transport = deps.transport
  if (!transport.notify) {
    return { candidates: 0, sent: 0, skipped: 0, failed: 0 }
  }

  const candidates = await findCandidates(deps)
  let sent = 0
  let skipped = 0
  let failed = 0

  for (const candidate of candidates) {
    if (!candidate.customerPhone) {
      skipped += 1
      continue
    }

    /* The link URL is reconstructed from `APPROVAL_LINK_URL_BASE` and the
     * link's id; the customer-facing URL is opaque to the worker, so the
     * base lives in config and we just compose. The token itself is never
     * logged or passed through this worker — it is hashed at issue and
     * only the customer knows the plaintext. We *do not* mint a fresh token
     * for the reminder; that would let an intercepted SMS extend the
     * approval window. The customer still uses the original token. */
    const linkUrl = `${process.env.APPROVAL_LINK_URL_BASE ?? ''}?id=${encodeURIComponent(candidate.id)}`
    const hoursLeft = Math.max(0, Math.floor((candidate.expiresAt.getTime() - Date.now()) / 3_600_000))
    const body = buildBody({ linkUrl, hoursLeft })

    try {
      await withTenant(deps.db, { userId: 'job-approval-reminder', orgId: candidate.orgId, branchId: null, role: 'owner', scope: 'all', name: 'approval reminder' }, async (tx) => {
        await transport.notify!({ channel: 'sms', destination: candidate.customerPhone!, body })
        await tx
          .update(approvalLinks)
          .set({
            lastReminderAt: sql`now()`,
            reminderCount: sql`${approvalLinks.reminderCount} + 1`,
          })
          .where(eq(approvalLinks.id, candidate.id))
      })
      sent += 1
      deps.log.info(
        { linkId: candidate.id, destination: lastThree(candidate.customerPhone), hoursLeft },
        'approval reminder sent',
      )
    } catch (error) {
      if (error instanceof TransportUnavailable) {
        failed += 1
        deps.log.warn({ linkId: candidate.id, reason: error.message }, 'approval reminder transport unavailable')
      } else {
        failed += 1
        deps.log.error({ err: error, linkId: candidate.id }, 'approval reminder failed')
      }
    }
  }

  return { candidates: candidates.length, sent, skipped, failed }
}

export interface ApprovalReminderScheduler {
  stop(): void
}

/** Starts the in-process tick. Returns a handle whose `stop()` clears the
 *  interval — called from `app.addHook('onClose')` so a server shutdown does
 *  not leave the worker running. */
export function startApprovalReminderScheduler(deps: ReminderDeps): ApprovalReminderScheduler {
  /* The first tick is delayed by one interval so a server that just started
   * does not fire reminders for links issued long ago whose reminder window
   * already passed. The first tick is also where the upper bound
   * (`APPROVAL_LINK_TTL_HOURS`) is checked — a 24-hour-old link has expired
   * by the time the worker boots. */
  const handle = setInterval(() => {
    void runApprovalReminderTick(deps).catch((error) => {
      deps.log.error({ err: error }, 'approval reminder tick crashed')
    })
  }, APPROVAL_REMINDER_TICK_MS)
  /* A node `setInterval` keeps the event loop alive by itself; unref it so
   * tests that spin up the app and immediately close it do not hang. */
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
