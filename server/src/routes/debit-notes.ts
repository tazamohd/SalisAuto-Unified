/** Debit notes (ZATCA 383): additional charges on an issued invoice. HTTP.
 *
 *    POST /invoices/:id/debit-notes     a draft (lines priced by the server)
 *    GET  /invoices/:id/debit-notes     an invoice's notes
 *    GET  /debit-notes/:id              one note, its lines and payments
 *    POST /debit-notes/:id/issue        a tax document: signed, chained, posted
 *    POST /debit-notes/:id/cancel       withdraw a draft
 *    POST /debit-notes/:id/payments     money received (Idempotency-Key required)
 *    POST /debit-notes/:id/credit-notes a draft reversal
 *    GET  /debit-notes/:id/credit-notes its reversals
 *
 *  This file parses requests, checks permissions, runs each use case inside
 *  `withTenant()` and the idempotency guard, and presents the result. The
 *  rules live in `modules/debit-notes/debit-notes.service.ts` and every query
 *  in `modules/debit-notes/debit-notes.repository.ts`.
 *
 *  RBAC, from the invoice grants rather than a new module, as credit notes:
 *  reading needs `invoices:v`; create, issue and cancel need `invoices:e`
 *  (issue also runs the approval ceiling on the invoice's running debit
 *  total, in the service); a payment needs `payments:c`.
 *
 *  ZATCA Phase 2, as for invoices and credit notes: an onboarded org's note is
 *  signed in the profile of the invoice it adds to and takes its place in the
 *  org's ICV/PIH chain. A standard (B2B) note is cleared synchronously after
 *  the issue commits and is not payable, shareable or posted until it is; a
 *  simplified one is posted at issue and reported in the background. */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  creditNoteRefundCreate,
  debitNoteCreate,
  debitNotePaymentCreate,
  debitNoteReversalCreate,
  ZATCA_DEBIT_NOTE_TYPE_CODE,
} from '@salis/contract'
import { lineAmountHalalas } from '@salis/contract/rules'
import { NO_MOVE } from '../accounting/document-postings'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as debitNotes from '../modules/debit-notes/debit-notes.service'
import type { DebitNoteDetail } from '../modules/debit-notes/debit-notes.service'
import type { CreditNoteDetail } from '../modules/invoices/invoices.service'
import { count, meta, sarString } from '../present'
import { redact, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { zatcaShareable } from '../zatca/share'
import { idempotencyKeyOf, once, presentCreditNote, presentRefund, submitAfterCommit, type InvoiceRouteDeps } from './invoices'

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown, what: string): z.output<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data
}

