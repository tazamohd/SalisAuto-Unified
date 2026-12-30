/** Invoices, their lines, and the money that moves against them: HTTP.
 *
 *  This file parses requests, checks permissions, runs each use case inside
 *  `withTenant()` and the idempotency guard, and presents the result. The
 *  rules live in `modules/invoices/invoices.service.ts` and every query in
 *  `modules/invoices/invoices.repository.ts`.
 *
 *  Creation accepts an `Idempotency-Key`; recording a payment, raising a
 *  receipt and paying a credit-note refund *require* one (400 without it),
 *  because those move money and a retried request must return the first
 *  result instead of collecting — or paying out — twice.
 *
 *  Credit notes (S3-T4) live here too, beside the invoice they reduce. RBAC,
 *  from the existing invoice ceilings rather than a new module:
 *   - reading needs `invoices:v`;
 *   - create, issue and cancel need `invoices:e` — the grant that issues an
 *     invoice, because a credit note reverses one. Issue additionally runs
 *     `requireApproval` on the invoice's RUNNING credited total;
 *   - refund is money OUT, so it needs `payments:c` AND `invoices:e` AND the
 *     approval ceiling on the invoice's running refunded total. Cumulative
 *     totals stop a role splitting one large reversal or payout into several
 *     sub-ceiling requests.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  IDEMPOTENCY_HEADER,
  buyerAddress as buyerAddressSchema,
  ZATCA_CREDIT_NOTE_TYPE_CODE,
  creditNoteCreate,
  creditNoteRefundCreate,
  creditNoteStatus,
  idempotencyKey as idempotencyKeySchema,
  invoiceBuyerDefaultQuery,
  invoiceCreate,
  invoiceDueDefaultQuery,
  invoiceUpdate,
  paymentCreate,
  paymentMethod,
  type CreditNoteRefundCreate,
  type InvoiceKind,
} from '@salis/contract'
import { lineAmountHalalas } from '@salis/contract/rules'
import { z } from 'zod'
import { NO_MOVE, moveFactOf, type MoveFacts } from '../accounting/document-postings'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { canApprove, ceilingHalalas, granted, redact, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { count, meta, sarString } from '../present'
import { registerBillingRoutes, type BillingIssuers } from './billing'
import { presentRow, type RouteDeps } from './collections'
import { autoAdvanceJob } from '../modules/stage-gates/stage-gates.service'
import { askForRating } from '../modules/reviews/reviews.service'
import { events } from '../notifications/events'
import type { ZatcaService } from '../zatca/service'
import { zatcaShareable } from '../zatca/share'
import * as invoicesService from '../modules/invoices/invoices.service'
import { buyerDefault } from '../modules/invoices/invoice-buyer.service'
import { defaultDueDate } from '../modules/invoices/invoice-due-default.service'
import { cardRefundsHeldOnNote } from '../modules/payments/payments.service'
import {
  CREDIT_NOTE_SORTS,
  type CreditNoteDetail,
  type CreditNoteLineRecord,
  type CreditNoteRecord,
  type CreditNoteRefundRecord,
  type CreditNoteSort,
  type JobFlow,
  type SettleInput,
} from '../modules/invoices/invoices.service'

export {
  creditNoteLinesOf,
  creditNoteRefundsOf,
  loadCreditNote,
  loadInvoice,
  lockCreditNoteAndInvoice,
  nextCode,
} from '../modules/invoices/invoices.service'
export type { CreditNoteLineRecord, CreditNoteRecord } from '../modules/invoices/invoices.service'

/** What the invoice routes need beyond the database: the ZATCA runtime, when
 *  this deployment has one. Absent, every invoice issues as Phase 1. */
export interface InvoiceRouteDeps extends RouteDeps {
  zatca?: ZatcaService
  /** Issue and refund for a credit note that reverses a DEBIT note
   *  (`routes/debit-notes.ts`). Injected rather than imported: the debit-note
   *  router builds on this module's helpers, and a credit note is addressed
   *  by one URL whichever document it corrects. */
  debitReversal?: {
    issue(request: FastifyRequest, principal: Principal, id: string): Promise<unknown>
    refund(request: FastifyRequest, reply: FastifyReply, principal: Principal): Promise<unknown>
  }
}

