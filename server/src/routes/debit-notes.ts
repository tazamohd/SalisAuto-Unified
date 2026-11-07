/** Debit notes (ZATCA 383): additional charges on an issued invoice.
 *
 *    POST /invoices/:id/debit-notes     a draft (lines priced by the server)
 *    GET  /invoices/:id/debit-notes     an invoice's notes
 *    GET  /debit-notes/:id              one note, its lines and payments
 *    POST /debit-notes/:id/issue        a tax document: signed, chained, posted
 *    POST /debit-notes/:id/cancel       withdraw a draft
 *    POST /debit-notes/:id/payments     money received (Idempotency-Key required)
 *
 *  A debit note is its own receivable (`entities/debitNote.ts` says why): it
 *  carries its own total and `paidHalalas`, and the invoice it references is
 *  never modified — an issued invoice is immutable.
 *
 *  RBAC, from the invoice grants rather than a new module, as credit notes:
 *  reading needs `invoices:v`; create, issue and cancel need `invoices:e`,
 *  and issue also runs `requireApproval` on the invoice's running debit total
 *  (issued notes + this one), so a role cannot bill more on notes than its
 *  ceiling by splitting them; a payment needs `payments:c`.
 *
 *  ZATCA Phase 2, as for invoices and credit notes: an onboarded org's note is
 *  signed in the profile of the invoice it adds to and takes its place in the
 *  org's ICV/PIH chain. A standard (B2B) note is cleared synchronously after
 *  the issue commits and is not payable, shareable or posted until it is; a
 *  simplified one is posted at issue and reported in the background.
 *
 *  Lock order: invoice FOR UPDATE → debit_note FOR UPDATE → INV-CHAIN →
 *  chart_of_accounts → JE sequence (`db/document-sequences.ts`). */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  creditNoteRefundCreate,
  debitNoteCreate,
  debitNotePaymentCreate,
  debitNoteReversalCreate,
  INVOICE_CREDITABLE_STATUSES,
  QTY_SCALE,
  ZATCA_DEBIT_NOTE_TYPE_CODE,
} from '@salis/contract'
import {
  checkCreditQuantity,
  checkRefund,
  computeCreditNoteTotals,
  computeInvoiceTotals,
  lineAmountHalalas,
  quantityToMilli,
} from '@salis/contract/rules'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { applyDebitReversalEffects } from '../accounting/credit-effects'
import { postedEntryIdOf } from '../accounting/posting'
import { recordAccountPayment } from '../accounting/account-payments'
import { matchLineAgainstEntries } from '../accounting/reconcile'
import { NO_MOVE, moveFactOf, moveFactsOf, syncPaymentState, type MoveFacts } from '../accounting/document-postings'
import { inheritedLineTaxIds, prepareDocumentLines } from '../accounting/taxes'
import { documentReceivable, partnerFor } from '../accounting/accounts'
import { writeAudit } from '../audit/audit'
import { creditNoteLines, creditNoteRefunds, creditNotes, debitNoteLines, debitNotePayments, debitNotes, organizations } from '../db/schema'
import { advanceInvoiceChain, lockChain, nextDocumentCode } from '../db/document-sequences'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { count, meta, sarString } from '../present'
import { redact, requireApproval, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { assertTransition } from '../writers'
import { pihOf } from '../zatca/chain'
import { creditNoteDocument, debitNoteDocument, postDebitNote, profileFor, ZatcaService } from '../zatca/service'
import { zatcaShareable } from '../zatca/share'
import { ZatcaTotalsError } from '../zatca/ubl'
import { QrValueTooLong } from '../zatca/xades'
import {
  creditNoteLinesOf,
  creditNoteRefundsOf,
  idempotencyKeyOf,
  loadCreditNote,
  loadInvoice,
  once,
  presentCreditNote,
  presentRefund,
  submitAfterCommit,
  type InvoiceRouteDeps,
} from './invoices'

type DebitNoteRecord = typeof debitNotes.$inferSelect
type DebitNoteLineRecord = typeof debitNoteLines.$inferSelect
type DebitNotePaymentRecord = typeof debitNotePayments.$inferSelect

/** The invoice states a debit note may be raised against: issued, a tax
 *  document (not awaiting clearance or rejected), and not voided or fully
 *  reversed. A paid invoice may take one — that is the case a separate
 *  receivable exists for. The contract's creditable list: the same states. */
const DEBITABLE_STATUSES: readonly string[] = INVOICE_CREDITABLE_STATUSES

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown, what: string): z.output<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data
}