function presentDebitNote(principal: Principal, detail: DebitNoteDetail) {
  const { note: dn, lines, payments: pays, move = NO_MOVE } = detail
  const iso = (value: Date | string | null) => (value ? new Date(value).toISOString() : null)
  return redact(principal, {
    ...meta(dn),
    id: dn.code,
    code: dn.code,
    /* Finance F1-06: the note's move (`out_invoice`) and where its payment
     * stands; null for a note with no posted entry. */
    moveId: move.moveId,
    paymentState: move.paymentState,
    residualHalalas: move.residualHalalas,
    invoiceId: dn.invoiceId,
    invoiceCode: dn.invoiceCode,
    status: dn.status,
    reasonCode: dn.reasonCode,
    reason: dn.reason,
    subtotalHalalas: count(dn.subtotalHalalas),
    discountHalalas: count(dn.discountHalalas),
    taxHalalas: count(dn.taxHalalas),
    totalHalalas: count(dn.totalHalalas),
    amount: sarString(dn.totalHalalas),
    paidHalalas: count(dn.paidHalalas),
    /* Reversal credit notes (`drizzle/0051`): the total credited, and the
     * part that reduced this receivable rather than becoming refundable. */
    creditedHalalas: count(dn.creditedHalalas),
    creditAppliedHalalas: count(dn.creditAppliedHalalas),
    balanceHalalas: count(dn.totalHalalas) - count(dn.paidHalalas) - count(dn.creditAppliedHalalas),
    issuedAt: iso(dn.issuedAt),
    zatca: {
      /* The QR is withheld while a standard note awaits clearance or was
       * rejected: it is not shareable until cleared. */
      status: dn.zatcaStatus ?? null,
      profile: dn.zatcaProfile ?? null,
      uuid: dn.zatcaUuid ?? null,
      icv: dn.icv ?? null,
      qrCode: zatcaShareable(dn) ? (dn.qrCode ?? null) : null,
      documentTypeCode: ZATCA_DEBIT_NOTE_TYPE_CODE,
      billingReference: dn.invoiceCode,
      billingReferenceIssuedAt: iso(dn.invoiceIssuedAt),
      reasonCode: dn.reasonCode,
      reason: dn.reason,
    },
    sellerVatNumber: dn.sellerVatNumber ?? null,
    buyerVatNumber: dn.buyerVatNumber ?? null,
    lines: lines.map((line) => ({
      _id: line.id,
      desc: line.description,
      ar: line.descriptionAr ?? '',
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: count(line.unitPriceHalalas),
      lineAmountHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
      part: line.partSku ?? '',
      taxId: line.taxId ?? null,
      incomeAccountId: line.incomeAccountId ?? null,
    })),
    payments: pays.map((p) => ({
      _id: p.id,
      paidOn: p.paidOn,
      method: p.method,
      reference: p.reference ?? null,
      amountHalalas: count(p.amountHalalas),
    })),
  })
}

function presentReversal(principal: Principal, detail: CreditNoteDetail) {
  return presentCreditNote(principal, detail.note, detail.lines, detail.refunds, detail.move)
}

export function registerDebitNoteRoutes(app: FastifyInstance, deps: InvoiceRouteDeps): void {
  /* --------------------------------------------------------------- draft */
  app.post('/invoices/:id/debit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const input = parse(debitNoteCreate, request.body, 'debit note')
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices/:id/debit-notes', status: 201, key }, async () =>
        presentDebitNote(principal, await debitNotes.createDebitNote(tx, principal, id, input, metaOf(request))),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  /* --------------------------------------------------------------- reads */
  app.get('/debit-notes/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const dn = await debitNotes.loadDebitNote(tx, id)
      return presentDebitNote(principal, await debitNotes.debitNoteDetail(tx, dn))
    })
  })

  app.get('/invoices/:id/debit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const { invoice, details, debitedHalalas } = await debitNotes.invoiceDebitNotes(tx, id)
      return {
        invoiceId: invoice.id,
        invoiceCode: invoice.code,
        debitedHalalas,
        rows: details.map((detail) => presentDebitNote(principal, detail)),
      }
    })
  })

  /* --------------------------------------------------------------- issue */
  app.post('/debit-notes/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }

    const issued = await withTenant(deps.db, principal, async (tx) =>
      debitNotes.issueDebitNote(tx, principal, id, { zatca: deps.zatca, meta: metaOf(request) }),
    )

    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.note.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) =>
          presentDebitNote(principal, await debitNotes.issuedDebitNoteDetail(tx, issued, { reload: true })),
        )
      }
      deps.zatca.schedule(issued.note.orgId, 0)
    }
    return withTenant(deps.db, principal, async (tx) =>
      presentDebitNote(principal, await debitNotes.issuedDebitNoteDetail(tx, issued)),
    )
  })

  /* -------------------------------------------------------------- cancel */
  app.post('/debit-notes/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) =>
      presentDebitNote(principal, await debitNotes.cancelDebitNote(tx, principal, id, metaOf(request))),
    )
  })

  /* ------------------------------------------------------------ payments */
  app.post('/debit-notes/:id/payments', async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07: a debit-note payment settles money owed. Reviewer finding on #154. */
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, 'payments', 'c')
    const input = parse(debitNotePaymentCreate, request.body, 'payment')
    const key = idempotencyKeyOf(request, 'Recording a payment')
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /debit-notes/:id/payments', status: 201, key }, async () => {
        const paid = await debitNotes.payDebitNote(tx, principal, id, input, metaOf(request))
        return {
          payment: { _id: paid.payment.id, paidOn: paid.paidOn, method: paid.payment.method, amountHalalas: paid.amount },
          debitNote: presentDebitNote(principal, paid.detail),
        }
      }),
    )
    reply.code(result.status)
    return result.body
  })
}

