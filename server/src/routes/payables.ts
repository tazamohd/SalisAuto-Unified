/** Accounts payable: supplier bills, the payments against them, and the aging
 *  summary the Accounts Payable screen reads (BLK-013, Batch 4 pack S).
 *
 *  Why bespoke routes. The `supplierBills` collection is read-only through the
 *  generic router (registry.ts says why: a generic PATCH or DELETE would move
 *  a posted bill's money or remove it with its journal entry left behind), so
 *  every write is a named action here, modelled on `routes/expenses.ts` and
 *  the credit-note routes in `routes/invoices.ts`:
 *
 *   - create  POST  /accounting/supplier-bills              accounting:c   → draft
 *   - edit    PATCH /accounting/supplier-bills/:id          accounting:e   draft only
 *   - post    POST  /accounting/supplier-bills/:id/post     accounting:a   draft → posted
 *   - pay     POST  /accounting/supplier-bills/:id/payments payments:c + accounting:v → partially_paid | paid
 *   - void    POST  /accounting/supplier-bills/:id/void     draft: accounting:e; posted: accounting:a
 *   - read    GET   /accounting/supplier-bills/:id/payments accounting:v
 *   - lines   GET   /accounting/supplier-bills/:id/lines    accounting:v
 *   - summary GET   /accounting/payables/summary            accounting:v
 *
 *  Paying requires an `Idempotency-Key` (400 without), because it moves
 *  money; a draft's creation takes one optionally.
 *
 *  This file is the HTTP layer: it parses, checks the caller's grants and
 *  presents. The rules, the postings and the lock order are in
 *  `modules/payables/payables.service.ts`, the queries in
 *  `payables.repository.ts`. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  AP_AGING_BUCKETS,
  IDEMPOTENCY_HEADER,
  IF_MATCH_VERSION_HEADER,
  formatSar,
  idempotencyKey as idempotencyKeySchema,
  supplierBillPaymentCreate,
  supplierBillVoid,
} from '@salis/contract'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { ceilingHalalas, hasPermission, requirePermission } from '../security/permissions'
import { assertNotImpersonating, isImpersonating } from '../security/impersonation'
import { count } from '../present'
import {
  billOrderLines,
  billPayments,
  billWriter,
  createBill,
  draftsAuthoredByCaller,
  payBill,
  payablesSummary,
  postBill,
  riyadhToday,
  updateBill,
  voidBill,
  type BillPaymentRecord,
  type BillRecord,
} from '../modules/payables/payables.service'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'accounting'
/** The ceiling a supplier payment is held under; `canPay` below reports it. */
const PAY_APPROVAL_MODULE = 'approvals'

function billsDef() {
  const found = collectionByKey('supplierBills')
  if (!found) throw new Error('collection "supplierBills" is not registered')
  return found
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function realDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** The validated `Idempotency-Key`, or undefined when none was sent and none
 *  is required. Same rules as invoices.ts' private helper (which this module
 *  does not reach into): anything but one non-empty string is missing, and
 *  the refusal carries `field: 'Idempotency-Key'`. */
function idempotencyKeyOf(request: FastifyRequest, requiredFor: string | null): string | undefined {
  const raw = request.headers[IDEMPOTENCY_HEADER]
  const key = typeof raw === 'string' && raw.length > 0 ? raw : undefined
  if (key === undefined) {
    if (requiredFor) {
      throw badRequest(
        `${requiredFor} requires an Idempotency-Key header of 8–128 characters, so a retry cannot pay twice.`,
        'Idempotency-Key',
      )
    }
    return undefined
  }
  const parsed = idempotencyKeySchema.safeParse(key)
  if (!parsed.success) throw badRequest('Idempotency-Key must be 8–128 characters.', 'Idempotency-Key')
  return parsed.data
}

/** Runs `fn` once per key: a replay returns the stored response, the same key
 *  with a different body (or against a different bill — the params are
 *  hashed too) is 409. With no key `fn` simply runs; only draft creation
 *  takes that path, where a duplicate is a visible draft, not money moved. */
async function once<T>(
  tx: Tx,
  request: FastifyRequest,
  args: { principal: Principal; endpoint: string; status: number; key: string | undefined },
  fn: () => Promise<T>,
): Promise<{ status: number; body: unknown }> {
  if (!args.key) return { status: args.status, body: await fn() }
  const requestHash = hashBody({ params: request.params ?? null, body: request.body ?? null })
  const replay = await findReplay(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
  })
  if (replay) return replay
  const body = await fn()
  await recordResult(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
    status: args.status,
    body,
  })
  return { status: args.status, body }
}