async function loadDebitNote(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<DebitNoteRecord> {
  const base = tx
    .select()
    .from(debitNotes)
    .where(and(isNull(debitNotes.deletedAt), sql`(${debitNotes.id} = ${ref} or ${debitNotes.code} = ${ref})`))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  /* Another tenant's note is invisible under RLS: 404, never 403. */
  if (!row) throw notFound('Debit note')
  return row
}

async function linesOf(tx: Tx, id: string): Promise<DebitNoteLineRecord[]> {
  return tx
    .select()
    .from(debitNoteLines)
    .where(and(eq(debitNoteLines.debitNoteId, id), isNull(debitNoteLines.deletedAt)))
    .orderBy(debitNoteLines.sort)
}

async function paymentsOf(tx: Tx, id: string): Promise<DebitNotePaymentRecord[]> {
  return tx
    .select()
    .from(debitNotePayments)
    .where(and(eq(debitNotePayments.debitNoteId, id), isNull(debitNotePayments.deletedAt)))
    .orderBy(debitNotePayments.paidOn)
}

function presentDebitNote(
  principal: Principal,
  dn: DebitNoteRecord,
  lines: readonly DebitNoteLineRecord[],
  pays: readonly DebitNotePaymentRecord[],
  move: MoveFacts = NO_MOVE,
) {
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

function assertDebitable(invoice: { code: string; status: string; issuedAt: Date | null }): void {
  if (!DEBITABLE_STATUSES.includes(invoice.status)) {
    throw ruleViolated(
      `A debit note can only add to an issued tax invoice — ${invoice.code} is ${invoice.status}.`,
      'status',
    )
  }
  if (!invoice.issuedAt) {
    throw ruleViolated(`${invoice.code} has no issue date on record, so it cannot be referenced by a debit note.`, 'status')
  }
}

/** Σ issued debit-note totals on an invoice — the running figure the
 *  approval ceiling is applied to. */
async function issuedDebitTotal(tx: Tx, invoiceId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${debitNotes.totalHalalas}), 0)` })
    .from(debitNotes)
    .where(and(eq(debitNotes.invoiceId, invoiceId), eq(debitNotes.status, 'issued'), isNull(debitNotes.deletedAt)))
  return Number(row?.total ?? 0)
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
      once(tx, request, { principal, endpoint: 'POST /invoices/:id/debit-notes', status: 201, key }, async () => {
        const invoice = await loadInvoice(tx, id)
        assertDebitable(invoice)
        /* Priced here, from the request's quantities and net unit prices;
         * no figure the client sends is a total. */
        const totals = computeInvoiceTotals(
          input.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
          0,
        )
        const dnId = ulid()
        const [dn] = await tx
          .insert(debitNotes)
          .values({
            id: dnId,
            orgId: invoice.orgId,
            /* The invoice's branch: the note belongs with the document it
             * adds to, and r_branch then shows both or neither. */
            branchId: invoice.branchId,
            code: await nextDocumentCode(tx, 'DN', { yearly: true }),
            invoiceId: invoice.id,
            invoiceCode: invoice.code,
            invoiceIssuedAt: invoice.issuedAt as Date,
            customerId: invoice.customerId,
            customerName: invoice.customerName,
            status: 'draft',
            reasonCode: input.reasonCode,
            reason: input.reason,
            subtotalHalalas: totals.subtotalHalalas,
            discountHalalas: totals.discountHalalas,
            taxHalalas: totals.taxHalalas,
            totalHalalas: totals.totalHalalas,
            buyerVatNumber: invoice.buyerVatNumber,
            notes: input.notes ?? null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!dn) throw notFound('Debit note')
        const lineTaxIds = await prepareDocumentLines(tx, principal, input.lines)
        const lines = await tx
          .insert(debitNoteLines)
          .values(
            input.lines.map((line, index) => ({
              id: ulid(),
              orgId: invoice.orgId,
              branchId: invoice.branchId,
              debitNoteId: dnId,
              description: line.description,
              descriptionAr: line.descriptionAr ?? null,
              kind: line.kind,
              qty: line.qty,
              unitPriceHalalas: line.unitPriceHalalas,
              partSku: line.partSku ?? null,
              taxId: lineTaxIds[index] as string,
              incomeAccountId: line.incomeAccountId ?? null,
              sort: index,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })),
          )
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'debit_note',
          entityId: dnId,
          after: dn,
          reason: `against ${invoice.code}: ${input.reason}`,
          ...metaOf(request),
        })
        return presentDebitNote(principal, dn, lines.sort((a, b) => a.sort - b.sort), [])
      }),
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
      const dn = await loadDebitNote(tx, id)
      return presentDebitNote(principal, dn, await linesOf(tx, dn.id), await paymentsOf(tx, dn.id), await moveFactOf(tx, 'debit_note', dn.id))
    })
  })

  app.get('/invoices/:id/debit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, id)
      const notes = await tx
        .select()
        .from(debitNotes)
        .where(and(eq(debitNotes.invoiceId, invoice.id), isNull(debitNotes.deletedAt)))
        .orderBy(debitNotes.createdAt)
      const moveOf = await moveFactsOf(tx, 'debit_note', notes.map((n) => n.id))
      const rows = []
      for (const dn of notes) {
        rows.push(presentDebitNote(principal, dn, await linesOf(tx, dn.id), await paymentsOf(tx, dn.id), moveOf.get(dn.id)))
      }
      return {
        invoiceId: invoice.id,
        invoiceCode: invoice.code,
        debitedHalalas: notes.filter((n) => n.status === 'issued').reduce((s, n) => s + count(n.totalHalalas), 0),
        rows,
      }
    })
  })

  /* --------------------------------------------------------------- issue */
  app.post('/debit-notes/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }

    const issued = await withTenant(deps.db, principal, async (tx) => {
      const probe = await loadDebitNote(tx, id)
      const invoice = await loadInvoice(tx, probe.invoiceId, { forUpdate: true })
      const dn = await loadDebitNote(tx, probe.id, { forUpdate: true })
      if (dn.status === 'issued') throw conflict('This debit note has already been issued.')
      assertTransition('debitNote', dn.status, 'issued', { allowSame: false })
      assertDebitable(invoice)

      const lines = await linesOf(tx, dn.id)
      const totals = computeInvoiceTotals(lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })), 0)
      if (totals.totalHalalas !== dn.totalHalalas) {
        throw conflict(`${dn.code}'s lines come to ${totals.totalHalalas} halalas, not the ${dn.totalHalalas} it was drafted at.`)
      }
      /* Billing more commits an amount: the invoice's running debit total is
       * under the issuer's ceiling, read under the invoice lock. */
      requireApproval(principal, (await issuedDebitTotal(tx, invoice.id)) + totals.totalHalalas)

      const unit = deps.zatca ? await deps.zatca.unitForSigning(tx, invoice.orgId) : null
      const profile = (invoice.zatcaProfile as 'standard' | 'simplified' | null) ?? profileFor(invoice.buyerVatNumber)
      if (unit && profile === 'standard' && !invoice.buyerAddress) {
        throw ruleViolated(
          `A standard (B2B) debit note needs the buyer’s national address, and ${invoice.code} has none on record.`,
          'buyerAddress',
        )
      }
      const [orgRow] = await tx
        .select({ vatNumber: organizations.vatNumber })
        .from(organizations)
        .where(eq(organizations.id, invoice.orgId))
        .limit(1)
      if (!unit && !orgRow?.vatNumber) {
        throw ruleViolated(
          'This organization has no VAT registration number on file. Set it in organization settings before issuing debit notes.',
        )
      }

      const issuedAt = new Date()
      let zatcaSet: Partial<typeof debitNotes.$inferInsert> = {}
      if (unit && deps.zatca) {
        const { previousHash, icv } = await lockChain(tx, invoice.orgId)
        const position = ZatcaService.position({ icv, pih: pihOf(previousHash), issuedAt })
        let signed
        try {
          signed = deps.zatca.sign(debitNoteDocument(dn, lines, invoice, unit, position), unit)
        } catch (err) {
          if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
          if (err instanceof QrValueTooLong) throw ruleViolated(err.message, 'sellerName')
          throw err
        }
        await advanceInvoiceChain(tx, invoice.orgId, signed.invoiceHash)
        zatcaSet = {
          hashPrev: previousHash,
          hashSelf: signed.invoiceHash,
          hashScheme: 'zatca',
          icv,
          signedXml: signed.xml,
          qrCode: signed.qr,
          zatcaUuid: position.uuid,
          zatcaProfile: profile,
          zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
          zatcaMessages: { warnings: signed.warnings },
        }
      }

      const [after] = await tx
        .update(debitNotes)
        .set({
          status: 'issued',
          issuedAt,
          issuedBy: principal.userId,
          sellerVatNumber: unit ? unit.vatNumber : (orgRow?.vatNumber as string),
          ...zatcaSet,
          updatedBy: principal.userId,
        })
        .where(and(eq(debitNotes.id, dn.id), eq(debitNotes.version, dn.version)))
        .returning()
      if (!after) throw conflict('This debit note changed since you loaded it.')

      /* The receivable is posted now — unless this is a standard note
       * awaiting clearance, which the queue posts when ZATCA clears it. */
      if (after.zatcaStatus !== 'pending_clearance') {
        await postDebitNote(tx, { ...principal, branchId: after.branchId }, after)
      }

      const submissionId =
        unit && deps.zatca
          ? await deps.zatca.enqueue(tx, {
              orgId: invoice.orgId,
              documentType: 'debit_note',
              documentId: after.id,
              egsUnitId: unit.id,
              profile,
              issuedAt,
            })
          : null

      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'debit_note',
        entityId: after.id,
        before: dn,
        after: { ...after, signedXml: after.signedXml ? '[stored on the debit note]' : null },
        ...metaOf(request),
      })
      return { after, lines, submissionId, profile }
    })

    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.after.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) => {
          const dn = await loadDebitNote(tx, issued.after.id)
          return presentDebitNote(principal, dn, issued.lines, [], await moveFactOf(tx, 'debit_note', dn.id))
        })
      }
      deps.zatca.schedule(issued.after.orgId, 0)
    }
    return withTenant(deps.db, principal, async (tx) =>
      presentDebitNote(principal, issued.after, issued.lines, [], await moveFactOf(tx, 'debit_note', issued.after.id)),
    )
  })

  /* -------------------------------------------------------------- cancel */
  app.post('/debit-notes/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const dn = await loadDebitNote(tx, id, { forUpdate: true })
      if (dn.status === 'cancelled') throw conflict('This debit note is already cancelled.')
      assertTransition('debitNote', dn.status, 'cancelled', { allowSame: false })
      const [after] = await tx
        .update(debitNotes)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(and(eq(debitNotes.id, dn.id), eq(debitNotes.version, dn.version)))
        .returning()
      if (!after) throw conflict('This debit note changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'debit_note',
        entityId: dn.id,
        before: { status: dn.status },
        after: { status: 'cancelled' },
        ...metaOf(request),
      })
      return presentDebitNote(principal, after, await linesOf(tx, dn.id), [])
    })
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
        /* The row lock makes two concurrent payments safe: the second
         * re-reads a balance that already includes the first. */
        const dn = await loadDebitNote(tx, id, { forUpdate: true })
        if (dn.status !== 'issued') {
          throw ruleViolated(`Only an issued debit note takes a payment — ${dn.code} is ${dn.status}.`, 'status')
        }
        if (!zatcaShareable(dn)) {
          throw ruleViolated(
            dn.zatcaStatus === 'rejected'
              ? `ZATCA rejected ${dn.code}; it is not a tax document and takes no payment.`
              : `${dn.code} is awaiting ZATCA clearance and cannot take a payment until it is cleared.`,
            'status',
          )
        }
        const balance = dn.totalHalalas - dn.paidHalalas - dn.creditAppliedHalalas
        if (balance <= 0) throw ruleViolated(`${dn.code} is already paid in full.`, 'amountHalalas')
        const amount = input.amountHalalas ?? balance
        if (amount > balance) {
          throw ruleViolated(`${dn.code} has ${sarString(balance)} outstanding; ${sarString(amount)} was offered.`, 'amountHalalas')
        }

        const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
        const [payment] = await tx
          .insert(debitNotePayments)
          .values({
            id: ulid(),
            orgId: dn.orgId,
            branchId: dn.branchId,
            debitNoteId: dn.id,
            paidOn,
            method: input.method,
            reference: input.reference ?? null,
            amountHalalas: amount,
            note: input.note ?? null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!payment) throw notFound('Payment')
        const [after] = await tx
          .update(debitNotes)
          .set({ paidHalalas: dn.paidHalalas + amount, updatedBy: principal.userId })
          .where(and(eq(debitNotes.id, dn.id), eq(debitNotes.version, dn.version)))
          .returning()
        if (!after) throw conflict('This debit note changed since you loaded it.')
        /* Collecting turns the receivable into cash; revenue was recognised
         * when the note was posted. F1-07: an inbound `account_payments` row,
         * in the tender's journal through its payment method line (before, it
         * was numbered in the INV journal to the cash role whatever the
         * tender); its receivable line is matched against the note's. */
        /* F1-05: credits the receivable the note's own posting debited. */
        const partner = await partnerFor(tx, { orgId: dn.orgId, customerId: dn.customerId })
        const receivable = await documentReceivable(tx, dn.orgId, 'debit_note', dn.id)
        const notePrincipal = { ...principal, branchId: dn.branchId }
        const recorded = await recordAccountPayment(tx, notePrincipal, {
          paymentType: 'inbound',
          partnerType: 'customer',
          partnerRowId: partner?.id ?? null,
          linePartnerId: partner?.id ?? dn.customerId,
          method: input.method,
          amountHalalas: amount,
          paymentDate: paidOn,
          memo: input.note ?? null,
          reference: input.reference ?? null,
          counterpart: receivable,
          posting: {
            source: 'debit_note_payment',
            sourceId: payment.id,
            ref: dn.code,
            narration: `Payment received against debit note ${dn.code}`,
            name: `Payment ${dn.code}`,
          },
          source: 'debit_note_payment',
          sourceId: payment.id,
        })
        const noteEntryId = await postedEntryIdOf(tx, 'debit_note', dn.id)
        if (noteEntryId) await matchLineAgainstEntries(tx, notePrincipal, recorded.counterpartLineId, [noteEntryId])
        await syncPaymentState(tx, 'debit_note', dn.id, {
          totalHalalas: after.totalHalalas,
          paidHalalas: after.paidHalalas,
          creditAppliedHalalas: after.creditAppliedHalalas,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'pay',
          entity: 'debit_note',
          entityId: dn.id,
          before: { paidHalalas: dn.paidHalalas },
          after: { paidHalalas: after.paidHalalas, paymentId: payment.id },
          reason: input.note ?? null,
          ...metaOf(request),
        })
        return {
          payment: { _id: payment.id, paidOn, method: payment.method, amountHalalas: amount },
          debitNote: presentDebitNote(principal, after, await linesOf(tx, dn.id), await paymentsOf(tx, dn.id), await moveFactOf(tx, 'debit_note', dn.id)),
        }
      }),
    )
    reply.code(result.status)
    return result.body
  })
}

