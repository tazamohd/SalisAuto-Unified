/** A gate pass — the one-time permission for a vehicle to leave the yard (MM-09).
 *
 *  Two things live here that the generic collection router cannot do:
 *
 *  1. **Issuing** a pass (`POST /job-cards/:id/gate-pass`). The pass is born
 *     from the job card in the URL and takes its vehicle, customer and job
 *     code from the job card itself — never from a request body, because the
 *     body of a request at the delivery desk is the one place a wrong id
 *     would release the wrong car.
 *
 *  2. **Spending** it (`POST /gate-passes/scan`). The guard's scan is the
 *     only thing that moves a pass from `issued` to `used`, and it does so
 *     with one conditional `UPDATE ... WHERE status = 'issued'`. The pass is
 *     therefore single-use under concurrency, not just in sequence: two
 *     guards scanning the same code at the same moment produce one exit and
 *     one conflict, never two exits.
 *
 *  There is no `PATCH` on this collection (`gatePassUpdate` is `z.never()`),
 *  so no other route can mark a vehicle out either.
 *
 *  Both routes are gated on `jobcards:e`, the same grant the delivery
 *  hand-off (`server/src/routes/delivery.ts`) and the job-card transition
 *  already require: releasing a customer's vehicle is the advisor's own edit
 *  to the job, not the creation of a new one.
 */