/** The workshop flow as the stage-gates routes define it: issuing the card's
 *  invoice moves it on from delivery; paying it in full closes it if it is
 *  also signed off, and asks its customer to rate the visit. */
export const workshopJobFlow: JobFlow = {
  invoiceIssued: (tx, principal, jobCardId, meta) =>
    autoAdvanceJob(tx, principal, jobCardId, 'delivery', 'invoiced', 'invoice issued', meta),
  invoicePaid: async (tx, principal, jobCardId, meta) => {
    await autoAdvanceJob(tx, principal, jobCardId, 'invoiced', 'closed', 'invoice paid in full', meta)
    await askForRating(tx, principal, jobCardId)
  },
}

/** Money in against one invoice; see `invoicesService.settleInvoice`. Kept
 *  with this signature for the payment routes that settle through it. */
export function settleInvoice(
  tx: Tx,
  request: FastifyRequest | null,
  principal: Principal,
  invoiceRef: string,
  input: SettleInput,
) {
  return invoicesService.settleInvoice(tx, principal, invoiceRef, input, {
    jobFlow: workshopJobFlow,
    meta: request ? metaOf(request) : {},
  })
}

/** A refund against an issued credit note, presented; shared with the card
 *  refund in `routes/payments.ts`. The caller owns the transaction and the
 *  idempotency guard. */
export async function recordCreditNoteRefund(
  tx: Tx,
  request: FastifyRequest,
  principal: Principal,
  creditNoteRef: string,
  input: Omit<CreditNoteRefundCreate, 'method'> & { method: string },
  heldByCard?: (tx: Tx, creditNoteId: string) => Promise<number>,
) {
  const { refund, detail } = await invoicesService.recordCreditNoteRefund(
    tx,
    principal,
    creditNoteRef,
    input,
    metaOf(request),
    heldByCard,
  )
  return { refund: presentRefund(refund), creditNote: presentDetail(principal, detail) }
}

const INVOICES = () => must('invoices')
const LINES = () => must('invoiceLines')
const PAYMENTS = () => must('invoicePayments')
const RECEIPTS = () => must('receipts')

function must(key: string) {
  const def = collectionByKey(key)
  if (!def) throw new Error(`collection "${key}" is not registered`)
  return def
}

/** An invoice as the collection serves it, with its move's facts (`moveId`, `paymentState`, `residualHalalas`). */
async function presentInvoice(tx: Tx, principal: Principal, row: Record<string, unknown>) {
  const def = INVOICES()
  /* The collection's own augment (F1-07: matched payments, on account). */
  const [augmented] = def.augment ? await def.augment(tx, [row]) : [{ ...row, move: await moveFactOf(tx, 'invoice', String(row.id)) }]
  return presentRow(def, principal, augmented as Record<string, unknown>)
}

function presentDetail(principal: Principal, detail: CreditNoteDetail) {
  return presentCreditNote(principal, detail.note, detail.lines, detail.refunds, detail.move)
}

/** Parses `body` with `schema`, or throws the first issue as a 400. */
function parse<T>(schema: z.ZodType<T>, body: unknown, what: string): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data
}

/** What raising an invoice from an estimate still needs from the caller. Every
 *  figure comes from the estimate; these are the facts the estimate does not
 *  carry. `dueDate` is required rather than defaulted: the screen opens on the
 *  organization's default (`GET /invoices/default-due-date`), and the person
 *  raising the invoice has the last word. */
const estimateInvoiceBody = z.object({
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected an ISO date (YYYY-MM-DD)'),
  buyerVatNumber: z.string().max(20).optional(),
  buyerAddress: buyerAddressSchema.optional(),
  notes: z.string().max(2000).optional(),
})

/** What `POST /receipts` accepts. Local rather than the contract's
 *  `receiptCreate`, which wants a ULID invoice id, a customer name and an
 *  amount: the client sends `{ invoiceId, method }`, the id may be the INV
 *  code, and the amount is the balance the server reads under lock. The method
 *  is the contract's enum, so a value the payment path would refuse is refused
 *  here too. */