/* ================================================= reversal by credit note */

/** Reversed quantity per debit-note line, in integer thousandths: issued
 *  credit notes that ZATCA has not rejected (a note pending clearance still
 *  reserves its quantity). `exceptNoteId` leaves out the note being issued. */
async function reversedByLine(tx: Tx, debitNoteId: string, exceptNoteId?: string): Promise<Map<string, number>> {
  const rows = (await tx.execute(sql`
    select l.debit_note_line_id as line_id, sum((l.qty * 1000)::bigint) as milli
      from credit_note_lines l
      join credit_notes n on n.id = l.credit_note_id
     where n.debit_note_id = ${debitNoteId}
       and n.status = 'issued'
       and n.zatca_status is distinct from 'rejected'
       and n.deleted_at is null and l.deleted_at is null
       and n.id <> ${exceptNoteId ?? ''}
     group by l.debit_note_line_id
  `)) as unknown as { line_id: string; milli: string | number }[]
  return new Map(rows.map((row) => [row.line_id, Number(row.milli)]))
}

/** Prices a reversal of `requested` on top of `reversed`, by cumulative
 *  differencing against the debit note's own figures — as an invoice credit
 *  is priced (`computeCreditNoteTotals`), so several partial reversals can
 *  never add up to more than the debit note. */
