/** Billing core routes (C3, PLAN §2 `BillingService`).
 *
 *   GET  /billing/invoices/:id                     invoices:v   kind, billing status, rejection reasons
 *   POST /billing/invoices/:id/submit              invoices:e   draft → sending → cleared | rejected
 *   POST /billing/invoices/:id/fix-and-resubmit    invoices:e   only when rejected
 *   POST /billing/invoices/:id/credit-notes        invoices:e   the only correction of a cleared invoice
 *   POST /billing/jobs/:id/invoices                invoices:c   issueForJob: drafts from the payer strategy
 *   POST /billing/payments                         payments:c   money from a partner, Idempotency-Key required
 *   GET  /billing/payments/:id                     payments:v
 *   POST /billing/payments/:id/allocate            payments:c   oldest first | explicit
 *   GET  /billing/partners/:id/exposure            invoices:v
 *   GET  /billing/partners/:id/would-exceed        invoices:v   ?extraHalalas=
 *   GET  /billing/partners/:id/kpis                invoices:v
 *   PUT  /billing/partners/:id/hold                invoices:e
 *   POST /billing/invoices/:id/short-pay           invoices:e   accept ⇒ credit note; dispute ⇒ dispute
 *   GET  /billing/invoices/:id/disputes            invoices:v
 *   POST /billing/invoices/:id/disputes            invoices:e
 *   POST /billing/disputes/:id/resolve             invoices:e
 *
 *  Every route checks its permission and reads and writes through
 *  `withTenant`; every total is computed on the server. Issuing an invoice or
 *  a credit note is the existing flow in `routes/invoices.ts`, handed in by
 *  `registerInvoiceRoutes`, so signing, the chain and ZATCA stay in one
 *  place. With ZATCA not configured for the tenant, submit and every credit
 *  answer 503 `external_dependency_unavailable` in both languages and write
 *  nothing. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { and, eq, inArray, sql } from 'drizzle-orm'
import type { z } from 'zod'
import {
  billingAllocate,
  billingCreditNote,
  billingDisputeCreate,
  billingDisputeResolve,
  billingFixAndResubmit,
  billingPartnerHold,
  billingPaymentCreate,
  billingShortPay,
  billingSubmit,
  type InvoiceKind,
} from '@salis/contract'
import { billingStatusOf, defaultKind, shortfallOf, wouldExceed } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { creditNotes, invoiceDisputes, invoices } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { metaOf, principalOf } from '../http/context'
import { ApiError, badRequest, externalDependencyUnavailable } from '../http/errors'
import { assertNotImpersonating } from '../security/impersonation'
import { requirePermission } from '../security/permissions'
import { assertTransition } from '../writers'
import {
  allocatePayment,
  assertCleared,
  assertZatcaReady,
  billingView,
  createDispute,
  disputeView,
  draftResubmission,
  exposureOf,
  issueForJob,
  loadDispute,
  loadInvoiceRow,
  partnerKpis,
  paymentView,
  recordPartnerPayment,
  recordShortPay,
  refuse,
  resolveDispute,
  setDraftKind,
  setPartnerHold,
  shortPayView,
} from '../services/billing'
import type { InvoiceRouteDeps } from './invoices'
import { draftAmountCreditNote, draftCreditNote, idempotencyKeyOf, once } from './invoices'

/** The issue flows of `routes/invoices.ts`. */
export interface BillingIssuers {
  issueInvoice(request: FastifyRequest, principal: Principal, id: string, opts?: { kind?: InvoiceKind }): Promise<unknown>
  issueCreditNote(request: FastifyRequest, principal: Principal, id: string): Promise<unknown>
}

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

/** `GovAccessNotConfigured` as the client sees it: 503 in both languages. */
function govRefusal(cause: unknown): never {
  if (cause instanceof GovAccessNotConfigured) {
    throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
  }
  throw cause
}

const idOf = (request: FastifyRequest) => (request.params as { id: string }).id
const today = () => new Date().toISOString().slice(0, 10)