const receiptBody = z.object({
  invoiceId: z
    .string({ error: 'A receipt must name the invoice it settles.' })
    .trim()
    .min(1, 'A receipt must name the invoice it settles.')
    .max(64),
  method: paymentMethod,
})

/** The validated `Idempotency-Key`, or undefined when the caller sent none
 *  and none is required. `requiredFor` names the action in the refusal, so the
 *  400 says what needed the key rather than only that one was missing.
 *
 *  All header parsing lives here and nowhere else. Anything that is not one
 *  non-empty string counts as missing — including a duplicated header, which
 *  Node hands over as `string[]`: two keys on one request is not a key the
 *  server can honour, and guessing which one was meant would make a replay
 *  depend on header order. The refusals carry `field: 'Idempotency-Key'`,
 *  the same machine-readable discriminator procurement's receive route uses,
 *  because `ErrorCode` is a closed enum in the contract. */
export function idempotencyKeyOf(request: FastifyRequest, requiredFor: string | null): string | undefined {
  const raw = request.headers[IDEMPOTENCY_HEADER]
  const key = typeof raw === 'string' && raw.length > 0 ? raw : undefined
  if (key === undefined) {
    if (requiredFor) {
      throw badRequest(
        `${requiredFor} requires an Idempotency-Key header of 8–128 characters, so a retry cannot take the money twice.`,
        'Idempotency-Key',
      )
    }
    return undefined
  }
  const parsed = idempotencyKeySchema.safeParse(key)
  if (!parsed.success) throw badRequest('Idempotency-Key must be 8–128 characters.', 'Idempotency-Key')
  return parsed.data
}

/** Runs `fn` once per `Idempotency-Key`. A replay returns the stored response;
 *  the same key with a different body — or against a different record — is a
 *  caller bug and gets 409.
 *
 *  The key arrives already validated (`idempotencyKeyOf`), so whether a route
 *  *requires* one is decided at the route, before the transaction opens. With
 *  no key `fn` simply runs: that path is kept for invoice creation
 *  (`POST /invoices`, `POST /estimates/:id/invoice`) only, where a duplicate is
 *  a visible draft rather than money taken twice. Payment and receipt refuse a
 *  missing key with 400 and never reach here without one. */