function priceReversal(
  dn: DebitNoteRecord,
  lines: readonly DebitNoteLineRecord[],
  reversed: ReadonlyMap<string, number>,
  requested: ReadonlyMap<string, number>,
) {
  const header = {
    subtotalHalalas: dn.subtotalHalalas,
    discountHalalas: dn.discountHalalas,
    taxHalalas: dn.taxHalalas,
    totalHalalas: dn.totalHalalas,
  }
  const at = (extra: ReadonlyMap<string, number> | null) =>
    lines.map((line) => ({
      qty: ((reversed.get(line.id) ?? 0) + (extra?.get(line.id) ?? 0)) / QTY_SCALE,
      unitPriceHalalas: line.unitPriceHalalas,
    }))
  return computeCreditNoteTotals(header, at(null), at(requested))
}

function assertReversible(dn: DebitNoteRecord): void {
  if (dn.status !== 'issued') {
    throw ruleViolated(`Only an issued debit note can be reversed — ${dn.code} is ${dn.status}.`, 'status')
  }
  if (!zatcaShareable(dn)) {
    throw ruleViolated(`${dn.code} is not a cleared tax document yet, so it cannot be reversed.`, 'status')
  }
}

/** Σ totals of reversal notes issued but still awaiting clearance: reserved,
 *  not yet on the debit note, so the approval ceiling adds them back. */
