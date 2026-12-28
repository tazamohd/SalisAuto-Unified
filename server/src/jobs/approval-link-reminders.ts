/** Customer-approval link reminder worker (Sprint 03).
 *
 *  Once a link is issued, the customer has 24 hours to act. While it is still
 *  active we send a "still waiting" SMS at t+8h and t+16h, capped at two — the
 *  third 8-hour tick would land after expiry, so the cap is the count of
 *  *useful* reminders.
 *
 *  Seven rules the worker enforces:
 *
 *  - It refuses to claim "reminder sent" for a message the transport did not
 *    deliver. The default transport throws `TransportUnavailable`; the worker
 *    catches it, logs, and tries again next tick. The same §40 contract the
 *    OTP code path follows.
 *  - It is bounded. The active index on `approval_links` (drizzle 0014) is
 *    `WHERE used_at IS NULL`, and the query also bounds `expires_at > now()`
 *    so the loop never scans consumed or expired rows.
 *  - The first reminder waits a full interval from the link's *creation*, and
 *    each later one a full interval from the previous reminder
 *    (`coalesce(last_reminder_at, created_at)`). A fresh link is not nagged on
 *    the next tick.
 *  - Discovery is cross-tenant, and runs under one narrow, named grant: the
 *    `approval-reminder-job` principal (scope `external`), which drizzle 0075
 *    lets *read* `approval_links` and nothing else — it can write nothing, and
 *    reads no other table. Every candidate is then processed under its own
 *    org's tenant context, where the phone is resolved and the row updated.
 *  - The link in the SMS works. Only the token's hash is stored, so the worker
 *    cannot reconstruct the customer's original URL; it **rotates** the token
 *    instead — mints a fresh one, stores its hash in place of the old one and
 *    sends the new URL. The expiry is *not* moved, so a reminder never extends
 *    the approval window, and the link stays single-credential: the URL in
 *    the latest SMS is the one that works, and any earlier URL for the same
 *    link stops working (404, like any unknown token). The rotation and the
 *    reminder bookkeeping commit only if the provider accepted the message;
 *    a failed send rolls them back and the old URL stays live.
 *
 *  - The message is the registered reminder text, with the whole hours left,
 *    rounded down. A link with less than an hour left gets no reminder: the
 *    text cannot say so truthfully.
 *  - A customer who turned off estimate messages by SMS gets none, by the same
 *    rule the link itself was sent under (`notifications/customer-preferences`).
 *
 *  The worker runs as an in-process `setInterval` started by `buildApp`. It is
 *  a single-process scheduler — sufficient for the demo and test environments —
 *  and the tick takes the job's lease (`jobs/lease.ts`) before it sends
 *  anything, so a second API replica does not send the same reminder to the
 *  same customer. A separate job-runner remains the open item; the same query
 *  runs unchanged.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { OtpTransport } from '../auth/otp'
import { TransportUnavailable } from '../auth/otp'
import { RecipientNotAllowed } from '../integrations/test-recipients'
import type { Database } from '../db/client'
import { approvalLinks, customers, estimates } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import {
  APPROVAL_MAX_REMINDERS,
  APPROVAL_REMINDER_INTERVAL_HOURS,
  generateApprovalToken,
  hashToken,
} from '../services/approval-link-service'
import { renderEstimateReminderSms, unregisteredApprovalBase } from '../integrations/templates'
import { partitionRecipientsInTx } from '../notifications/customer-preferences'
import { withJobLease } from './lease'

/** The tick cadence. A 15-minute interval is the longest gap during which a
 *  reminder can fall 8 hours late; for a link expiring in 24 hours the cadence
 *  is well within tolerance, and a tighter tick just wastes cycles. */
export const APPROVAL_REMINDER_TICK_MS = 15 * 60 * 1000

export interface ReminderDeps {
  db: Database
  transport: OtpTransport
  log: FastifyBaseLogger
  /** The customer-facing page, minus the token — the same base the issue
   *  route builds its URL from (`APPROVAL_LINK_URL_BASE`). */
  publicUrlBase: string
}

/** The discovery principal. Scope `external` with this exact user id is what
 *  drizzle 0075's `r_external` on `approval_links` admits for reads — and
 *  `approval_links` is the only table that admits it, so this context sees
 *  link rows across tenants and nothing else; its `WITH CHECK` admits no
 *  writes. The user id is not a ULID, so no signed-in request can carry it.
 *  The org id is a placeholder no tenant has: every other table's `p_tenant`
 *  matches nothing under it. */
export const reminderDiscoveryPrincipal: Principal = {
  userId: 'approval-reminder-job',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'approval reminder discovery',
}

interface Candidate {
  id: string
  orgId: string
  expiresAt: Date
  reminderCount: number
  estimateId: string
}