/* ================================================= reversal by credit note */

/** The routes that reverse a debit note, and the issue/refund handlers the
 *  invoice router dispatches to for such a credit note (`POST
 *  /credit-notes/:id/issue` and `/refund` serve every credit note). */
export function registerDebitReversalRoutes(app: FastifyInstance, deps: InvoiceRouteDeps): void {
  /** `POST /debit-notes/:id/credit-notes` — a draft reversal. Nothing is
   *  reserved by a draft; it is re-validated and re-priced at issue. */
  app.post('/debit-notes/:id/credit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const input = parse(debitNoteReversalCreate, request.body, 'credit note')
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /debit-notes/:id/credit-notes', status: 201, key }, async () =>
        presentReversal(principal, await debitNotes.createReversal(tx, principal, id, input, metaOf(request))),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/debit-notes/:id/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const { debitNote: dn, details } = await debitNotes.debitNoteReversals(tx, id)
      return {
        debitNoteId: dn.id,
        debitNoteCode: dn.code,
        creditedHalalas: count(dn.creditedHalalas),
        creditAppliedHalalas: count(dn.creditAppliedHalalas),
        balanceHalalas: count(dn.totalHalalas) - count(dn.paidHalalas) - count(dn.creditAppliedHalalas),
        rows: details.map((detail) => presentReversal(principal, detail)),
      }
    })
  })
}

/** Issue and refund for a credit note that reverses a debit note, dispatched
 *  from `POST /credit-notes/:id/issue` and `/refund` (whose permission and
 *  impersonation checks have already run). */
export function debitReversalHandlers(deps: InvoiceRouteDeps): NonNullable<InvoiceRouteDeps['debitReversal']> {
  return {
    async issue(request: FastifyRequest, principal: Principal, id: string) {
      const issued = await withTenant(deps.db, principal, async (tx) =>
        debitNotes.issueReversal(tx, principal, id, { zatca: deps.zatca, meta: metaOf(request) }),
      )

      if (issued.submissionId && deps.zatca) {
        if (issued.profile === 'standard') {
          await submitAfterCommit(deps.zatca, request, issued.note.orgId, issued.submissionId)
          return withTenant(deps.db, principal, async (tx) =>
            presentReversal(principal, await debitNotes.issuedReversalDetail(tx, issued, { reload: true })),
          )
        }
        deps.zatca.schedule(issued.note.orgId, 0)
      }
      return withTenant(deps.db, principal, async (tx) =>
        presentReversal(principal, await debitNotes.issuedReversalDetail(tx, issued)),
      )
    },

    async refund(request: FastifyRequest, reply: FastifyReply, principal: Principal) {
      const input = parse(creditNoteRefundCreate, request.body, 'refund')
      const key = idempotencyKeyOf(request, 'Recording a refund')
      const { id } = request.params as { id: string }
      const result = await withTenant(deps.db, principal, async (tx) =>
        once(tx, request, { principal, endpoint: 'POST /credit-notes/:id/refund', status: 201, key }, async () => {
          const { refund, detail } = await debitNotes.refundReversal(tx, principal, id, input, metaOf(request))
          return { refund: presentRefund(refund), creditNote: presentReversal(principal, detail) }
        }),
      )
      reply.code(result.status)
      return result.body
    },
  }
}