import { randomBytes } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { GATE_PASS_VALIDITY_HOURS, fleetCollector, gatePassScanBody, type CustomerGatePassResponse } from '@salis/contract'
import { GATE_PASS_PAYMENT_DECISION, checkGatePassRelease, defaultKind } from '@salis/contract/rules'
import type { InvoiceKind } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { gatePasses, invoices } from '../db/schema'
import { systemPrincipal, withTenant, type Principal } from '../db/tenant'
import { ApiError, badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { readOrgDecision } from './org-decisions'
import { CUSTOMER, requirePersona } from './portal'
import { jobInvoiceSettlement } from './stage-gates'
import { onAccountStanding } from '../accounting/on-account'
import { latestGatePass, presentCustomerPass } from '../services/customer-gate-pass'
import { fleetGatePass, type FleetGatePassOutcome } from '../services/fleet/desk'
import { parseFleetBody, pickupCodeWrong } from './fleet-flow'
import type { BillingIssuers } from './billing'
import type { ZatcaService } from '../zatca/service'
import { assertZatcaReady, setDraftKind } from '../services/billing'
import { allocateDeductiblePayment } from '../services/insurance/claims'

export interface GatePassRouteDeps extends RouteDeps {
  zatca?: ZatcaService
  /** The invoice issue flow of `routes/invoices.ts`; without it the card's
   *  drafts are left for the desk to submit. */
  issuers?: BillingIssuers
}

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

function passesDef() {
  const found = collectionByKey('gatePasses')
  if (!found) throw new Error('collection "gatePasses" is not registered')
  return found
}

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

export function registerGatePassRoutes(app: FastifyInstance, deps: GatePassRouteDeps): void {
  /** Gap A (C5/C6): once the car has a pass, the card's draft invoices are
   *  queued for ZATCA through billing's own submit path (sign, chain, queue).
   *  ZATCA not configured for the tenant: they stay drafts, in billing's
   *  existing not-configured state, and nothing is pretended. A refused issue
   *  (an approval ceiling, a missing buyer field) leaves that draft for the
   *  desk; the pass already stands. */
  async function queueCardInvoices(request: FastifyRequest, principal: Principal, jobCardId: string): Promise<void> {
    const issuers = deps.issuers
    if (!issuers) return
    const drafts = await withTenant(deps.db, principal, async (tx) => {
      try {
        await assertZatcaReady(deps.zatca, tx, principal.orgId)
      } catch {
        return []
      }
      const rows = await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.jobCardId, jobCardId), eq(invoices.status, 'draft'), isNull(invoices.zatcaStatus), isNull(invoices.deletedAt)))
      const ready: { id: string; kind: InvoiceKind }[] = []
      for (const row of rows) {
        const kind = (row.invoiceKind as InvoiceKind | null) ?? defaultKind(row.buyerVatNumber)
        try {
          await tx.transaction((sp) => setDraftKind(sp as unknown as typeof tx, principal, row, kind))
          ready.push({ id: row.id, kind })
        } catch (cause) {
          request.log.warn({ err: cause, invoiceId: row.id }, 'gate pass: draft left for the desk')
        }
      }
      return ready
    })
    for (const draft of drafts) {
      await issuers.issueInvoice(request, principal, draft.id, { kind: draft.kind }).catch((cause: unknown) => {
        request.log.warn({ err: cause, invoiceId: draft.id }, 'gate pass: ZATCA submission left for the desk')
      })
    }
    if (drafts.length > 0) {
      await withTenant(deps.db, principal, (tx) => allocateDeductiblePayment(tx, principal, jobCardId, metaOf(request))).catch((cause: unknown) => {
        request.log.warn({ err: cause, jobCardId }, 'gate pass: deductible allocation left for finance')
      })
    }
  }

  /** `POST /job-cards/:id/gate-pass` — issue a pass for a job card.
   *
   *  Idempotent in the way a desk needs it to be: a job card may hold one
   *  *unspent* pass at a time, and asking again returns that same pass rather
   *  than a second code the customer would then have to choose between. Once
   *  the pass has been spent (or has expired), a new one can be issued — a
   *  car that comes back for a second visit leaves with a second exit, and
   *  the first exit stays on the record. */
  app.post('/job-cards/:id/gate-pass', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id: jobCardIdParam } = request.params as { id: string }

    const outcome = await withTenant(deps.db, principal, async (tx): Promise<
      | { row: Record<string, unknown>; created: boolean; fleet?: undefined }
      | { fleet: FleetGatePassOutcome; row?: undefined; created?: undefined }
    > => {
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

      /* C5 (G4): a fleet card leaves only to a collector with the fleet's
       * pickup code, inside the fleet's credit terms. Its own checks replace
       * the counter settlement below. */
      if (job.payerType === 'fleet') {
        const collector = parseFleetBody(fleetCollector, request.body)
        return { fleet: await fleetGatePass(tx, principal, jobCardId, collector, metaOf(request)) }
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
          ? await withTenant(deps.db, systemPrincipal(principal.orgId, principal.userId), (ledgerTx) =>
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
      const existing = await tx
        .select()
        .from(gatePasses)
        .where(
          and(
            eq(gatePasses.jobCardId, jobCardId),
            eq(gatePasses.status, 'issued'),
            gt(gatePasses.expiresAt, now),
            isNull(gatePasses.deletedAt),
          ),
        )
        .limit(1)
      if (existing.length > 0) {
        return { row: existing[0] as Record<string, unknown>, created: false }
      }

      const expiresAt = new Date(now.getTime() + GATE_PASS_VALIDITY_HOURS * 60 * 60 * 1000)
      const [row] = await tx
        .insert(gatePasses)
        .values({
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
        .returning()
      if (!row) throw notFound('Gate pass')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'gate_pass',
        entityId: String((row as { id: string }).id),
        after: { ...(row as Record<string, unknown>), event: 'gate_pass_issued' },
        ...metaOf(request),
      })
      return { row: row as Record<string, unknown>, created: true }
    })

    if (outcome.fleet) {
      /* The wrong code is on record and the fleet was told; now refuse. */
      if (outcome.fleet.kind === 'wrong_code') throw pickupCodeWrong()
      await queueCardInvoices(request, principal, jobCardIdParam)
      reply.code(outcome.fleet.created ? 201 : 200)
      return outcome.fleet.result
    }
    if (outcome.created) await queueCardInvoices(request, principal, String(outcome.row.jobCardId ?? jobCardIdParam))
    reply.code(outcome.created ? 201 : 200)
    return presentRow(passesDef(), principal, outcome.row)
  })

  /** `POST /gate-passes/scan` — the guard's scanner. Spends the pass and
   *  marks the vehicle out of the yard.
   *
   *  The consumption is one conditional `UPDATE`: `WHERE status = 'issued'`.
   *  If it returns no row, someone else spent the pass first, and the answer
   *  is a conflict rather than a second exit. */
  app.post('/gate-passes/scan', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = gatePassScanBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid gate pass code.', issue?.path.join('.'))
    }
    const code = parsed.data.code

    const scanned = await withTenant(deps.db, principal, async (tx) => {
      /* Under the caller's own RLS: a pass from another tenant is invisible
       * here, so it 404s — the same answer as a code that never existed. */
      const [row] = await tx
        .select()
        .from(gatePasses)
        .where(and(eq(gatePasses.code, code), isNull(gatePasses.deletedAt)))
        .limit(1)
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

      const [spent] = await tx
        .update(gatePasses)
        .set({ status: 'used', usedAt: new Date(), usedBy: principal.userId })
        .where(and(eq(gatePasses.id, String(row.id)), eq(gatePasses.status, 'issued'), isNull(gatePasses.deletedAt)))
        .returning()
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
        ...metaOf(request),
      })
      return spent as Record<string, unknown>
    })

    reply.code(200)
    return presentRow(passesDef(), principal, scanned)
  })

  /** `GET /portal/customer/job-cards/:id/gate-pass` — the customer's own pass
   *  (`customerGatePassResponse`), for the portal and the customer app.
   *
   *  No predicate here names the customer: `job_cards.r_self` decides which
   *  cards are theirs and `gate_passes.r_self` narrows the pass to those, so a
   *  card of somebody else's is a 404, the same as one that does not exist.
   *  The latest pass is returned, spent or not; `pass: null` until one is
   *  issued. Staff are refused by the persona gate — they read passes through
   *  the `gatePasses` collection. */
  app.get('/portal/customer/job-cards/:id/gate-pass', async (request): Promise<CustomerGatePassResponse> => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    const { id: jobCardIdParam } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await findOne(tx, jobsDef(), jobCardIdParam)
      const row = await latestGatePass(tx, String(job.id))
      return { pass: row ? presentCustomerPass(row) : null }
    })
  })
}
