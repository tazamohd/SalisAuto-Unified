/** Gate pass rules (MM-09): issuing the one-time exit permission for a job
 *  card, spending it at the gate, and the customer's view of their own pass.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `gate-pass.repository.ts`. The route has already checked the grant
 *  (`jobcards:e`, or the customer persona) and parsed the request before any
 *  of this runs. Why the pass is born from the job card and why the scan is
 *  single-use under concurrency is written at the top of `routes/gate-pass.ts`.
 */
import { randomBytes } from 'node:crypto'
import { ulid } from 'ulid'
import { GATE_PASS_VALIDITY_HOURS, fleetCollector, type CustomerGatePassResponse } from '@salis/contract'
import { GATE_PASS_PAYMENT_DECISION, checkGatePassRelease } from '@salis/contract/rules'
import { onAccountStanding } from '../../accounting/on-account'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, badRequest, conflict, notFound } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import { latestGatePass, presentCustomerPass } from '../../services/customer-gate-pass'
import { fleetGatePass, type FleetGatePassOutcome } from '../../services/fleet/desk'
import { jobInvoiceSettlement } from '../../services/invoice-settlement'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './gate-pass.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Crockford base32 minus the letters a shop floor misreads as numbers
 *  (`I`/`L` for `1`, `O` for `0`) — the code is read off a phone screen at a
 *  barrier, sometimes in daylight, sometimes by someone who is not the
 *  customer. */
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Ten characters of a 32-symbol alphabet — 50 bits, which no one guesses
 *  and no one retypes by hand. */
const CODE_LENGTH = 10

function newPassCode(): string {
  const bytes = randomBytes(CODE_LENGTH)
  let code = ''
  for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
  return code
}

/** The stages from which a vehicle may leave. Before `delivery` the work is
 *  still in the workshop and the car is not the customer's to collect; from
 *  `delivery` on, the hand-off is what the pass releases. */
const RELEASABLE_STAGES: readonly string[] = ['delivery', 'invoiced', 'closed']

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/* ──────────────────────────────────────────────────────────────── issue */

export interface IssuedPass {
  fleet?: undefined
  row: Record<string, unknown>
  /** False when the job card's unspent pass was handed back instead. */
  created: boolean
}

/** Issues a pass for the job card `jobCardIdParam`, or returns its unspent
 *  one.
 *
 *  Idempotent in the way a desk needs it to be: a job card may hold one
 *  *unspent* pass at a time, and asking again returns that same pass rather
 *  than a second code the customer would then have to choose between. Once
 *  the pass has been spent (or has expired), a new one can be issued — a
 *  car that comes back for a second visit leaves with a second exit, and
 *  the first exit stays on the record.
 *
 *  A fleet card (C5) goes by the fleet's own terms: `body` names the collector
 *  and the pickup code, and the outcome is the fleet desk's.
 *
 *  `db` opens the read-only, organization-wide transaction the on-account
 *  standing is summed in. */