export async function once<T>(
  tx: Tx,
  request: FastifyRequest,
  args: { principal: Principal; endpoint: string; status: number; key: string | undefined },
  fn: () => Promise<T>,
): Promise<{ status: number; body: unknown }> {
  if (!args.key) {
    return { status: args.status, body: await fn() }
  }

  /* The route params are part of the hash, not only the body. `endpoint` is
   * the route *template* (`POST /invoices/:id/payments`), so without the id
   * in the hash the same key and the same body sent against a second invoice
   * matched the first invoice's stored response: a 201 that paid nothing on
   * the second invoice and looked like success. procurement.ts hashes
   * `{ id, body }` for the same reason. For create routes the params are `{}`
   * and nothing changes in practice; a key stored before this change will now
   * 409 if replayed, which is acceptable because keys are request-scoped —
   * a client mints one per user action and does not hold it across deploys. */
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

export function registerInvoiceRoutes(app: FastifyInstance, deps: InvoiceRouteDeps): BillingIssuers {
  /** `GET /invoices/default-due-date` — the due date a new invoice starts with,
   *  from the payment term of the customer named by `?customerId=`, else the
   *  organization's default one (D-002). For whoever raises invoices, who need
   *  not hold the grants that read the setting or the terms. */
  app.get('/invoices/default-due-date', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { customerId } = parse(invoiceDueDefaultQuery, request.query, 'query')
    return withTenant(deps.db, principal, (tx) => defaultDueDate(tx, principal.orgId, new Date(), customerId))
  })

  /** `GET /invoices/default-buyer?customerId=` — the VAT number and national
   *  address on that customer's partner record, for the form to start from.
   *  The same readers as the partner's own registration fields. */
  app.get('/invoices/default-buyer', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { customerId } = parse(invoiceBuyerDefaultQuery, request.query, 'query')
    return withTenant(deps.db, principal, (tx) => buyerDefault(tx, principal.orgId, customerId))
  })

  /* --------------------------------------------------------------- create */
  app.post('/invoices', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const input = parse(invoiceCreate, request.body, 'invoice')
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices', status: 201, key }, async () => {
        const invoice = await invoicesService.createInvoice(tx, principal, input, metaOf(request))
        return presentInvoice(tx, principal, invoice as Record<string, unknown>)
      }),
    )
    reply.code(result.status)
    return result.body
  })

  /* ---------------------------------------------------------------- update */
  app.patch('/invoices/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const input = parse(invoiceUpdate, request.body, 'invoice')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const after = await invoicesService.updateInvoice(tx, principal, id, input, metaOf(request))
      return presentInvoice(tx, principal, after as Record<string, unknown>)
    })
  })

  /* ------------------------------------------ raise one from an estimate */

  /** `POST /estimates/:id/invoice` — the first of the three joins DF-007
   *  names. Only an approved estimate; the lines are copied from the
   *  database, not the request; the totals must still come to what was
   *  approved; and once only. See `invoicesService.invoiceFromEstimate`. */
  app.post('/estimates/:id/invoice', async (request, reply) => {
    const principal = principalOf(request)
    /* Creating an invoice, from a document the caller must also be able to
     * read. Both, because this route does both. */
    requirePermission(principal, 'invoices', 'c')
    requirePermission(principal, 'estimates', 'v')
    const input = parse(estimateInvoiceBody, request.body ?? {}, 'request')
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /estimates/:id/invoice', status: 201, key }, async () => {
        const invoice = await invoicesService.invoiceFromEstimate(tx, principal, id, input, metaOf(request))
        return presentInvoice(tx, principal, invoice as Record<string, unknown>)
      }),
    )
    reply.code(result.status)
    return result.body
  })

  /* ----------------------------------------------------------------- issue */
  app.post('/invoices/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    return issueInvoice(request, principal, id)
  })

  /** Issue and submit, shared by `POST /invoices/:id/issue`, billing's submit
   *  (`routes/billing.ts`) and the gate pass, each of which checks its own
   *  permission before calling it. */
  async function issueInvoice(
    request: FastifyRequest,
    principal: Principal,
    id: string,
    opts: { kind?: InvoiceKind } = {},
  ): Promise<unknown> {
    const issued = await withTenant(deps.db, principal, async (tx) =>
      invoicesService.issueInvoice(tx, principal, id, {
        zatca: deps.zatca,
        jobFlow: workshopJobFlow,
        meta: metaOf(request),
        kind: opts.kind,
      }),
    )

    /* After the commit, never inside it: the chain head is not held across a
     * network call. Clearance is synchronous — the caller learns whether the
     * invoice is cleared, rejected, or still pending because the authority
     * could not be reached (then the queue retries). Reporting has 24 hours
     * and runs in the background. */
    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.after.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) =>
          presentInvoice(tx, principal, (await invoicesService.loadInvoice(tx, issued.after.id)) as Record<string, unknown>),
        )
      }
      deps.zatca.schedule(issued.after.orgId, 0)
    }
    return withTenant(deps.db, principal, async (tx) =>
      presentInvoice(tx, principal, issued.after as Record<string, unknown>),
    )
  }

  /* --------------------------------------------------------------- lines */
  app.get('/invoices/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await invoicesService.invoiceLinesFor(tx, id)
      return { rows: rows.map((row) => presentRow(LINES(), principal, row as Record<string, unknown>)) }
    })
  })

  /* ------------------------------------------------------------- payments */
  app.post('/invoices/:id/payments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    /* OC-07. Recording a payment settles a receivable and issues a receipt:
     * money the customer is told they no longer owe. Support acting as an
     * advisor may read the invoice; it may not decide that it is paid. */
    assertNotImpersonating(principal, 'payments')
    const input = parse(paymentCreate, request.body, 'payment')
    const { id } = request.params as { id: string }
    /* Required, and checked before the transaction opens: permission 403 →
     * body 400 → key 400, the same order as procurement's receive route. A
     * payment without a key is one a timed-out retry can take twice. */
    const key = idempotencyKeyOf(request, 'Recording a payment')
    /* Set only when this call — not a replay of it — settled the balance. */
    let paidInFull = null as { code: string; branchId: string | null } | null

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: `POST /invoices/:id/payments`, status: 201, key }, async () => {
        const settled = await settleInvoice(tx, request, principal, id, {
          amountHalalas: input.amountHalalas,
          method: input.method,
          paidOn: input.paidOn,
          reference: input.reference,
          note: input.note,
          via: 'payment',
        })
        const invoice = settled.invoice
        if (invoice?.status === 'paid' && invoice.code) {
          paidInFull = { code: invoice.code, branchId: invoice.branchId ?? null }
        }
        return {
          payment: presentRow(PAYMENTS(), principal, settled.payment as Record<string, unknown>),
          invoice: invoice ? await presentInvoice(tx, principal, invoice as Record<string, unknown>) : null,
        }
      }),
    )

    if (paidInFull) {
      const { code, branchId } = paidInFull
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.invoicePaid(code),
        metaOf(request),
      )
    }
    reply.code(result.status)
    return result.body
  })

  app.get('/invoices/:id/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await invoicesService.paymentsFor(tx, id)
      return { rows: rows.map((row) => presentRow(PAYMENTS(), principal, row as Record<string, unknown>)) }
    })
  })

  /** `POST /receipts` — raise a receipt for an invoice's outstanding balance.
   *
   *  A receipt is money in. It settles the whole balance through the same
   *  `settleInvoice` as `POST /invoices/:id/payments`, in the same
   *  transaction: a payment row, paid/status moved, a *cleared* receipt, and
   *  Dr cash / Cr receivables exactly once. It used to write a pending receipt
   *  and nothing else, which would let the ledger and paid_halalas disagree.
   *
   *  `Idempotency-Key` is required. A replay returns the stored receipt without
   *  a second payment or entry; two different keys racing for one balance are
   *  decided by the invoice row lock — one 201, the other 422. */
  app.post('/receipts', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    assertNotImpersonating(principal, 'payments')
    const input = parse(receiptBody, request.body ?? {}, 'receipt')
    const key = idempotencyKeyOf(request, 'Raising a receipt')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /receipts', status: 201, key }, async () => {
        const settled = await settleInvoice(tx, request, principal, input.invoiceId, {
          amountHalalas: 'balance',
          method: input.method,
          via: 'receipt',
        })
        return presentRow(RECEIPTS(), principal, settled.receipt as Record<string, unknown>)
      }),
    )
    reply.code(result.status)
    return result.body
  })

  /* =========================================================== credit notes */

  /** `POST /invoices/:id/credit-notes` — a draft credit note. No money moves
   *  and no quantity is reserved. The `Idempotency-Key` is optional, as on
   *  invoice create: a duplicate is a visible draft, not money moved. */
  app.post('/invoices/:id/credit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const input = parse(creditNoteCreate, request.body ?? {}, 'credit note')
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices/:id/credit-notes', status: 201, key }, async () =>
        presentDetail(principal, await invoicesService.createCreditNote(tx, principal, id, input, metaOf(request))),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  /** `POST /credit-notes/:id/issue` — the note becomes a tax document. No
   *  `Idempotency-Key`: the status guard is the replay guard (a second issue
   *  is 409), with `alreadyPosted` behind it. */
  app.post('/credit-notes/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    if (deps.debitReversal && (await reversesDebitNote(deps, principal, id))) {
      return deps.debitReversal.issue(request, principal, id)
    }
    return issueCreditNote(request, principal, id)
  })

  /** Issue and submit a credit note against an invoice, shared with billing's
   *  credit note, short pay and dispute resolution (`routes/billing.ts`). */
  async function issueCreditNote(request: FastifyRequest, principal: Principal, id: string): Promise<unknown> {
    const issued = await withTenant(deps.db, principal, async (tx) =>
      invoicesService.issueCreditNote(tx, principal, id, { zatca: deps.zatca, meta: metaOf(request) }),
    )

    /* As for invoices: clearance synchronously after the commit, reporting in
     * the background. The note's ledger effects were applied at issue (design
     * §8.3 records why, and what a rejection then requires). */
    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) => {
          const cn = await invoicesService.loadCreditNote(tx, issued.id)
          return presentDetail(principal, await invoicesService.creditNoteDetail(tx, cn))
        })
      }
      deps.zatca.schedule(issued.orgId, 0)
    }
    return presentDetail(principal, issued.detail)
  }

  /** `POST /credit-notes/:id/cancel` — withdraw a draft. An issued note is
   *  final (422 from the lifecycle table). */
  app.post('/credit-notes/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) =>
      presentDetail(principal, await invoicesService.cancelCreditNote(tx, principal, id, metaOf(request))),
    )
  })

  /** `POST /credit-notes/:id/refund` — pay back (part of) an issued note's
   *  refundable amount. Money out: `Idempotency-Key` REQUIRED (400 without),
   *  exactly like a payment. Posts Dr Customer Refunds Payable / Cr cash. */
  app.post('/credit-notes/:id/refund', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, 'invoices', 'e')
    /* OC-07: a refund moves money outward, the direction that cannot be
     * undone by asking the customer. */
    assertNotImpersonating(principal, 'payments')
    if (deps.debitReversal && (await reversesDebitNote(deps, principal, (request.params as { id: string }).id))) {
      return deps.debitReversal.refund(request, reply, principal)
    }
    const input = parse(creditNoteRefundCreate, request.body ?? {}, 'refund')
    const key = idempotencyKeyOf(request, 'Recording a refund')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /credit-notes/:id/refund', status: 201, key }, async () => {
        const { id } = request.params as { id: string }
        return recordCreditNoteRefund(tx, request, principal, id, input, cardRefundsHeldOnNote)
      }),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/credit-notes/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const cn = await invoicesService.loadCreditNote(tx, id)
      return presentDetail(principal, await invoicesService.creditNoteDetail(tx, cn))
    })
  })

  /** The invoice's credit notes and what is still creditable on it. The
   *  figures count ISSUED notes only; a draft reserves nothing. */
  app.get('/invoices/:id/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const { notes, creditable } = await invoicesService.invoiceCreditNotes(tx, id)
      return { rows: notes.map((detail) => presentDetail(principal, detail)), creditable }
    })
  })

  /** `GET /credit-notes` — every credit note in the caller's scope, paged, for
   *  the Refund Management screen. Not a generic collection, deliberately: the
   *  generic router would register a duplicate `GET /credit-notes/:id`. This
   *  list presents a SUMMARY of each note; `GET /credit-notes/:id` is the full
   *  document.
   *
   *  `summary` is computed over the caller's whole RLS scope, not the page and
   *  not the filter, so the screen's KPIs do not change with a search (§A10).
   *
   *  `standing` is the caller's position on each note's two actions, as the
   *  action routes will judge it: issue on the RUNNING credited total plus this
   *  note, refund on the running refunded total plus this note's remaining
   *  refundable. The server remains the boundary: both actions re-check
   *  everything under lock.
   *
   *  A customer holds `invoices:v` but credit notes carry `r_self` deny, so a
   *  portal login gets an empty page and a zero summary, not an error. */
  app.get('/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const query = parseCreditNoteListQuery(request.query)

    return withTenant(deps.db, principal, async (tx) => {
      const { total, notes, runningOf, summary } = await invoicesService.creditNotePage(tx, query)
      const role = principal.role
      const ceiling = ceilingHalalas(role)
      const mayEdit = granted('invoices', 'e', role)
      const mayRefund = granted('payments', 'c', role) && mayEdit
      return {
        rows: notes.map((note) => {
          const totals = runningOf(note)
          const balance = count(note.refundableHalalas) - count(note.refundedHalalas)
          /* The exact sums the two action routes put to requireApproval. */
          const issueWithinCeiling = canApprove(role, totals.credited + count(note.totalHalalas))
          const refundWithinCeiling = canApprove(role, totals.refunded + balance)
          return redact(principal, {
            ...meta(note),
            id: note.code,
            code: note.code,
            invoiceId: note.invoiceId,
            invoiceCode: note.invoiceCode,
            debitNoteId: note.debitNoteId ?? null,
            debitNoteCode: note.debitNoteCode ?? null,
            customerName: note.customerName,
            status: note.status,
            reasonCode: note.reasonCode,
            reason: note.reason,
            totalHalalas: count(note.totalHalalas),
            amount: sarString(note.totalHalalas),
            taxHalalas: count(note.taxHalalas),
            refundableHalalas: count(note.refundableHalalas),
            refundedHalalas: count(note.refundedHalalas),
            refundBalanceHalalas: balance,
            issuedAt: note.issuedAt ? new Date(note.issuedAt).toISOString() : null,
            standing: {
              ceilingHalalas: ceiling,
              issueWithinCeiling,
              refundWithinCeiling,
              canIssue: note.status === 'draft' && mayEdit && issueWithinCeiling,
              canCancel: note.status === 'draft' && mayEdit,
              canRefund: note.status === 'issued' && mayRefund && refundWithinCeiling && balance > 0,
            },
          })
        }),
        page: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
        summary,
      }
    })
  })

  /* Billing core (C3): its routes issue through the two flows above. They are
   * handed out too, so the gate pass queues a card's drafts the same way. */
  const issuers: BillingIssuers = { issueInvoice, issueCreditNote }
  registerBillingRoutes(app, deps, issuers)
  return issuers
}