async function pendingReversalTotal(tx: Tx, debitNoteId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.debitNoteId, debitNoteId),
        eq(creditNotes.status, 'issued'),
        eq(creditNotes.zatcaStatus, 'pending_clearance'),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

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
      once(tx, request, { principal, endpoint: 'POST /debit-notes/:id/credit-notes', status: 201, key }, async () => {
        const dn = await loadDebitNote(tx, id)
        assertReversible(dn)
        const lines = await linesOf(tx, dn.id)
        const reversed = await reversedByLine(tx, dn.id)
        const requested = requestedQuantities(dn, lines, reversed, input.lines)
        const totals = priceReversal(dn, lines, reversed, requested)
        if (totals.totalHalalas <= 0) throw ruleViolated('This reversal comes to SAR 0; there is nothing to credit.', 'lines')

        const cnId = ulid()
        const [cn] = await tx
          .insert(creditNotes)
          .values({
            id: cnId,
            orgId: dn.orgId,
            branchId: dn.branchId,
            code: await nextDocumentCode(tx, 'CN', { yearly: true }),
            debitNoteId: dn.id,
            debitNoteCode: dn.code,
            debitNoteIssuedAt: dn.issuedAt as Date,
            customerId: dn.customerId,
            customerName: dn.customerName,
            status: 'draft',
            reasonCode: input.reasonCode,
            reason: input.reason,
            subtotalHalalas: totals.subtotalHalalas,
            discountHalalas: totals.discountHalalas,
            taxHalalas: totals.taxHalalas,
            totalHalalas: totals.totalHalalas,
            buyerVatNumber: dn.buyerVatNumber,
            notes: input.notes ?? null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!cn) throw notFound('Credit note')
        const byId = new Map(lines.map((l) => [l.id, l]))
        /* F1-06: the reversal's lines carry the tax and income account of the
         * debit-note lines they reverse. */
        const reversedTaxIds = await inheritedLineTaxIds(
          tx,
          principal,
          [...requested.keys()].map((lineId) => (byId.get(lineId) as DebitNoteLineRecord).taxId),
        )
        const reversedTaxByLine = new Map([...requested.keys()].map((lineId, i) => [lineId, reversedTaxIds[i] as string]))
        const cnLines = await tx
          .insert(creditNoteLines)
          .values(
            [...requested.entries()].map(([lineId, milli], index) => {
              const line = byId.get(lineId) as DebitNoteLineRecord
              return {
                id: ulid(),
                orgId: dn.orgId,
                branchId: dn.branchId,
                creditNoteId: cnId,
                debitNoteLineId: lineId,
                description: line.description,
                descriptionAr: line.descriptionAr,
                kind: line.kind,
                qty: milli / QTY_SCALE,
                unitPriceHalalas: line.unitPriceHalalas,
                taxId: reversedTaxByLine.get(lineId) as string,
                incomeAccountId: line.incomeAccountId ?? null,
                sort: index,
                createdBy: principal.userId,
                updatedBy: principal.userId,
              }
            }),
          )
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'credit_note',
          entityId: cnId,
          after: cn,
          reason: `reversing ${dn.code}: ${input.reason}`,
          ...metaOf(request),
        })
        return presentCreditNote(principal, cn, cnLines.sort((a, b) => a.sort - b.sort), [])
      }),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/debit-notes/:id/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const dn = await loadDebitNote(tx, id)
      const notes = await tx
        .select()
        .from(creditNotes)
        .where(and(eq(creditNotes.debitNoteId, dn.id), isNull(creditNotes.deletedAt)))
        .orderBy(creditNotes.createdAt)
      const rows = []
      for (const cn of notes) {
        rows.push(presentCreditNote(principal, cn, await creditNoteLinesOf(tx, cn.id), await creditNoteRefundsOf(tx, cn.id), await moveFactOf(tx, 'credit_note', cn.id)))
      }
      return {
        debitNoteId: dn.id,
        debitNoteCode: dn.code,
        creditedHalalas: count(dn.creditedHalalas),
        creditAppliedHalalas: count(dn.creditAppliedHalalas),
        balanceHalalas: count(dn.totalHalalas) - count(dn.paidHalalas) - count(dn.creditAppliedHalalas),
        rows,
      }
    })
  })
}