export function registerBillingRoutes(app: FastifyInstance, deps: InvoiceRouteDeps, issuers: BillingIssuers): void {
  /** Issue a drafted credit note; a refused issue cancels the draft, so a
   *  failed correction leaves nothing behind. */
  async function issueDraftedNote(request: FastifyRequest, principal: Principal, creditNoteId: string) {
    try {
      await issuers.issueCreditNote(request, principal, creditNoteId)
    } catch (cause) {
      await withTenant(deps.db, principal, (tx) =>
        tx
          .update(creditNotes)
          .set({ status: 'cancelled', updatedBy: principal.userId })
          .where(and(eq(creditNotes.id, creditNoteId), eq(creditNotes.status, 'draft'))),
      )
      throw cause
    }
  }

  app.get('/billing/invoices/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    return withTenant(deps.db, principal, async (tx) => billingView(await loadInvoiceRow(tx, idOf(request))))
  })

  /* ── submit ── */
  app.post('/billing/invoices/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingSubmit, request.body)
    const id = await withTenant(deps.db, principal, async (tx) => {
      const row = await loadInvoiceRow(tx, idOf(request), true)
      const status = billingStatusOf(row)
      if (status === 'rejected') {
        throw refuse('conflict', `${row.code} was rejected by ZATCA; fix it and resubmit.`, `رُفضت الفاتورة ${row.code} من الهيئة؛ صحّحها وأعد إرسالها.`, 'status')
      }
      if (status !== 'draft') {
        throw refuse('conflict', `${row.code} has already been submitted.`, `سبق إرسال الفاتورة ${row.code}.`, 'status')
      }
      await assertZatcaReady(deps.zatca, tx, row.orgId).catch(govRefusal)
      const kind = body.kind ?? (row.invoiceKind as InvoiceKind | null) ?? defaultKind(row.buyerVatNumber)
      await setDraftKind(tx, principal, row, kind)
      return row.id
    })
    await issuers.issueInvoice(request, principal, id)
    return withTenant(deps.db, principal, async (tx) => billingView(await loadInvoiceRow(tx, id)))
  })

  /* ── fix and resubmit ── */
  app.post('/billing/invoices/:id/fix-and-resubmit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingFixAndResubmit, request.body)
    const newId = await withTenant(deps.db, principal, async (tx) => {
      const rejected = await loadInvoiceRow(tx, idOf(request), true)
      if (billingStatusOf(rejected) !== 'rejected' || rejected.status !== 'rejected') {
        throw refuse(
          'conflict',
          `Only a ZATCA-rejected invoice is fixed and resubmitted; ${rejected.code} is not.`,
          `لا يُصحَّح ويُعاد إرسال إلا فاتورة رفضتها الهيئة؛ الفاتورة ${rejected.code} ليست كذلك.`,
          'status',
        )
      }
      await assertZatcaReady(deps.zatca, tx, rejected.orgId).catch(govRefusal)
      /* The rejected document's chain position is spent and its signature is
       * immutable: it is voided, and the corrected supply is a new invoice. */
      assertTransition('invoice', rejected.status, 'cancelled')
      await tx
        .update(invoices)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(and(eq(invoices.id, rejected.id), eq(invoices.version, rejected.version)))
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'invoice',
        entityId: rejected.id,
        before: { status: rejected.status, zatcaStatus: rejected.zatcaStatus },
        after: { status: 'cancelled' },
        reason: `fix and resubmit: ${body.reason}`,
        ...metaOf(request),
      })
      return (await draftResubmission(tx, principal, rejected, body.patch, metaOf(request))).id
    })
    await issuers.issueInvoice(request, principal, newId)
    return withTenant(deps.db, principal, async (tx) => billingView(await loadInvoiceRow(tx, newId)))
  })

  /* ── credit note ── */
  app.post('/billing/invoices/:id/credit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingCreditNote, request.body)
    const cnId = await withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoiceRow(tx, idOf(request), true)
      assertCleared(invoice)
      await assertZatcaReady(deps.zatca, tx, invoice.orgId).catch(govRefusal)
      const cn = (await draftCreditNote(tx, request, principal, invoice.id, { ...body, lines: body.lines })) as { _id: string }
      return cn._id
    })
    await issueDraftedNote(request, principal, cnId)
    reply.code(201)
    return withTenant(deps.db, principal, async (tx) => {
      const [cn] = await tx.select().from(creditNotes).where(eq(creditNotes.id, cnId)).limit(1)
      return { creditNoteId: cnId, code: cn?.code, status: cn?.status, zatcaStatus: cn?.zatcaStatus ?? null, totalHalalas: cn?.totalHalalas }
    })
  })

  /* ── invoices for a released card ── */
  app.post('/billing/jobs/:id/invoices', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const rows = await withTenant(deps.db, principal, (tx) => issueForJob(tx, principal, idOf(request), metaOf(request)))
    reply.code(201)
    return { invoices: rows.map(billingView) }
  })

  /* ── payments ── */
  app.post('/billing/payments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    assertNotImpersonating(principal, 'payments')
    const body = parse(billingPaymentCreate, request.body)
    const key = idempotencyKeyOf(request, 'Recording a payment')
    const result = await withTenant(deps.db, principal, (tx) =>
      once(tx, request, { principal, endpoint: 'POST /billing/payments', status: 201, key }, async () =>
        paymentView(tx, await recordPartnerPayment(tx, principal, body, metaOf(request))),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/billing/payments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    return withTenant(deps.db, principal, (tx) => paymentView(tx, idOf(request)))
  })

  app.post('/billing/payments/:id/allocate', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    assertNotImpersonating(principal, 'payments')
    const body = parse(billingAllocate, request.body)
    return withTenant(deps.db, principal, (tx) => allocatePayment(tx, principal, idOf(request), body, metaOf(request)))
  })

  /* ── exposure ── */
  app.get('/billing/partners/:id/exposure', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    return withTenant(deps.db, principal, (tx) => exposureOf(tx, idOf(request), today()))
  })

  app.get('/billing/partners/:id/would-exceed', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const raw = (request.query as { extraHalalas?: string }).extraHalalas
    /* Digits only: an empty value is not zero, and `Number('')` would say it is. */
    if (typeof raw !== 'string' || !/^\d{1,15}$/.test(raw.trim())) {
      throw new ApiError('bad_request', 'extraHalalas must be a whole number of halalas.', {
        field: 'extraHalalas',
        messages: { en: 'extraHalalas must be a whole number of halalas.', ar: 'يجب أن يكون المبلغ الإضافي عددًا صحيحًا من الهللات.' },
      })
    }
    const extra = Number(raw.trim())
    return withTenant(deps.db, principal, async (tx) => {
      const exposure = await exposureOf(tx, idOf(request), today())
      return { ...exposure, extraHalalas: extra, wouldExceed: wouldExceed(exposure, extra) }
    })
  })

  app.get('/billing/partners/:id/kpis', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    return withTenant(deps.db, principal, (tx) => partnerKpis(tx, idOf(request)))
  })

  app.put('/billing/partners/:id/hold', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingPartnerHold, request.body)
    return withTenant(deps.db, principal, async (tx) => {
      await setPartnerHold(tx, principal, idOf(request), body, metaOf(request))
      return exposureOf(tx, idOf(request), today())
    })
  })

  /* ── short pay ── */
  app.post('/billing/invoices/:id/short-pay', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingShortPay, request.body)
    const prepared = await withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoiceRow(tx, idOf(request), true)
      assertCleared(invoice)
      if (body.receivedHalalas < invoice.paidHalalas) {
        throw refuse(
          'rule_violated',
          'What was received cannot be less than what is already allocated to this invoice.',
          'لا يقل المبلغ المستلم عن المبلغ الموزَّع على هذه الفاتورة.',
          'receivedHalalas',
        )
      }
      const shortfall = shortfallOf(invoice, body.receivedHalalas)
      if (shortfall === null) {
        throw refuse('rule_violated', 'Nothing is short: the payer paid the invoice in full.', 'لا يوجد نقص: سدّد الدافع الفاتورة كاملة.', 'receivedHalalas')
      }
      if (body.resolution === 'dispute') {
        const dispute = await createDispute(
          tx,
          principal,
          invoice,
          { reasonCode: body.reasonCode ?? 'short_pay', note: body.note ? `${body.reason} — ${body.note}` : body.reason, amountHalalas: shortfall },
          metaOf(request),
        )
        const sp = await recordShortPay(
          tx,
          principal,
          invoice,
          { receivedHalalas: body.receivedHalalas, shortfallHalalas: shortfall, reason: body.reason, resolution: 'dispute', creditNoteId: null, disputeId: dispute.id },
          metaOf(request),
        )
        return { done: shortPayView(sp) }
      }
      await assertZatcaReady(deps.zatca, tx, invoice.orgId).catch(govRefusal)
      const cn = (await draftAmountCreditNote(tx, request, principal, invoice.id, {
        grossHalalas: shortfall,
        reason: `Short pay accepted: ${body.reason}`,
        description: 'Short-pay settlement',
        descriptionAr: 'تسوية نقص السداد',
      })) as { _id: string }
      return { invoiceId: invoice.id, creditNoteId: cn._id, shortfall }
    })
    reply.code(201)
    if ('done' in prepared) return prepared.done
    await issueDraftedNote(request, principal, prepared.creditNoteId)
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoiceRow(tx, prepared.invoiceId)
      const sp = await recordShortPay(
        tx,
        principal,
        invoice,
        {
          receivedHalalas: body.receivedHalalas,
          shortfallHalalas: prepared.shortfall,
          reason: body.reason,
          resolution: 'accept',
          creditNoteId: prepared.creditNoteId,
          disputeId: null,
        },
        metaOf(request),
      )
      return shortPayView(sp)
    })
  })

  /* ── disputes ── */
  app.get('/billing/invoices/:id/disputes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoiceRow(tx, idOf(request))
      const rows = await tx.select().from(invoiceDisputes).where(eq(invoiceDisputes.invoiceId, invoice.id))
      return { rows: rows.map(disputeView) }
    })
  })

  app.post('/billing/invoices/:id/disputes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingDisputeCreate, request.body)
    const row = await withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoiceRow(tx, idOf(request))
      assertCleared(invoice)
      return createDispute(tx, principal, invoice, body, metaOf(request))
    })
    reply.code(201)
    return disputeView(row)
  })

  app.post('/billing/disputes/:id/resolve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(billingDisputeResolve, request.body)
    if (body.outcome === 'no_change') {
      return withTenant(deps.db, principal, async (tx) => {
        const dispute = await loadDispute(tx, idOf(request), true)
        return disputeView(await resolveDispute(tx, principal, dispute, { outcome: 'no_change', note: body.note, creditNoteId: null }, metaOf(request)))
      })
    }
    const cnId = await withTenant(deps.db, principal, async (tx) => {
      const dispute = await loadDispute(tx, idOf(request), true)
      if (dispute.status !== 'open') throw refuse('conflict', 'This dispute is already resolved.', 'سبق حل هذا الاعتراض.', 'status')
      /* The invoice lock serialises every settlement of this invoice (short
       * pays, disputes, credit notes): the second waits, then counts the
       * first one's note, draft or issued. */
      const invoice = await loadInvoiceRow(tx, dispute.invoiceId, true)
      assertCleared(invoice)
      const [settling] = await tx
        .select({ id: creditNotes.id })
        .from(creditNotes)
        .where(
          and(
            eq(creditNotes.invoiceId, invoice.id),
            inArray(creditNotes.status, ['draft', 'issued']),
            sql`coalesce(${creditNotes.zatcaStatus}, '') <> 'rejected'`,
            sql`${creditNotes.reason} like ${`Dispute ${dispute.id} %`}`,
          ),
        )
        .limit(1)
      if (settling) throw refuse('conflict', 'This dispute is already being settled.', 'تجري تسوية هذا الاعتراض بالفعل.', 'status')
      await assertZatcaReady(deps.zatca, tx, invoice.orgId).catch(govRefusal)
      const cn = (await draftAmountCreditNote(tx, request, principal, invoice.id, {
        grossHalalas: body.creditHalalas,
        reason: `Dispute ${dispute.id} settled: ${body.note}`,
        description: 'Dispute settlement',
        descriptionAr: 'تسوية اعتراض',
      })) as { _id: string }
      return cn._id
    })
    await issueDraftedNote(request, principal, cnId)
    return withTenant(deps.db, principal, async (tx) => {
      const dispute = await loadDispute(tx, idOf(request), true)
      return disputeView(await resolveDispute(tx, principal, dispute, { outcome: 'credit_note', note: body.note, creditNoteId: cnId }, metaOf(request)))
    })
  })
}