/** Whether the credit note `ref` (id or code) reverses a debit note. A 404
 *  for another tenant's note is left to the route that serves it. */
async function reversesDebitNote(deps: RouteDeps, principal: Principal, ref: string): Promise<boolean> {
  return withTenant(deps.db, principal, async (tx) => invoicesService.reversesDebitNote(tx, ref))
}

/** The synchronous clearance attempt that follows an issue's commit. The
 *  document is already issued, signed, chained and queued; this only tries to
 *  settle it now. Anything unexpected here must not turn a committed issue
 *  into a 500 — the row stays pending and the queue retries it. */
export async function submitAfterCommit(
  zatca: ZatcaService,
  request: FastifyRequest,
  orgId: string,
  submissionId: string,
): Promise<void> {
  try {
    await zatca.process(orgId, submissionId)
  } catch (err) {
    request.log.error(
      { submissionId, err: err instanceof Error ? err.message : String(err) },
      'zatca: clearance after issue failed; the queue will retry',
    )
    zatca.schedule(orgId, 30_000)
  }
}

/** The refund wire shape inside a credit note. */
export function presentRefund(refund: CreditNoteRefundRecord) {
  return {
    _id: refund.id,
    paidOn: refund.paidOn,
    method: refund.method,
    reference: refund.reference ?? null,
    amountHalalas: count(refund.amountHalalas),
  }
}