function requestedQuantities(
  dn: DebitNoteRecord,
  lines: readonly DebitNoteLineRecord[],
  reversed: ReadonlyMap<string, number>,
  wanted: readonly { debitNoteLineId: string; qty: number }[] | undefined,
): Map<string, number> {
  const requested = new Map<string, number>()
  if (!wanted) {
    for (const line of lines) {
      const remaining = quantityToMilli(line.qty) - (reversed.get(line.id) ?? 0)
      if (remaining > 0) requested.set(line.id, remaining)
    }
    if (requested.size === 0) throw ruleViolated(`${dn.code} has nothing left to reverse.`, 'lines')
    return requested
  }
  const byId = new Map(lines.map((l) => [l.id, l]))
  wanted.forEach((want, index) => {
    const line = byId.get(want.debitNoteLineId)
    if (!line) throw badRequest(`That line is not on ${dn.code}.`, `lines.${index}.debitNoteLineId`)
    const failure = checkCreditQuantity({
      invoiceQty: line.qty,
      creditedQty: (reversed.get(line.id) ?? 0) / QTY_SCALE,
      requestedQty: want.qty,
      index,
      label: line.description,
    })
    if (failure) throw ruleViolated(failure.message, failure.field)
    requested.set(line.id, quantityToMilli(want.qty))
  })
  return requested
}

/** Issue and refund for a credit note that reverses a debit note, dispatched
 *  from `POST /credit-notes/:id/issue` and `/refund`. */