function presentBill(principal: Principal, row: BillRecord) {
  return presentRow(billsDef(), principal, row as unknown as Record<string, unknown>)
}

function presentPayment(row: BillPaymentRecord) {
  return {
    _id: row.id,
    supplierBillId: row.supplierBillId,
    paidOn: row.paidOn,
    method: row.method,
    reference: row.reference ?? null,
    amountHalalas: count(row.amountHalalas),
    amount: formatSar(count(row.amountHalalas)),
    note: row.note ?? null,
  }
}

function parseOr400<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, body: unknown, fallback: string): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

export function registerPayablesRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* --------------------------------------------------------- create a draft */
  app.post('/accounting/supplier-bills', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseOr400<Record<string, unknown>>(billWriter().create as never, request.body, 'Invalid supplier bill.')
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /accounting/supplier-bills', status: 201, key }, async () =>
        presentBill(principal, await createBill(tx, principal, input, metaOf(request))),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  /* ------------------------------------------------------------ edit a draft */
  app.patch('/accounting/supplier-bills/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const raw = (request.body ?? {}) as Record<string, unknown>
    /* `_version` is the optimistic-concurrency claim, not a field: lifted out
     * before the strict schema sees the body. */
    const { _version: bodyVersion, ...patchBody } = raw
    const input = parseOr400<Record<string, unknown>>(billWriter().update as never, patchBody, 'Invalid supplier bill.')
    const header = request.headers[IF_MATCH_VERSION_HEADER]
    const fromHeader = typeof header === 'string' ? Number(header) : Number.NaN
    const claimed = Number.isInteger(fromHeader)
      ? fromHeader
      : typeof bodyVersion === 'number' && Number.isInteger(bodyVersion)
        ? bodyVersion
        : null
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      presentBill(principal, await updateBill(tx, principal, id, input, claimed, metaOf(request))),
    )
  })

  /* -------------------------------------------------------------------- post */
  app.post('/accounting/supplier-bills/:id/post', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) =>
      presentBill(principal, await postBill(tx, principal, id, metaOf(request))),
    )
  })

  /* --------------------------------------------------------------------- pay */
  app.post('/accounting/supplier-bills/:id/payments', async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07, before the grant check (see `routes/expenses.ts`): paying a
     * supplier moves money outward. Reviewer finding on #154 — the first pass
     * guarded the customer-facing money routes and missed the payables side,
     * which is the direction that cannot be recalled. */
    assertNotImpersonating(principal, 'payments')
    /* Money out follows the refund precedent (POST /credit-notes/:id/refund):
     * the gate is `payments:c` — the grant that moves cash — plus sight of the
     * bill (`accounting:v`), and the ceiling is the `approvals` one.
     * Gating on `accounting:e` + the accounting ceiling locked the owner out
     * (accounting is `vax` for the owner — no `e`) and capped everyone else at
     * the accountant's SAR 25,000, so a larger bill could be part-paid and
     * then never settled, nor voided. Now: the accountant pays up to its
     * ceiling cumulatively per bill, the manager up to its own within its
     * branch (RLS), the owner without limit; frontdesk and advisor hold
     * `payments:c` but no `accounting:v` and stay out. */
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(supplierBillPaymentCreate, request.body, 'Invalid payment.')
    const key = idempotencyKeyOf(request, 'Paying a supplier bill')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: 'POST /accounting/supplier-bills/:id/payments', status: 201, key },
        async () => {
          const { id } = request.params as { id: string }
          const { payment, bill } = await payBill(tx, principal, id, input, metaOf(request))
          return { payment: presentPayment(payment), bill: presentBill(principal, bill) }
        },
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/accounting/supplier-bills/:id/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => ({
      rows: (await billPayments(tx, id)).map(presentPayment),
    }))
  })

  /* ------------------------------------------------------------------- lines */

  /** `GET /accounting/supplier-bills/:id/lines` — the bill's "Invoice Lines"
   *  tab, and the purchase order behind it.
   *
   *  **A supplier bill has no lines of its own, and this route does not
   *  invent any.** A bill records the supplier's tax invoice as three
   *  figures — net, VAT and gross — because the supplier's document is the
   *  authority on what was bought; this system prices its own sales, not a
   *  supplier's invoice, and the schema has no table for a supplier's line
   *  detail. What it does have is the *order* the bill was raised against,
   *  and that order's lines.
   *
   *  Odoo shows exactly that on a bill raised from a purchase order: the
   *  order's lines, each labelled with the order's code, because the lines
   *  were copied from the order when the bill was created. So the lines here
   *  are the order's, labelled the same way, and `origin` says where they
   *  came from — `purchase_order`, or `none` for a bill with no order behind
   *  it (or whose order was removed after the bill was linked to it), whose
   *  line detail this system simply does not hold.
   *
   *  The bill's own totals are NOT recomputed here. The supplier's net, VAT
   *  and gross are the bill's figures and stay the ones the server holds; a
   *  line table that did not add up to them is a fact about the order, not a
   *  reason to restate the bill. */
  app.get('/accounting/supplier-bills/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const { order, lines } = await billOrderLines(tx, id)
      if (!order) return { purchaseOrder: null, lines: [], origin: 'none' as const }
      return {
        purchaseOrder: {
          id: order.id,
          code: order.code,
          status: order.status,
          supplierName: order.supplierName,
          expectedAt: order.expectedAt ? order.expectedAt.toISOString() : null,
          subtotalHalalas: count(order.subtotalHalalas),
          taxHalalas: count(order.taxHalalas),
          totalHalalas: count(order.totalHalalas),
        },
        lines: lines.map((line) => ({
          label: `${order.code}: ${line.description}`,
          product: line.partSku ?? null,
          description: line.description,
          descriptionAr: line.descriptionAr ?? null,
          qty: line.qty,
          receivedQty: line.receivedQty,
          unitPriceHalalas: count(line.unitPriceHalalas),
          lineTotalHalalas: count(line.unitPriceHalalas) * line.qty,
          purchaseOrderCode: order.code,
        })),
        origin: 'purchase_order' as const,
      }
    })
  })

  /* -------------------------------------------------------------------- void */
  app.post('/accounting/supplier-bills/:id/void', async (request) => {
    const principal = principalOf(request)
    /* The floor before any read; the action's own grant (e for a draft, a for
     * a posted bill) is decided by the service once the status is known. */
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(supplierBillVoid, request.body, 'A void needs a reason.')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) =>
      presentBill(principal, await voidBill(tx, principal, id, input, metaOf(request))),
    )
  })

  /* ----------------------------------------------------------------- summary */

  /** `GET /accounting/payables/summary?asOf=YYYY-MM-DD` — the Accounts Payable
   *  screen's KPIs and aging, computed in SQL over every open bill in the
   *  caller's scope (§A10: the list caps pageSize at 200, so a screen summing
   *  its own page would report a page's worth of payables as the whole).
   *
   *  `authority` is the caller's standing, as the server will judge it: the
   *  ceiling (null = unlimited), which actions this organization's matrix
   *  grants (its overrides included, as `requirePermission` reads them), and
   *  the drafts segregation of duties bars the caller from posting. The
   *  screen enables its buttons from this, and the server re-checks each
   *  action regardless. */
  app.get('/accounting/payables/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    let asOfDay: string | undefined
    if (query.asOf !== undefined && query.asOf !== '') {
      if (typeof query.asOf !== 'string' || !realDate(query.asOf)) {
        throw badRequest('"asOf" must be a real YYYY-MM-DD date.', 'asOf')
      }
      asOfDay = query.asOf
    }

    return withTenant(deps.db, principal, async (tx) => {
      const { asOf, totals, byBucket } = await payablesSummary(tx, principal.orgId, asOfDay)
      const canPost = hasPermission(principal, MODULE, 'a')
      const impersonating = isImpersonating(principal)
      const buckets = new Map(byBucket.map((row) => [row.bucket, row]))
      return {
        asOf,
        ...totals,
        buckets: AP_AGING_BUCKETS.map((bucket) => ({
          bucket,
          count: buckets.get(bucket)?.count ?? 0,
          balanceHalalas: buckets.get(bucket)?.balanceHalalas ?? 0,
        })),
        authority: {
          ceilingHalalas: ceilingHalalas(principal.role),
          canCreate: hasPermission(principal, MODULE, 'c'),
          canEdit: hasPermission(principal, MODULE, 'e'),
          canPost,
          /* Mirrors the pay route's gate exactly (not impersonating +
           * payments:c + accounting:v + approval authority); the ceiling above
           * bounds the amount. Pay is the only action here an impersonated
           * session is refused, so the flag is named for it. */
          canPay:
            !impersonating &&
            hasPermission(principal, 'payments', 'c') &&
            hasPermission(principal, MODULE, 'v') &&
            hasPermission(principal, PAY_APPROVAL_MODULE, 'a'),
          payBlockedByImpersonation: impersonating,
          canVoid: hasPermission(principal, MODULE, 'e') || canPost,
          /* Drafts the caller recorded or edited: `canPost` holds for the
           * role, and segregation of duties still refuses these. */
          authoredDraftIds: canPost ? await draftsAuthoredByCaller(tx, principal) : [],
        },
      }
    })
  })
}

/* Exported for the test that holds a payment's date to its bounds. */
export { riyadhToday }