/** The credit-note wire shape (`creditNoteRow` in the contract). Presented
 *  here rather than through the registry: credit notes are not a generic
 *  collection. `redact` applies the global field rules like any row. */
export function presentCreditNote(
  principal: Principal,
  cn: CreditNoteRecord,
  lines: readonly CreditNoteLineRecord[],
  refunds: readonly CreditNoteRefundRecord[],
  move: MoveFacts = NO_MOVE,
) {
  const iso = (value: Date | string | null) => (value ? new Date(value).toISOString() : null)
  return redact(principal, {
    ...meta(cn),
    id: cn.code,
    code: cn.code,
    /* Finance F1-06: the note's move (`out_refund`) and where its payment
     * stands; null for a note with no posted entry. */
    moveId: move.moveId,
    paymentState: move.paymentState,
    residualHalalas: move.residualHalalas,
    invoiceId: cn.invoiceId,
    invoiceCode: cn.invoiceCode,
    /* Set instead of the invoice when the note reverses a debit note. */
    debitNoteId: cn.debitNoteId ?? null,
    debitNoteCode: cn.debitNoteCode ?? null,
    status: cn.status,
    reasonCode: cn.reasonCode,
    reason: cn.reason,
    subtotalHalalas: count(cn.subtotalHalalas),
    discountHalalas: count(cn.discountHalalas),
    taxHalalas: count(cn.taxHalalas),
    totalHalalas: count(cn.totalHalalas),
    amount: sarString(cn.totalHalalas),
    appliedToReceivableHalalas: count(cn.appliedToReceivableHalalas),
    refundableHalalas: count(cn.refundableHalalas),
    refundedHalalas: count(cn.refundedHalalas),
    refundBalanceHalalas: count(cn.refundableHalalas) - count(cn.refundedHalalas),
    issuedAt: iso(cn.issuedAt),
    zatca: {
      /* Phase 2: where the signed note stands with the authority. The QR is
       * withheld while a standard note awaits clearance or was rejected —
       * it is not shareable until cleared. */
      status: cn.zatcaStatus ?? null,
      profile: cn.zatcaProfile ?? null,
      uuid: cn.zatcaUuid ?? null,
      icv: cn.icv ?? null,
      qrCode: zatcaShareable(cn) ? (cn.qrCode ?? null) : null,
      documentTypeCode: ZATCA_CREDIT_NOTE_TYPE_CODE,
      billingReference: cn.invoiceCode ?? cn.debitNoteCode,
      billingReferenceIssuedAt: iso(cn.invoiceIssuedAt ?? cn.debitNoteIssuedAt),
      reasonCode: cn.reasonCode,
      reason: cn.reason,
    },
    sellerVatNumber: cn.sellerVatNumber ?? null,
    buyerVatNumber: cn.buyerVatNumber ?? null,
    lines: lines.map((line) => ({
      _id: line.id,
      invoiceLineId: line.invoiceLineId,
      debitNoteLineId: line.debitNoteLineId ?? null,
      desc: line.description,
      ar: line.descriptionAr ?? '',
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: count(line.unitPriceHalalas),
      lineAmountHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
      taxId: line.taxId ?? null,
      incomeAccountId: line.incomeAccountId ?? null,
    })),
    refunds: refunds.map(presentRefund),
  })
}