function lastThree(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

async function findCandidates(deps: ReminderDeps): Promise<Candidate[]> {
  /* Only `approval_links` is read here — the phone is resolved per candidate,
   * under that candidate's own org, because no other table is visible to the
   * discovery principal (and must not be). */
  return withTenant(deps.db, reminderDiscoveryPrincipal, async (tx) =>
    tx
      .select({
        id: approvalLinks.id,
        orgId: approvalLinks.orgId,
        expiresAt: approvalLinks.expiresAt,
        reminderCount: approvalLinks.reminderCount,
        estimateId: approvalLinks.estimateId,
      })
      .from(approvalLinks)
      .where(
        and(
          isNull(approvalLinks.usedAt),
          isNull(approvalLinks.deletedAt),
          sql`${approvalLinks.expiresAt} > now()`,
          sql`${approvalLinks.reminderCount} < ${APPROVAL_MAX_REMINDERS}`,
          /* The first reminder is due one interval after the link was
           * created, each later one an interval after the previous. */
          sql`coalesce(${approvalLinks.lastReminderAt}, ${approvalLinks.createdAt}) <= now() - make_interval(hours => ${APPROVAL_REMINDER_INTERVAL_HOURS})`,
        ),
      ),
  )
}

/** The customer's phone, or null when there is no number or they turned
 *  estimate messages off. Resolved through the estimate — the authoritative
 *  customer link (a link row issued before the `customer_id` fix carries the
 *  issuing staff member's id there, not a customer's). */
async function reachablePhone(tx: Tx, estimateId: string): Promise<string | null> {
  const [row] = await tx
    .select({ id: customers.id, phone: customers.phone })
    .from(estimates)
    .innerJoin(customers, and(eq(customers.id, estimates.customerId), isNull(customers.deletedAt)))
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
  if (!row?.phone) return null
  const { allowed } = await partitionRecipientsInTx(tx, { customerIds: [row.id], channel: 'sms', event: 'estimate' })
  return allowed.has(row.id) ? row.phone : null
}

/** One tick of the worker. Iterates candidates and sends a reminder to each
 *  that is still eligible. Returns the count of reminders actually delivered
 *  (the worker's "I tried" count is `candidates.length`; the "I succeeded"
 *  count is what the caller logs).
 *
 *  The whole tick runs under the job's lease (`jobs/lease.ts`): a reminder is
 *  a message to a customer, and a second API replica sending the same one is
 *  a customer told twice. */
export async function runApprovalReminderTick(deps: ReminderDeps): Promise<{
  candidates: number
  sent: number
  skipped: number
  failed: number
  leaseDenied?: boolean
}> {
  const transport = deps.transport
  if (!transport.notify) {
    return { candidates: 0, sent: 0, skipped: 0, failed: 0 }
  }

  const leased = await withJobLease(deps.db, 'approval-reminders', () => remindEachCandidate(deps))
  if (!leased.acquired) {
    deps.log.info({ job: 'approval-reminders' }, 'approval reminder tick skipped — another process holds the lease')
    return { candidates: 0, sent: 0, skipped: 0, failed: 0, leaseDenied: true }
  }
  return leased.result!
}

async function remindEachCandidate(deps: ReminderDeps): Promise<{
  candidates: number
  sent: number
  skipped: number
  failed: number
}> {
  const transport = deps.transport
  const candidates = await findCandidates(deps)
  let sent = 0
  let skipped = 0
  let failed = 0

  const base = deps.publicUrlBase
  const unregistered = candidates.length > 0 ? unregisteredApprovalBase(base) : null
  if (unregistered) deps.log.warn({ job: 'approval-reminders' }, unregistered)

  for (const candidate of candidates) {
    const hoursLeft = Math.floor((candidate.expiresAt.getTime() - Date.now()) / 3_600_000)
    if (hoursLeft < 1) {
      skipped += 1
      continue
    }

    try {
      const outcome = await withTenant(deps.db, systemPrincipal(candidate.orgId, 'job-approval-reminder'), async (tx) => {
        const phone = await reachablePhone(tx, candidate.estimateId)
        /* A soft skip — the link still expires on schedule, the customer just
         * won't get a reminder. */
        if (!phone) return { kind: 'skipped' as const }

        /* Rotate the credential (see the header). The guard on `used_at`,
         * `expires_at` and the reminder count makes a concurrent tick — or a
         * sign that landed since discovery — a clean no-op rather than a
         * second reminder or a rotated token on a consumed link. */
        const token = generateApprovalToken()
        const [rotated] = await tx
          .update(approvalLinks)
          .set({
            tokenHash: hashToken(token),
            lastReminderAt: sql`now()`,
            reminderCount: sql`${approvalLinks.reminderCount} + 1`,
          })
          .where(
            and(
              eq(approvalLinks.id, candidate.id),
              isNull(approvalLinks.usedAt),
              sql`${approvalLinks.expiresAt} > now()`,
              eq(approvalLinks.reminderCount, candidate.reminderCount),
              /* Answered at the counter, or changed since the link was sent:
               * nothing is left to remind the customer about, and a link to a
               * changed estimate no longer opens. */
              sql`exists (select 1 from ${estimates} where ${estimates.id} = ${candidate.estimateId} and ${estimates.version} = ${approvalLinks.estimateVersion} and ${estimates.customerSignedAt} is null)`,
            ),
          )
          .returning({ id: approvalLinks.id })
        if (!rotated) return { kind: 'skipped' as const }

        /* Inside the transaction on purpose: if the provider refuses, the
         * throw rolls the rotation back and the customer's current URL keeps
         * working. The token itself is never logged. */
        await transport.notify!({ channel: 'sms', destination: phone, body: renderEstimateReminderSms({ base, token, hours: hoursLeft }) })
        return { kind: 'sent' as const, phone }
      })

      if (outcome.kind === 'skipped') {
        skipped += 1
        continue
      }
      sent += 1
      deps.log.info(
        { linkId: candidate.id, destination: lastThree(outcome.phone), hoursLeft },
        'approval reminder sent',
      )
    } catch (error) {
      failed += 1
      if (error instanceof TransportUnavailable || error instanceof RecipientNotAllowed) {
        deps.log.warn({ linkId: candidate.id, reason: error.message }, 'approval reminder transport unavailable')
      } else {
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
