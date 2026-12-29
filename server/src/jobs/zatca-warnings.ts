/** Warnings before a ZATCA time limit is missed (WF13).
 *
 *  Three things are told to the owner, managers and accountants, each once:
 *
 *  - a document still waiting with under six hours of its 24 left
 *    (`deadline_warned_at`);
 *  - the same document once the limit has passed (`overdue_warned_at`). One
 *    first seen after the limit is told about once, as past it;
 *  - a live unit's certificate with under thirty days left
 *    (`certificate_warned_at`).
 *
 *  The thresholds are `ZATCA_DEADLINE_WARNING_HOURS` and
 *  `ZATCA_CERTIFICATE_WARNING_DAYS` in the contract — the on-call alerts A-14
 *  and A-15 — and the E-invoicing page judges with the same ones.
 *
 *  The worker keeps the rules of `jobs/stuck-jobs.ts`: one cross-tenant read
 *  that lists org ids, everything else under that org's own principal; one
 *  replica at a time through the job lease (this worker only talks to the
 *  database, so holding one is safe); the mark and its inbox row in one
 *  transaction, so a crash neither loses a warning nor repeats it; pushes
 *  after the commit; one organization's failure does not stop the rest.
 *
 *  The mark is conditional on the document still being `pending` and the unit
 *  not revoked, so an answer that arrives in the same moment wins. */
import { and, eq, isNotNull, isNull, lt, lte, ne, or, type SQL } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import { zatcaCertificateWarningBefore, zatcaDeadlineStage, zatcaDeadlineWarningBefore } from '@salis/contract'
import type { Database } from '../db/client'
import { dayInZone, orgTimeZone } from '../db/org-timezone'
import { creditNotes, debitNotes, invoices, zatcaEgsUnits, zatcaSubmissions } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { events, type FiledEvent, type Notifier } from '../notifications/events'
import { withJobLease } from './lease'

/** Every five minutes, against a six-hour warning. */
export const ZATCA_WARNING_TICK_MS = 5 * 60 * 1000

const ACTOR_ID = 'job-zatca-warnings'

/** Scope `platform`, admitted across tenants by `p_tenant`. Lists org ids
 *  only and never writes. */
const discoveryPrincipal: Principal = {
  userId: ACTOR_ID,
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'zatca warning discovery',
}

/** Waiting documents with a warning still to give at `now`. */
const submissionDue = (now: Date): SQL =>
  and(
    eq(zatcaSubmissions.status, 'pending'),
    or(
      and(lt(zatcaSubmissions.deadlineAt, zatcaDeadlineWarningBefore(now)), isNull(zatcaSubmissions.deadlineWarnedAt)),
      and(lte(zatcaSubmissions.deadlineAt, now), isNull(zatcaSubmissions.overdueWarnedAt)),
    ),
  )!

/** Live units whose certificate has a warning still to give at `now`. */
const certificateDue = (now: Date): SQL =>
  and(
    ne(zatcaEgsUnits.status, 'revoked'),
    isNotNull(zatcaEgsUnits.certificateExpiresAt),
    lt(zatcaEgsUnits.certificateExpiresAt, zatcaCertificateWarningBefore(now)),
    isNull(zatcaEgsUnits.certificateWarnedAt),
  )!

export interface ZatcaWarningDeps {
  db: Database
  notifier: Notifier
  log?: Pick<FastifyBaseLogger, 'info' | 'error'>
}

/** The document's own code and branch: all the warning says about it. */
async function documentRef(
  tx: Tx,
  documentType: string,
  documentId: string,
): Promise<{ code: string; branchId: string | null } | undefined> {
  const table = documentType === 'credit_note' ? creditNotes : documentType === 'debit_note' ? debitNotes : invoices
  const [row] = await tx
    .select({ code: table.code, branchId: table.branchId })
    .from(table)
    .where(eq(table.id, documentId))
  return row
}