/** `GET /credit-notes`' query: `page`, `pageSize` (≤ 200, the list ceiling
 *  everywhere), `filter[status]` (a credit-note status, else 400 — a filter
 *  that silently matches nothing reads as "no credit notes"), `q`, and
 *  `sort=field[:asc|:desc]` over a fixed whitelist (default newest first).
 *  Fastify leaves `filter[status]` as a flat key; a nested `filter.status` is
 *  accepted too. */
function parseCreditNoteListQuery(raw: unknown): {
  page: number
  pageSize: number
  status?: string
  q?: string
  sort: { column: CreditNoteSort; dir: 'asc' | 'desc' }
} {
  const flat = (raw ?? {}) as Record<string, unknown>
  const intOf = (value: unknown, name: string, fallback: number, max: number): number => {
    if (value === undefined || value === '') return fallback
    const n = Number(value)
    if (!Number.isInteger(n) || n < 1 || n > max) {
      throw badRequest(`"${name}" must be a whole number from 1 to ${max}.`, name)
    }
    return n
  }
  const page = intOf(flat.page, 'page', 1, 1_000_000)
  const pageSize = intOf(flat.pageSize, 'pageSize', 25, 200)

  const nested = (flat.filter ?? {}) as Record<string, unknown>
  const statusRaw = flat['filter[status]'] ?? nested.status
  let status: string | undefined
  if (statusRaw !== undefined && statusRaw !== '') {
    const parsed = creditNoteStatus.safeParse(statusRaw)
    if (!parsed.success) {
      throw badRequest(`"filter[status]" must be one of ${creditNoteStatus.options.join(', ')}.`, 'filter.status')
    }
    status = parsed.data
  }

  let q: string | undefined
  if (flat.q !== undefined && flat.q !== '') {
    if (typeof flat.q !== 'string' || flat.q.length > 100) throw badRequest('"q" must be at most 100 characters.', 'q')
    q = flat.q.trim() || undefined
  }

  let sort: { column: CreditNoteSort; dir: 'asc' | 'desc' } = { column: 'createdAt', dir: 'desc' }
  if (flat.sort !== undefined && flat.sort !== '') {
    const [column, dir = 'asc'] = String(flat.sort).split(':')
    if (!(CREDIT_NOTE_SORTS as readonly string[]).includes(column ?? '') || (dir !== 'asc' && dir !== 'desc')) {
      throw badRequest(`"sort" must be one of ${CREDIT_NOTE_SORTS.join(', ')}, optionally with :asc or :desc.`, 'sort')
    }
    sort = { column: column as CreditNoteSort, dir }
  }
  return { page, pageSize, status, q, sort }
}