export function debitReversalHandlers(deps: InvoiceRouteDeps): NonNullable<InvoiceRouteDeps['debitReversal']> {
  return {
    async issue(request: FastifyRequest, principal: Principal, id: string) {
      const issued = await withTenant(deps.db, principal, async (tx) => {
        const head = await loadCreditNote(tx, id)
        /* Lock order: the debit note, then the credit note (as the queue
         * takes them when it applies a cleared reversal). */
        const dn = await loadDebitNote(tx, head.debitNoteId as string, { forUpdate: true })
        const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
        if (cn.status === 'issued') throw conflict('This credit note has already been issued.')
        assertTransition('creditNote', cn.status, 'issued', { allowSame: false })
        assertReversible(dn)

        const lines = await linesOf(tx, dn.id)
        const cnLines = await creditNoteLinesOf(tx, cn.id)
        const reversed = await reversedByLine(tx, dn.id, cn.id)
        const requested = requestedQuantities(
          dn,
          lines,
          reversed,
          cnLines.map((l) => ({ debitNoteLineId: l.debitNoteLineId as string, qty: l.qty })),
        )
        const totals = priceReversal(dn, lines, reversed, requested)
        if (totals.totalHalalas <= 0) throw ruleViolated('This reversal comes to SAR 0; there is nothing to credit.', 'lines')
        requireApproval(principal, dn.creditedHalalas + (await pendingReversalTotal(tx, dn.id)) + totals.totalHalalas)

        const invoice = await loadInvoice(tx, dn.invoiceId)
        const unit = deps.zatca ? await deps.zatca.unitForSigning(tx, dn.orgId) : null
        const profile =
          (dn.zatcaProfile as 'standard' | 'simplified' | null) ??
          (invoice.zatcaProfile as 'standard' | 'simplified' | null) ??
          profileFor(invoice.buyerVatNumber)
        if (unit && profile === 'standard' && !invoice.buyerAddress) {
          throw ruleViolated(`A standard (B2B) credit note needs the buyer’s national address, and ${invoice.code} has none on record.`, 'buyerAddress')
        }
        const [orgRow] = await tx
          .select({ vatNumber: organizations.vatNumber })
          .from(organizations)
          .where(eq(organizations.id, dn.orgId))
          .limit(1)
        if (!unit && !orgRow?.vatNumber) {
          throw ruleViolated('This organization has no VAT registration number on file. Set it in organization settings before issuing credit notes.')
        }
        /* A standard reversal is not a tax document until ZATCA clears it;
         * its effects wait, as a standard invoice credit's do. */
        const deferred = unit !== null && profile === 'standard'

        const issuedAt = new Date()
        let zatcaSet: Partial<typeof creditNotes.$inferInsert> = {}
        if (unit && deps.zatca) {
          const { previousHash, icv } = await lockChain(tx, dn.orgId)
          const position = ZatcaService.position({ icv, pih: pihOf(previousHash), issuedAt })
          let signed
          try {
            signed = deps.zatca.sign(
              creditNoteDocument({ ...cn, ...totals }, cnLines, { ...invoice, zatcaProfile: profile }, unit, position),
              unit,
            )
          } catch (err) {
            if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
            if (err instanceof QrValueTooLong) throw ruleViolated(err.message, 'sellerName')
            throw err
          }
          await advanceInvoiceChain(tx, dn.orgId, signed.invoiceHash)
          zatcaSet = {
            hashPrev: previousHash,
            hashSelf: signed.invoiceHash,
            hashScheme: 'zatca',
            icv,
            signedXml: signed.xml,
            qrCode: signed.qr,
            zatcaUuid: position.uuid,
            zatcaProfile: profile,
            zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
            zatcaMessages: { warnings: signed.warnings },
          }
        }

        const [after] = await tx
          .update(creditNotes)
          .set({
            status: 'issued',
            issuedAt,
            issuedBy: principal.userId,
            subtotalHalalas: totals.subtotalHalalas,
            discountHalalas: totals.discountHalalas,
            taxHalalas: totals.taxHalalas,
            totalHalalas: totals.totalHalalas,
            appliedToReceivableHalalas: 0,
            refundableHalalas: 0,
            sellerVatNumber: unit ? unit.vatNumber : (orgRow?.vatNumber as string),
            ...zatcaSet,
            updatedBy: principal.userId,
          })
          .where(and(eq(creditNotes.id, cn.id), eq(creditNotes.version, cn.version)))
          .returning()
        if (!after) throw conflict('This credit note changed since you loaded it.')

        const effects = deferred
          ? null
          : await applyDebitReversalEffects(tx, { ...principal, branchId: dn.branchId }, { debitNote: dn, note: after, meta: metaOf(request) })
        const noteNow = effects?.note ?? after

        const submissionId =
          unit && deps.zatca
            ? await deps.zatca.enqueue(tx, {
                orgId: dn.orgId,
                documentType: 'credit_note',
                documentId: after.id,
                egsUnitId: unit.id,
                profile,
                issuedAt,
              })
            : null
        await writeAudit(tx, {
          actor: principal,
          action: 'issue',
          entity: 'credit_note',
          entityId: after.id,
          before: cn,
          after: { ...noteNow, signedXml: noteNow.signedXml ? '[stored on the credit note]' : null },
          reason: `reversing ${dn.code}${deferred ? '; its effects apply when ZATCA clears it' : ''}`,
          ...metaOf(request),
        })
        return { noteNow, cnLines, submissionId, profile }
      })

      if (issued.submissionId && deps.zatca) {
        if (issued.profile === 'standard') {
          await submitAfterCommit(deps.zatca, request, issued.noteNow.orgId, issued.submissionId)
          return withTenant(deps.db, principal, async (tx) => {
            const cn = await loadCreditNote(tx, issued.noteNow.id)
            return presentCreditNote(principal, cn, issued.cnLines, [], await moveFactOf(tx, 'credit_note', cn.id))
          })
        }
        deps.zatca.schedule(issued.noteNow.orgId, 0)
      }
      return withTenant(deps.db, principal, async (tx) =>
        presentCreditNote(principal, issued.noteNow, issued.cnLines, [], await moveFactOf(tx, 'credit_note', issued.noteNow.id)),
      )
    },

    async refund(request: FastifyRequest, reply: FastifyReply, principal: Principal) {
      const input = parse(creditNoteRefundCreate, request.body, 'refund')
      const key = idempotencyKeyOf(request, 'Recording a refund')
      const { id } = request.params as { id: string }
      const result = await withTenant(deps.db, principal, async (tx) =>
        once(tx, request, { principal, endpoint: 'POST /credit-notes/:id/refund', status: 201, key }, async () => {
          const head = await loadCreditNote(tx, id)
          const dn = await loadDebitNote(tx, head.debitNoteId as string, { forUpdate: true })
          const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
          if (cn.status !== 'issued') {
            throw ruleViolated(`Only an issued credit note can be refunded — ${cn.code} is ${cn.status}.`, 'status')
          }
          const remaining = cn.refundableHalalas - cn.refundedHalalas
          if (remaining <= 0) throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
          const amount = input.amountHalalas ?? remaining
          if (amount > remaining) {
            throw ruleViolated(`${cn.code} has ${sarString(remaining)} left to refund; ${sarString(amount)} was requested.`, 'amountHalalas')
          }
          /* Money collected on THIS debit note, less what has been paid back
           * against any of its reversals — never the invoice's money. */
          const [refundedRow] = await tx
            .select({ total: sql<string | null>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)` })
            .from(creditNoteRefunds)
            .where(and(eq(creditNoteRefunds.debitNoteId, dn.id), isNull(creditNoteRefunds.deletedAt)))
          const refundedOnDebit = Number(refundedRow?.total ?? 0)
          const failure = checkRefund({ refundHalalas: amount, collectedHalalas: dn.paidHalalas - refundedOnDebit })
          if (failure) throw ruleViolated(failure.message, 'amountHalalas')
          requireApproval(principal, refundedOnDebit + amount)

          const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
          const [refund] = await tx
            .insert(creditNoteRefunds)
            .values({
              id: ulid(),
              orgId: dn.orgId,
              branchId: cn.branchId,
              creditNoteId: cn.id,
              debitNoteId: dn.id,
              paidOn,
              method: input.method,
              reference: input.reference ?? null,
              amountHalalas: amount,
              note: input.note ?? null,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          if (!refund) throw notFound('Refund')
          const [after] = await tx
            .update(creditNotes)
            .set({ refundedHalalas: cn.refundedHalalas + amount, updatedBy: principal.userId })
            .where(and(eq(creditNotes.id, cn.id), eq(creditNotes.version, cn.version)))
            .returning()
          if (!after) throw conflict('This credit note changed since you loaded it.')
          /* F1-07: an outbound `account_payments` row through the tender's
           * payment method line; its Customer Refunds Payable line is matched
           * against the note's refundable line. */
          const refundPartner = await partnerFor(tx, { orgId: cn.orgId, customerId: cn.customerId })
          const refundPrincipal = { ...principal, branchId: cn.branchId }
          const refundPayment = await recordAccountPayment(tx, refundPrincipal, {
            paymentType: 'outbound',
            partnerType: 'customer',
            partnerRowId: refundPartner?.id ?? null,
            linePartnerId: refundPartner?.id ?? cn.customerId,
            method: input.method,
            amountHalalas: amount,
            paymentDate: paidOn,
            memo: input.note ?? null,
            reference: input.reference ?? null,
            counterpart: { role: 'customerRefunds' },
            posting: {
              source: 'credit_note_refund',
              sourceId: refund.id,
              ref: cn.code,
              narration: `Refund against credit note ${cn.code} (${dn.code})`,
              name: `Refund ${cn.code}`,
            },
            source: 'credit_note_refund',
            sourceId: refund.id,
          })
          const noteEntryId = await postedEntryIdOf(tx, 'credit_note', cn.id)
          if (noteEntryId) await matchLineAgainstEntries(tx, refundPrincipal, refundPayment.counterpartLineId, [noteEntryId])
          await syncPaymentState(tx, 'credit_note', cn.id, {
            totalHalalas: after.totalHalalas,
            paidHalalas: after.refundedHalalas,
            creditAppliedHalalas: after.appliedToReceivableHalalas,
          })
          await writeAudit(tx, {
            actor: principal,
            action: 'pay',
            entity: 'credit_note',
            entityId: cn.id,
            before: { refundedHalalas: cn.refundedHalalas },
            after: { refundId: refund.id, refundedHalalas: after.refundedHalalas },
            reason: input.note ?? 'refund',
            ...metaOf(request),
          })
          return {
            refund: presentRefund(refund),
            creditNote: presentCreditNote(principal, after, await creditNoteLinesOf(tx, cn.id), await creditNoteRefundsOf(tx, cn.id), await moveFactOf(tx, 'credit_note', cn.id)),
          }
        }),
      )
      reply.code(result.status)
      return result.body
    },
  }
}