export async function issueGatePass(
  db: Database,
  tx: Tx,
  principal: Principal,
  jobCardIdParam: string,
  meta: AuditMeta = {},
  body: unknown = undefined,
): Promise<IssuedPass | { fleet: FleetGatePassOutcome }> {
  /* Under the caller's own RLS: a job card that is not visible to them
   * (wrong tenant, wrong branch) 404s here rather than at the insert. */
  const job = await findOne(tx, jobsDef(), jobCardIdParam)
  const jobCardId = String(job.id)

  const stage = String(job.stage ?? '')
  if (!RELEASABLE_STAGES.includes(stage)) {
    throw conflict(
      `This job card is at the "${stage}" stage. A gate pass can be issued once the vehicle is ready for collection.`,
    )
  }

  /* C5 (G4): a fleet card leaves only to a collector with the fleet's pickup
   * code, inside the fleet's credit terms. Its own checks replace the counter
   * settlement below. */
  if (job.payerType === 'fleet') {
    const collector = fleetCollector.safeParse(body ?? {})
    if (!collector.success) {
      const issue = collector.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid collector.', issue?.path.join('.'))
    }
    return { fleet: await fleetGatePass(tx, principal, jobCardId, collector.data, meta) }
  }

  /* Phase 6 (D-221): the car leaves once the money is in. On unless the
   * garage switched it off to release on account. Checked before the
   * idempotent re-read below, so a pass issued while the rule was off is
   * not handed out again once it is back on and the card owes money. */
  const requiresPayment = (await readOrgDecision(tx, principal.orgId, GATE_PASS_PAYMENT_DECISION)) ?? true
  const settlement = requiresPayment ? await jobInvoiceSettlement(tx, jobCardId) : { issuedInvoices: 0, unpaidInvoices: 0 }
  /* Finance F1-07 (D1): a corporate, insurer or fleet customer within its
   * credit limit takes the car on account while its invoices are open.
   * The limit is the organization's, so what is open is summed across
   * every branch (a read-only, org-wide transaction); the caller's own
   * transaction still decides which job card and invoices it may see. */
  const standing =
    requiresPayment && settlement.unpaidInvoices > 0
      ? await withTenant(db, systemPrincipal(principal.orgId, principal.userId), (ledgerTx) =>
          onAccountStanding(tx, principal.orgId, typeof job.customerId === 'string' ? job.customerId : null, {
            jobCardId,
            ledgerTx,
          }),
        )
      : null
  const release = checkGatePassRelease({
    requiresPayment,
    ...settlement,
    onAccountEligible: standing?.eligible ?? false,
    creditLimitExceeded: standing?.exceeded ?? false,
    creditLimitHalalas: standing?.creditLimitHalalas ?? null,
    openReceivableHalalas: standing?.openReceivableHalalas ?? 0,
  })
  if (release) {
    throw new ApiError('rule_violated', release.message, { field: release.field, messages: release.messages })
  }

  const now = new Date()
  const existing = await repo.findUnspentPass(tx, jobCardId, now)
  if (existing) {
    return { row: existing as Record<string, unknown>, created: false }
  }

  const expiresAt = new Date(now.getTime() + GATE_PASS_VALIDITY_HOURS * 60 * 60 * 1000)
  const row = await repo.insertPass(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    jobCardId,
    code: newPassCode(),
    status: 'issued',
    expiresAt,
    usedAt: null,
    usedBy: null,
    vehicleLabel: (job.vehicleLabel as string | null) ?? null,
    customerName: (job.customerName as string | null) ?? null,
    jobCardCode: (job.code as string | null) ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  if (!row) throw notFound('Gate pass')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'gate_pass',
    entityId: String((row as { id: string }).id),
    after: { ...(row as Record<string, unknown>), event: 'gate_pass_issued' },
    ...meta,
  })
  return { row: row as Record<string, unknown>, created: true }
}

/* ───────────────────────────────────────────────────────────────── scan */

/** Spends the pass with this code and marks the vehicle out of the yard.
 *
 *  The consumption is one conditional `UPDATE`: `WHERE status = 'issued'`.
 *  If it returns no row, someone else spent the pass first, and the answer
 *  is a conflict rather than a second exit. */
export async function scanGatePass(
  tx: Tx,
  principal: Principal,
  code: string,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  /* Under the caller's own RLS: a pass from another tenant is invisible
   * here, so it 404s — the same answer as a code that never existed. */
  const row = await repo.findPassByCode(tx, code)
  if (!row) throw notFound('Gate pass')

  const usedAt = row.usedAt ? new Date(row.usedAt as string | Date) : null
  if (row.status === 'used') {
    throw conflict(
      `This gate pass was already used at ${usedAt ? usedAt.toISOString() : 'an earlier time'}.`,
    )
  }
  const expiresAt = new Date(row.expiresAt as string | Date)
  if (expiresAt.getTime() <= Date.now()) {
    throw conflict(`This gate pass expired at ${expiresAt.toISOString()}. Issue a new one.`)
  }

  const spent = await repo.spendPass(tx, String(row.id), principal.userId, new Date())
  if (!spent) {
    /* Somebody spent it between the read above and this write. The
     * conditional `UPDATE` is the single-use guarantee; this is the
     * branch that proves it. */
    throw conflict('This gate pass was already used.')
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'gate_pass',
    entityId: String((spent as { id: string }).id),
    before: { ...(row as Record<string, unknown>), event: 'gate_pass_issued' },
    after: { ...(spent as Record<string, unknown>), event: 'vehicle_released' },
    reason: 'vehicle released at the gate',
    ...meta,
  })
  return spent as Record<string, unknown>
}

/* ──────────────────────────────────────────────────────────── customer */

/** The customer's own pass for the job card: the latest one, spent or not;
 *  `pass: null` until one is issued.
 *
 *  No predicate here names the customer: `job_cards.r_self` decides which
 *  cards are theirs and `gate_passes.r_self` narrows the pass to those, so a
 *  card of somebody else's is a 404, the same as one that does not exist. */
export async function readCustomerGatePass(tx: Tx, jobCardIdParam: string): Promise<CustomerGatePassResponse> {
  const job = await findOne(tx, jobsDef(), jobCardIdParam)
  const row = await latestGatePass(tx, String(job.id))
  return { pass: row ? presentCustomerPass(row) : null }
}