/** Gives one organization the warnings it is due at `now`. Returns how many. */
export async function warnOrganization(deps: ZatcaWarningDeps, orgId: string, now: Date = new Date()): Promise<number> {
  const filed = await withTenant(deps.db, systemPrincipal(orgId, ACTOR_ID), async (tx) => {
    const out: FiledEvent[] = []

    const waiting = await tx
      .select()
      .from(zatcaSubmissions)
      .where(and(eq(zatcaSubmissions.orgId, orgId), submissionDue(now)))
      .orderBy(zatcaSubmissions.deadlineAt)
    for (const row of waiting) {
      const passed = zatcaDeadlineStage(row.deadlineAt, now) === 'passed'
      const [marked] = await tx
        .update(zatcaSubmissions)
        .set({
          deadlineWarnedAt: row.deadlineWarnedAt ?? now,
          ...(passed ? { overdueWarnedAt: now } : {}),
        })
        .where(and(eq(zatcaSubmissions.id, row.id), submissionDue(now)))
        .returning({ id: zatcaSubmissions.id })
      if (!marked) continue
      const document = await documentRef(tx, row.documentType, row.documentId)
      if (!document) throw new Error(`zatca submission ${row.id} names a document that is not there`)
      out.push(
        await deps.notifier.fileInTx(
          tx,
          { orgId, branchId: document.branchId },
          passed ? events.zatcaDeadlinePassed(document.code) : events.zatcaDeadlineClose(document.code),
        ),
      )
    }

    const units = await tx
      .update(zatcaEgsUnits)
      .set({ certificateWarnedAt: now })
      .where(and(eq(zatcaEgsUnits.orgId, orgId), certificateDue(now)))
      .returning({ commonName: zatcaEgsUnits.commonName, expiresAt: zatcaEgsUnits.certificateExpiresAt })
    for (const unit of units) {
      const day = dayInZone(await orgTimeZone(tx, orgId), unit.expiresAt!)
      out.push(await deps.notifier.fileInTx(tx, { orgId, branchId: null }, events.zatcaCertificateExpiring(unit.commonName, day)))
    }
    return out
  })
  for (const entry of filed) await deps.notifier.deliver(entry)
  return filed.length
}

async function organizationsToWarn(db: Database, now: Date): Promise<string[]> {
  return withTenant(db, discoveryPrincipal, async (tx) => {
    const submissions = await tx
      .selectDistinct({ orgId: zatcaSubmissions.orgId })
      .from(zatcaSubmissions)
      .where(submissionDue(now))
    const units = await tx.selectDistinct({ orgId: zatcaEgsUnits.orgId }).from(zatcaEgsUnits).where(certificateDue(now))
    return [...new Set([...submissions, ...units].map((row) => row.orgId))]
  })
}

export interface ZatcaWarningResult {
  tenants: number
  warned: number
  failures: number
  leaseDenied?: boolean
}

export async function runZatcaWarningTick(deps: ZatcaWarningDeps, now: Date = new Date()): Promise<ZatcaWarningResult> {
  const leased = await withJobLease(deps.db, 'zatca-warnings', async () => {
    const orgIds = await organizationsToWarn(deps.db, now)
    const total: ZatcaWarningResult = { tenants: orgIds.length, warned: 0, failures: 0 }
    for (const orgId of orgIds) {
      try {
        total.warned += await warnOrganization(deps, orgId, now)
      } catch (error) {
        total.failures += 1
        deps.log?.error({ err: error, orgId }, 'zatca warnings failed for a tenant')
      }
    }
    return total
  })
  return leased.result ?? { tenants: 0, warned: 0, failures: 0, leaseDenied: true }
}

export interface ZatcaWarningScheduler {
  /** Cancels the timer and waits for a tick in flight, so it commits or rolls
   *  back before the pool closes. */
  stop(): Promise<void>
}

export function startZatcaWarningScheduler(
  deps: ZatcaWarningDeps,
  everyMs: number = ZATCA_WARNING_TICK_MS,
): ZatcaWarningScheduler {
  let stopped = false
  let running: Promise<void> | null = null
  const tick = (): void => {
    if (stopped || running) return
    running = runZatcaWarningTick(deps)
      .then(() => undefined)
      .catch((error: unknown) => {
        deps.log?.error({ err: error }, 'zatca warning tick crashed')
      })
      .finally(() => {
        running = null
      })
  }
  const handle = setInterval(tick, everyMs)
  handle.unref?.()
  return {
    async stop() {
      stopped = true
      clearInterval(handle)
      await running
    },
  }
}
