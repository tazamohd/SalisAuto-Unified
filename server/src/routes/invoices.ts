/** Invoices, their lines, and the money that moves against them.
 *
 *  Everything financial is decided here. The client sends line descriptions,
 *  quantities and net unit prices; the subtotal, the VAT and the total are
 *  computed server-side from those, and an issued invoice becomes immutable.
 *  Creation accepts an `Idempotency-Key`; recording a payment, raising a
 *  receipt and paying a credit-note refund *require* one (400 without it),
 *  because those move money and a retried request must return the first
 *  result instead of collecting — or paying out — twice.
 *
 *  Credit notes (S3-T4) live here too, beside the invoice they reduce: an
 *  issued invoice is never edited, it is credited, and the credit's VAT and
 *  ledger reversal are derived from the invoice's own figures.
 */
import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  IDEMPOTENCY_HEADER,
  buyerAddress as buyerAddressSchema,
  QTY_SCALE,
  ZATCA_CREDIT_NOTE_TYPE_CODE,
  creditNoteCreate,
  creditNoteRefundCreate,
  idempotencyKey as idempotencyKeySchema,
  invoiceCreate,
  invoiceUpdate,
  paymentCreate,
  paymentMethod,
  type CreditNoteRefundCreate,
} from '@salis/contract'
import {
  applyCreditToInvoice,
  checkCreditQuantity,
  checkInvoiceable,
  checkPayment,
  checkRefund,
  computeCreditNoteTotals,
  computeInvoiceTotals,
  lineAmountHalalas,
  quantityToMilli,
} from '@salis/contract/rules'
import { z } from 'zod'
import { alreadyPosted, postJournalEntry, postedEntryIdOf } from '../accounting/posting'
import { recordAccountPayment } from '../accounting/account-payments'
import { matchLineAgainstEntries } from '../accounting/reconcile'
import {
  NO_MOVE,
  documentIncomeLines,
  invoiceLinesForPosting,
  moveFactOf,
  moveFactsOf,
  syncPaymentState,
  type MoveFacts,
} from '../accounting/document-postings'
import { inheritedLineTaxIds, prepareDocumentLines, resolveLineTaxIds } from '../accounting/taxes'
import {
  customerDocumentPosting,
  documentReceivable,
  partnerFor,
} from '../accounting/accounts'
import { applyCreditNoteEffects } from '../accounting/credit-effects'
import { writeAudit } from '../audit/audit'
import {
  creditNoteLines,
  creditNoteRefunds,
  creditNotes,
  discountCodeRedemptions,
  estimateLines,
  estimateVersions,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  organizations,
  paymentAllocations,
  payments,
  receipts,
} from '../db/schema'
import { advanceInvoiceChain, lockChain, nextDocumentCode } from '../db/document-sequences'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { ApiError, badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from './stage-gates'
import { registerBillingRoutes, type BillingIssuers } from './billing'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { redact, requireApproval, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { count, meta, sarString } from '../present'
import { assertTransition } from '../writers'
import { resolvePayerForBilling } from '../vehicle-parties'
import { assertFleetContractUsable } from '../fleet-contract'
import { presentRow, type RouteDeps } from './collections'
import { events } from '../notify/events'
import { pihOf, v1Hash } from '../zatca/chain'
import { ZatcaService, creditNoteDocument, invoiceDocument, profileFor } from '../zatca/service'
import { ZatcaTotalsError } from '../zatca/ubl'
import { QrValueTooLong } from '../zatca/xades'
import { zatcaShareable } from '../zatca/share'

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
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { INVOICE_CREDITABLE_STATUSES, creditNoteStatus, type InvoiceKind } from '@salis/contract'
import { creditFromGross, defaultKind, profileOfKind } from '@salis/contract/rules'
import { canApprove, ceilingHalalas, granted } from '../security/permissions'
/* ── end pack S ── */

import { accrueForInvoice } from '../commissions'

const INVOICES = () => must('invoices')

/** An invoice as the collection serves it, with its move's facts (`moveId`, `paymentState`, `residualHalalas`). */
async function presentInvoice(tx: Tx, principal: Principal, row: Record<string, unknown>) {
  const def = INVOICES()
  /* The collection's own augment (F1-07: matched payments, on account). */
  const [augmented] = def.augment ? await def.augment(tx, [row]) : [{ ...row, move: await moveFactOf(tx, 'invoice', String(row.id)) }]
  return presentRow(def, principal, augmented as Record<string, unknown>)
}
const LINES = () => must('invoiceLines')
const PAYMENTS = () => must('invoicePayments')
const RECEIPTS = () => must('receipts')

/** What raising an invoice from an estimate still needs from the caller. Every
 *  figure comes from the estimate; these are the facts the estimate does not
 *  carry. `dueDate` is required rather than defaulted — payment terms are a
 *  commercial decision this codebase does not model. */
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

function must(key: string) {
  const def = collectionByKey(key)
  if (!def) throw new Error(`collection "${key}" is not registered`)
  return def
}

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
  /* --------------------------------------------------------------- create */
  app.post('/invoices', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const parsed = invoiceCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid invoice.', issue?.path.join('.'))
    }
    const input = parsed.data
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices', status: 201, key }, async () => {
        /* DF-002: `checkInvoiceable` existed, was unit-tested, and was called
         * by nothing — so an invoice could be raised against a job card at any
         * stage, including one still on the ramp. It runs here, where the link
         * is made.
         *
         * It can only run when a job card is named. `jobCardId` is optional in
         * the contract and nullable in the schema, and an invoice with no job
         * card behind it — a parts-only sale, a fee — is a real case, so
         * requiring one would be a different and larger change than this
         * finding asks for. That remaining gap is recorded rather than closed
         * quietly: see DF-002 in project-control/DOCUMENTATION_FINDINGS.json. */
        if (input.jobCardId) await assertJobInvoiceable(tx, input.jobCardId)

        /* Who pays (V5-05): an invoice for a known vehicle raised without a
         * customer named is billed to the responsible payer recorded on that
         * vehicle — the `responsible_payer` party, or the `legal_owner` when
         * none is set, or the vehicle's owner of record when it has neither
         * role. Only fills the gap: a caller that names a customer keeps it,
         * and a vehicle that names nobody leaves the caller's `customerName`
         * as sent. */
        let billingCustomerId: string | null = input.customerId ?? null
        let billingCustomerName: string = input.customerName
        if (input.vehicleId && !input.customerId) {
          const payer = await resolvePayerForBilling(tx, input.vehicleId)
          if (payer?.customerId) {
            billingCustomerId = payer.customerId
            billingCustomerName = payer.customerName
          }
        }
        /* SALIS §12 rule 2: a fleet customer's service contract must be usable
         * at the moment this invoice is raised. A no-op for a walk-in or an
         * individual customer; refuses an expired or suspended fleet before any
         * INV number is consumed. Checked on the customer actually billed,
         * so a fleet found through the vehicle is held to its contract too. */
        await assertFleetContractUsable(tx, billingCustomerId ?? undefined)

        const totals = computeInvoiceTotals(
          input.lines.map((line: (typeof input.lines)[number]) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
          input.discountHalalas,
        )

        const id = ulid()
        const [invoice] = await tx
          .insert(invoices)
          .values({
            id,
            orgId: principal.orgId,
            branchId: principal.branchId,
            code: await nextCode(tx, 'INV'),
            customerId: billingCustomerId,
            customerName: billingCustomerName,
            jobCardId: input.jobCardId ?? null,
            vehicleId: input.vehicleId ?? null,
            dueDate: input.dueDate,
            status: 'draft',
            subtotalHalalas: totals.subtotalHalalas,
            taxHalalas: totals.taxHalalas,
            discountHalalas: totals.discountHalalas,
            totalHalalas: totals.totalHalalas,
            buyerVatNumber: input.buyerVatNumber ?? null,
            buyerAddress: input.buyerAddress ?? null,
            notes: input.notes ?? null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!invoice) throw notFound('Invoice')

        const lineTaxIds = await prepareDocumentLines(tx, principal, input.lines)
        await tx.insert(invoiceLines).values(
          input.lines.map((line: (typeof input.lines)[number], index: number) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            invoiceId: id,
            description: line.description,
            descriptionAr: line.descriptionAr ?? null,
            kind: line.kind,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
            partSku: line.partSku ?? null,
            cannedJobId: line.cannedJobId ?? null,
            taxId: lineTaxIds[index] as string,
            incomeAccountId: line.incomeAccountId ?? null,
            sort: index,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )

        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'invoice',
          entityId: id,
          after: invoice,
          ...metaOf(request),
        })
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
    const parsed = invoiceUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid invoice.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadInvoice(tx, id)
      /* A status move by edit is checked against the lifecycle first. The only
       * edit moves are draft to cancelled (and the no-op of repeating the
       * current status); a cancelled invoice used to come back to draft here,
       * because only `issuedAt` was checked. An edit that moves no status on
       * an issued invoice is still the 409 below. */
      if (parsed.data.status && parsed.data.status !== before.status) {
        assertTransition('invoice', before.status, parsed.data.status, { via: 'edit' })
      }
      if (before.issuedAt) {
        throw conflict('An issued invoice is immutable. Raise a credit note instead.')
      }

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.customerName) patch.customerName = parsed.data.customerName
      if (parsed.data.dueDate) patch.dueDate = parsed.data.dueDate
      if (parsed.data.notes !== undefined) patch.notes = parsed.data.notes
      if (parsed.data.status) patch.status = parsed.data.status
      /* The buyer's registration and address decide the ZATCA profile
       * (standard or simplified) at issue, so a draft may still correct them. */
      if (parsed.data.buyerVatNumber !== undefined) patch.buyerVatNumber = parsed.data.buyerVatNumber
      if (parsed.data.buyerAddress !== undefined) patch.buyerAddress = parsed.data.buyerAddress

      if (parsed.data.lines) {
        const totals = computeInvoiceTotals(
          parsed.data.lines.map((l: (typeof parsed.data.lines)[number]) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
          parsed.data.discountHalalas ?? before.discountHalalas,
        )
        Object.assign(patch, totals)
        const patchTaxIds = await prepareDocumentLines(tx, principal, parsed.data.lines)
        await tx.delete(invoiceLines).where(eq(invoiceLines.invoiceId, before.id))
        await tx.insert(invoiceLines).values(
          parsed.data.lines.map((line: (typeof parsed.data.lines)[number], index: number) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            invoiceId: before.id,
            description: line.description,
            descriptionAr: line.descriptionAr ?? null,
            kind: line.kind,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
            partSku: line.partSku ?? null,
            cannedJobId: line.cannedJobId ?? null,
            taxId: patchTaxIds[index] as string,
            incomeAccountId: line.incomeAccountId ?? null,
            sort: index,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )
      }

      const [after] = await tx
        .update(invoices)
        .set(patch)
        .where(and(eq(invoices.id, before.id), eq(invoices.version, before.version)))
        .returning()
      if (!after) throw conflict('This invoice changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'invoice',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentInvoice(tx, principal, after as Record<string, unknown>)
    })
  })

  /* ------------------------------------------ raise one from an estimate */

  /** `POST /estimates/:id/invoice` — the first of the three joins DF-007 names.
   *
   *  Before this, turning an approved estimate into an invoice meant reading
   *  the estimate on one screen and typing its lines into another. That is
   *  where a transcription error enters a financial document chain, and it is
   *  invisible afterwards because nothing records that the two were meant to
   *  be the same figures.
   *
   *  What makes this a join rather than a shortcut:
   *
   *  - **Only an approved estimate.** A draft or a `sent` one has not been
   *    authorised, and a rejected or expired one never will be. The ceiling and
   *    segregation-of-duties checks live on `POST /estimates/:id/approve`; this
   *    route requires that they have already run, and never re-decides them.
   *  - **The lines are copied from the database, not from the request.** The
   *    caller cannot substitute a figure between approval and billing.
   *  - **The totals are recomputed** by the same `computeInvoiceTotals` the
   *    estimate used, and then checked against the total that was approved. A
   *    mismatch is a 409, not a silent re-bill: it means the estimate's lines
   *    changed after approval, and a human should look.
   *  - **Once.** `invoices.estimate_id` carries a partial unique index, so a
   *    second attempt is refused by the database even if two requests race the
   *    route's own check.
   *
   *  `dueDate` is required in the body. Payment terms are a commercial decision
   *  this codebase does not model, and defaulting to "thirty days" would be
   *  inventing one.
   */
  app.post('/estimates/:id/invoice', async (request, reply) => {
    const principal = principalOf(request)
    /* Creating an invoice, from a document the caller must also be able to
     * read. Both, because this route does both. */
    requirePermission(principal, 'invoices', 'c')
    requirePermission(principal, 'estimates', 'v')
    const parsed = estimateInvoiceBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /estimates/:id/invoice', status: 201, key }, async () => {
        const [estimate] = await tx
          .select()
          .from(estimates)
          .where(
            and(
              isNull(estimates.deletedAt),
              sql`(${estimates.id} = ${id} or ${estimates.code} = ${id})`,
            ),
          )
          .limit(1)
          .for('update')
        if (!estimate) throw notFound('Estimate')

        if (estimate.status !== 'approved') {
          throw ruleViolated(
            `Only an approved estimate can be invoiced — ${estimate.code} is ${estimate.status}.`,
            'status',
          )
        }

        /* DEF-007 closes the bypass of DF-002. This route copies the
         * estimate's `jobCardId` onto the invoice, so it is the same link
         * `POST /invoices` makes — and it never ran `checkInvoiceable`, so an
         * approved estimate turned into an invoice against a job still on the
         * ramp. The same guard runs here now, through the one helper both
         * routes share, before any insert: a refusal writes nothing and
         * consumes no INV number. An estimate with no job card (a parts-only
         * quote) is unaffected, exactly as on invoice create. */
        if (estimate.jobCardId) await assertJobInvoiceable(tx, estimate.jobCardId)

        /* SALIS §12 rule 2: the invoice carries the estimate's customer, so the
         * fleet-contract gate applies here too — an approved estimate for a
         * fleet whose contract has since lapsed is not invoiced around the
         * rule. */
        await assertFleetContractUsable(tx, estimate.customerId)

        /* The route's own check, so the caller gets the existing invoice's code
         * rather than a bare unique-violation. The index behind it is what
         * actually guarantees the "once". */
        const [existing] = await tx
          .select({ code: invoices.code })
          .from(invoices)
          .where(and(eq(invoices.estimateId, estimate.id), isNull(invoices.deletedAt)))
          .limit(1)
        if (existing) {
          throw conflict(`${estimate.code} has already been invoiced as ${existing.code}.`)
        }

        /* Job core (0171): only billable lines reach the invoice. A legacy
         * line (no version) is billed as it stands; a version line is billed
         * once its payer approved it — at the approved amount when adjusted —
         * and never when it is rework, pending, rejected or superseded. */
        const lines = (
          await tx
            .select({ line: estimateLines, versionStatus: estimateVersions.status })
            .from(estimateLines)
            .leftJoin(estimateVersions, eq(estimateVersions.id, estimateLines.versionId))
            .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.deletedAt)))
            .orderBy(estimateLines.sort)
        ).flatMap(({ line, versionStatus }) => {
          if (line.versionId === null) return [line]
          if (line.isRework || versionStatus === 'superseded') return []
          if (line.payerDecision === 'approved') return [line]
          if (line.payerDecision === 'adjusted' && line.approvedHalalas !== null) {
            return [{ ...line, qty: 1, unitPriceHalalas: line.approvedHalalas }]
          }
          return []
        })
        if (lines.length === 0) {
          throw ruleViolated('That estimate has no lines to invoice.', 'lines')
        }

        /* Recomputed from the stored lines by the same function the estimate
         * used — the client supplies no figure here at all. */
        const totals = computeInvoiceTotals(
          lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
          estimate.discountHalalas,
        )
        /* And it must still come to what was approved. If the lines moved after
         * the approval, the authorised amount and the billed amount are not the
         * same number, and that is a refusal rather than a rounding note. */
        if (totals.totalHalalas !== estimate.totalHalalas) {
          throw conflict(
            `${estimate.code} was approved at ${estimate.totalHalalas} halalas but its lines now come to ${totals.totalHalalas}. Re-approve it before invoicing.`,
          )
        }

        const invoiceId = ulid()
        const [invoice] = await tx
          .insert(invoices)
          .values({
            id: invoiceId,
            orgId: principal.orgId,
            branchId: principal.branchId,
            code: await nextCode(tx, 'INV'),
            customerId: estimate.customerId,
            customerName: estimate.customerName,
            /* Both links travel with it: the estimate it came from, and the job
             * card the estimate was against. */
            estimateId: estimate.id,
            jobCardId: estimate.jobCardId,
            vehicleId: estimate.vehicleId,
            dueDate: parsed.data.dueDate,
            status: 'draft',
            subtotalHalalas: totals.subtotalHalalas,
            taxHalalas: totals.taxHalalas,
            discountHalalas: totals.discountHalalas,
            totalHalalas: totals.totalHalalas,
            buyerVatNumber: parsed.data.buyerVatNumber ?? null,
            buyerAddress: parsed.data.buyerAddress ?? null,
            notes: parsed.data.notes ?? estimate.notes,
            createdBy: principal.userId,
            updatedBy: principal.userId,
            /* The promotion travels with the money it produced (MM-11): the
             * customer used the code once, on the estimate, so the invoice
             * inherits `discount_code_id` for provenance and consumes no second
             * redemption. It is not part of the ZATCA document — `ubl.ts` renders
             * `discount_halalas` as the document allowance either way, and the
             * hash and QR are taken over whatever document is issued. */
            discountCodeId: estimate.discountCodeId,
          })
          .returning()
        if (!invoice) throw notFound('Invoice')

        const estimateTaxIds = await resolveLineTaxIds(tx, principal, lines.map(() => ({ taxId: null })))
        await tx.insert(invoiceLines).values(
          lines.map((line, index) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            invoiceId,
            description: line.description,
            descriptionAr: line.descriptionAr,
            kind: line.kind,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
            partSku: line.partSku,
            taxId: estimateTaxIds[index] as string,
            sort: index,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )

        /* The redemption moves with the discount. A redemption belongs to the
         * document that carries the money off, and after this the invoice does;
         * leaving it on an approved estimate would strand it — the estimate can
         * no longer be edited, so the code could never be released and its slot
         * in the cap would be spent on an invoice nobody could correct.
         *
         * The counter does not move: the customer used the code once, so the
         * total stays spent once. Only which document holds it changes. */
        if (estimate.discountCodeId) {
          await tx
            .update(discountCodeRedemptions)
            .set({ estimateId: null, invoiceId, updatedBy: principal.userId })
            .where(
              and(
                eq(discountCodeRedemptions.orgId, principal.orgId),
                eq(discountCodeRedemptions.discountCodeId, estimate.discountCodeId),
                eq(discountCodeRedemptions.estimateId, estimate.id),
                isNull(discountCodeRedemptions.releasedAt),
              ),
            )
        }

        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'invoice',
          entityId: invoiceId,
          after: invoice,
          reason: `raised from estimate ${estimate.code}`,
          ...metaOf(request),
        })
        /* And on the estimate's own trail, so the chain reads forwards from
         * either end. */
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'estimate',
          entityId: estimate.id,
          before: { invoiceId: null },
          after: { invoiceId, invoiceCode: invoice.code },
          reason: 'invoiced',
          ...metaOf(request),
        })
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

  /** Issue, shared by `POST /invoices/:id/issue` and billing's submit
   *  (`routes/billing.ts`), which checks the permission and the ZATCA
   *  configuration before calling it. `kind`, when given, is the invoice kind
   *  billing decided; otherwise the draft's own, else what its buyer VAT
   *  number says. The kind is written onto the row as it is issued and the
   *  ZATCA profile follows it. */
  async function issueInvoice(request: FastifyRequest, principal: Principal, id: string, opts: { kind?: InvoiceKind } = {}) {
    const issued = await withTenant(deps.db, principal, async (tx) => {
      const before = await loadInvoice(tx, id)
      /* Issuing twice is a 409 (it already happened; reload). Any other state
       * that cannot reach `unpaid` — cancelled, or a row with no issuedAt that
       * is somehow past draft — is a 422 from the lifecycle table. Both stay
       * ahead of the ceiling and the chain lock, so a refused issue never
       * queues on the org's chain. */
      if (before.issuedAt) throw conflict('This invoice has already been issued.')
      assertTransition('invoice', before.status, 'unpaid', { allowSame: false })

      /* Issuing commits the amount, so the amount must be within the issuer's
       * ceiling — the same rule the approval inbox applies, applied here so
       * bypassing the inbox does not bypass the ceiling. */
      requireApproval(principal, before.totalHalalas)

      /* ZATCA Phase 2: with an active EGS unit (the org is onboarded and this
       * deployment can sign), the invoice is signed, chained and queued for
       * the authority. Without one it issues exactly as before — Phase-1 QR,
       * v1 hash. Decided before the chain lock, and the profile's own
       * refusals (a B2B invoice with no buyer address) with it. */
      const unit = deps.zatca ? await deps.zatca.unitForSigning(tx, before.orgId) : null
      const kind: InvoiceKind = opts.kind ?? (before.invoiceKind as InvoiceKind | null) ?? defaultKind(before.buyerVatNumber)
      if (kind === 'b2b' && !before.buyerVatNumber) {
        throw ruleViolated('A B2B (standard) tax invoice needs the buyer’s VAT number. Add it to the draft before issuing.', 'buyerVatNumber')
      }
      const profile = profileOfKind(kind)
      if (unit && profile === 'standard' && !before.buyerAddress) {
        throw ruleViolated(
          'A standard (B2B) tax invoice needs the buyer’s national address. Add it to the draft before issuing.',
          'buyerAddress',
        )
      }
      const lines = unit ? await invoiceLinesOf(tx, before.id) : []

      /* The ZATCA hash chain is the organization's, not the branch's, and it
       * is linear: each document's hash_prev is the hash_self of the org's
       * previous chained document. The head is read from the org-wide
       * `document_sequences` INV-CHAIN row and that row stays locked until
       * commit, so concurrent issuers queue here and each extends the one
       * before it; the head's count is this document's ICV. It used to be
       * read from `invoices order by issued_at desc` — unlocked (two
       * concurrent issues took the same parent) and under RLS, which narrows
       * a branch-scoped issuer to its own branch, so the chain forked per
       * branch. Taken after the cheap refusals above, so a refused request
       * never queues on the org's chain. */
      const { previousHash: previous, icv } = await lockChain(tx, before.orgId)

      /* The seller identity the QR and the printed document carry from here
       * on — read from the organization, never a literal in a screen. Issuing
       * is the moment this invoice becomes a tax document, so it is the
       * moment the seller's registered VAT number is captured onto the row:
       * an issued invoice is immutable, and the org's own VAT number is not,
       * so freezing it here is what makes a later org-settings change not
       * silently reach back into an invoice already issued. Under Phase 2 the
       * seller is the onboarded EGS unit's registration, which is what the
       * CSID certifies. */
      const [orgRow] = await tx
        .select({ name: organizations.name, vatNumber: organizations.vatNumber })
        .from(organizations)
        .where(eq(organizations.id, before.orgId))
        .limit(1)
      if (!unit && !orgRow?.vatNumber) {
        throw ruleViolated(
          'This organization has no VAT registration number on file. Set it in organization settings before issuing invoices.',
        )
      }
      const seller = unit
        ? { name: unit.sellerName, vatNumber: unit.vatNumber }
        : { name: (orgRow as { name: string }).name, vatNumber: orgRow?.vatNumber as string }

      /* The tax point, read once. The row's issued_at and the QR's tag 3 are
       * the same instant because they are this one value: they used to be two
       * clock reads (SQL now() at transaction start, and a JS new Date()
       * inside the encoder), so the timestamp a verification app decoded was
       * not the invoice's issue time. Taken after the chain lock, so under
       * concurrency issued_at order follows chain order. A JS Date carries
       * millisecond precision, which timestamptz stores exactly, so the value
       * read back and presented (`toISOString()` in registry.ts) is
       * byte-for-byte the string in the QR. */
      const issuedAt = new Date()

      let set: Partial<typeof invoices.$inferInsert>
      if (unit && deps.zatca) {
        const position = ZatcaService.position({ icv, pih: pihOf(previous), issuedAt })
        let signed
        try {
          signed = deps.zatca.sign(invoiceDocument({ ...before, invoiceKind: kind }, lines, unit, position), unit)
        } catch (err) {
          /* The document cannot be formed: its figures do not reconcile, or a
           * QR value is too long. The transaction rolls back — still a draft,
           * the chain head unmoved. */
          if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
          if (err instanceof QrValueTooLong) {
            throw ruleViolated(
              `A ZATCA QR value (tag ${err.tag}) is ${err.length} bytes in UTF-8; the QR carries at most 255. Shorten the seller name.`,
              'sellerName',
            )
          }
          throw err
        }
        set = {
          status: profile === 'standard' ? 'pending_clearance' : 'unpaid',
          issuedAt,
          hashPrev: previous,
          hashSelf: signed.invoiceHash,
          hashScheme: 'zatca',
          icv,
          sellerVatNumber: seller.vatNumber,
          qrCode: signed.qr,
          signedXml: signed.xml,
          zatcaUuid: position.uuid,
          zatcaProfile: profile,
          zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
          zatcaMessages: { warnings: signed.warnings },
        }
      } else {
        /* `zatcaQr` refuses a seller name over 255 UTF-8 bytes with a 422. It
         * throws while this object is built — before the UPDATE runs — and
         * withTenant rolls the transaction back: the invoice stays a draft,
         * the chain head does not move and nothing is posted. */
        set = {
          status: 'unpaid',
          issuedAt,
          hashPrev: previous,
          hashSelf: v1Hash(before, previous),
          hashScheme: 'v1',
          icv,
          sellerVatNumber: seller.vatNumber,
          qrCode: zatcaQr(before, seller, issuedAt),
        }
      }

      const [after] = await tx
        .update(invoices)
        .set({ ...set, invoiceKind: kind, updatedBy: principal.userId })
        .where(and(eq(invoices.id, before.id), eq(invoices.version, before.version)))
        .returning()
      if (!after) throw conflict('This invoice changed since you loaded it.')
      /* Same transaction: the head moves if and only if this invoice was
       * issued. A version conflict above, or a failed posting below, rolls the
       * chain back with it. */
      await advanceInvoiceChain(tx, before.orgId, after.hashSelf as string)
      /* Workshop flow: issuing the card's invoice moves it on from delivery. */
      await autoAdvanceJob(tx, principal, after.jobCardId, 'delivery', 'invoiced', 'invoice issued', metaOf(request))

      const submissionId =
        unit && deps.zatca
          ? await deps.zatca.enqueue(tx, {
              orgId: before.orgId,
              documentType: 'invoice',
              documentId: after.id,
              egsUnitId: (unit as { id: string }).id,
              profile,
              issuedAt,
            })
          : null

      /* DF-001: issuing is the moment the sale becomes a receivable, so it is
       * the moment the ledger has to hear about it. Dr receivables for what the
       * customer owes; Cr revenue for the net and Cr VAT payable for the tax,
       * because the tax was never the workshop's to earn — it is collected on
       * the authority's behalf and owed onward.
       *
       * Posted inside the same transaction as the status change. If the posting
       * fails the invoice does not become issued, which is the only ordering
       * that cannot leave the two disagreeing. A standard invoice awaiting
       * clearance is not yet a tax invoice: the queue posts it when ZATCA
       * clears it (`zatca/service.ts`). */
      if (after.status === 'unpaid' && !(await alreadyPosted(tx, 'invoice', after.id))) {
        const invoiceDate = new Date().toISOString().slice(0, 10)
        /* F1-05: the customer's partner. Its payment term sets the due date
         * (else the invoice's own, else today), and its kind or its own
         * receivable account decides which receivable is debited. */
        const counterparty = await customerDocumentPosting(
          tx,
          before.orgId,
          before.customerId,
          invoiceDate,
          before.dueDate,
        )
        await postJournalEntry(tx, principal, {
          journal: 'INV',
          entryDate: invoiceDate,
          ref: before.code,
          narration: `Invoice ${before.code} issued to ${before.customerName}`,
          source: 'invoice',
          sourceId: after.id,
          moveType: 'out_invoice',
          partnerId: counterparty.partnerId,
          invoiceDate,
          invoiceDateDue: counterparty.dueDate,
          lines: [
            {
              ...counterparty.receivable,
              debitHalalas: before.totalHalalas,
              partnerId: counterparty.partnerId,
              name: `Invoice ${before.code}`,
              dateMaturity: counterparty.dueDate,
            },
            /* F1-06: one income line per invoice line, the discount on its own
             * line, one tax line per tax (`document-postings.ts`). */
            ...(await documentIncomeLines(tx, principal, {
              side: 'invoice',
              lines: await invoiceLinesForPosting(tx, before.orgId, after.id),
              subtotalHalalas: before.subtotalHalalas,
              discountHalalas: before.discountHalalas,
              taxHalalas: before.taxHalalas,
              offset: 1,
              fallbackName: `Invoice ${before.code}`,
            })),
          ],
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'invoice',
        entityId: after.id,
        before,
        /* The signed XML is on the row; the audit keeps the facts, not the
         * document twice. */
        after: { ...after, signedXml: after.signedXml ? '[stored on the invoice]' : null },
        ...metaOf(request),
      })
      return { after, submissionId, profile }
    })

    /* After the commit, never inside it: the chain head is not held across a
     * network call. Clearance is synchronous — the caller learns whether the
     * invoice is cleared, rejected, or still pending because the authority
     * could not be reached (then the queue retries). Reporting has 24 hours
     * and runs in the background. */
    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.after.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) =>
          presentInvoice(tx, principal, (await loadInvoice(tx, issued.after.id)) as Record<string, unknown>),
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
      const invoice = await loadInvoice(tx, id)
      const rows = await tx
        .select()
        .from(invoiceLines)
        .where(and(eq(invoiceLines.invoiceId, invoice.id), isNull(invoiceLines.deletedAt)))
        .orderBy(invoiceLines.sort)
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
    const parsed = paymentCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid payment.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }
    /* Required, and checked before the transaction opens: permission 403 →
     * body 400 → key 400, the same order as procurement's receive route. A
     * payment without a key is one a timed-out retry can take twice. */
    const key = idempotencyKeyOf(request, 'Recording a payment')
    /* Set only when this call — not a replay of it — settled the balance. */
    let paidInFull = null as { code: string; branchId: string | null } | null

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: `POST /invoices/:id/payments`, status: 201, key },
        async () => {
          const settled = await settleInvoice(tx, request, principal, id, {
            amountHalalas: input.amountHalalas,
            method: input.method,
            paidOn: input.paidOn,
            reference: input.reference,
            note: input.note,
            via: 'payment',
          })
          const invoice = settled.invoice as { status?: string; code?: string; branchId?: string | null } | null
          if (invoice?.status === 'paid' && invoice.code) {
            paidInFull = { code: invoice.code, branchId: invoice.branchId ?? null }
          }
          return {
            payment: presentRow(PAYMENTS(), principal, settled.payment as Record<string, unknown>),
            invoice: settled.invoice
              ? await presentInvoice(tx, principal, settled.invoice as Record<string, unknown>)
              : null,
          }
        },
      ),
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
      const invoice = await loadInvoice(tx, id)
      const rows = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.invoiceId, invoice.id), isNull(payments.deletedAt)))
        .orderBy(payments.paidOn)
      return {
        rows: rows.map((row) => presentRow(PAYMENTS(), principal, row as Record<string, unknown>)),
      }
    })
  })

  /** `POST /receipts` — raise a receipt for an invoice's outstanding balance.
   *
   *  A receipt is money in. It settles the whole balance through
   *  `settleInvoice` — the same function, in the same transaction, as
   *  `POST /invoices/:id/payments` — so a payment row is written, paid/status
   *  move, a *cleared* receipt is written, and the ledger posts Dr cash /
   *  Cr receivables exactly once.
   *
   *  It used to write a *pending* receipt for the balance and nothing else: no
   *  payment row, no change to paid_halalas, no posting. Posting Dr cash /
   *  Cr AR from that shape (the obvious fix) would have been worse: the GL's
   *  receivable would drop while the invoice still said the balance was owed,
   *  so the subledger and the ledger would stop reconciling, and the customer's
   *  later payment through /payments would post the same money a second time.
   *  Going through the payment path is the only shape where the ledger and
   *  paid_halalas cannot disagree. A "pending until it clears" receipt would
   *  need a clearing route that posts on clearance; none exists, so that
   *  behaviour was removed rather than half-kept.
   *
   *  The body is validated (a local schema: the contract's `receiptCreate`
   *  wants a ULID invoice id, a customer name and an amount, while the client
   *  sends `{ invoiceId, method }` and the id may be the INV code), and an
   *  `Idempotency-Key` is required. A replay returns the stored receipt without
   *  a second payment or entry; two different keys racing for one balance are
   *  decided by the invoice row lock — one 201, the other 422. */
  app.post('/receipts', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    assertNotImpersonating(principal, 'payments')
    const parsed = receiptBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid receipt.', issue?.path.join('.'))
    }
    const input = parsed.data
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

  /* =========================================================== credit notes
   *
   *  S3-T4. An issued invoice is never edited; it is reduced by a credit note
   *  that references it. The lifecycle is draft → issued | cancelled
   *  (`CREDIT_NOTE_STATUS_TRANSITIONS`), and every figure on a note is priced
   *  by the server from the invoice's own lines and header.
   *
   *  RBAC, from the existing invoice ceilings rather than a new module:
   *   - reading needs `invoices:v`;
   *   - create, issue and cancel need `invoices:e` — the grant that issues an
   *     invoice, because a credit note reverses one. Issue additionally runs
   *     `requireApproval`, so a role cannot reverse more revenue than it
   *     could have billed on its own authority;
   *   - refund is money OUT, so it needs `payments:c` AND `invoices:e` AND the
   *     approval ceiling. `payments:c` alone is held by advisor and frontdesk
   *     to take money in; it is not authority to pay money out.
   *  Both ceilings are CUMULATIVE PER INVOICE, not per request. Issue checks
   *  `invoice.credited_halalas + this note's total`; refund checks the refunds
   *  already paid on ANY of the invoice's notes plus this one. A per-request
   *  check let a role split one large reversal — or one large payout — into
   *  several sub-ceiling requests (ten SAR 25,000 notes reversing and paying
   *  out a SAR 250,000 invoice on an accountant's authority alone). Both
   *  running totals are read under the invoice FOR UPDATE lock, so two
   *  concurrent sub-ceiling requests cannot both pass on a stale total.
   *  Consequence, deliberate: once an invoice's cumulative credit or refund
   *  reaches a role's ceiling, the next note or refund on it needs a role
   *  whose ceiling covers the running total, however small that step is.
   *
   *  Lock order (see `db/document-sequences.ts`): invoice FOR UPDATE → credit
   *  note FOR UPDATE → chart_of_accounts → JE sequence. */

  /** `POST /invoices/:id/credit-notes` — a draft credit note. No money moves
   *  and no quantity is reserved: the draft is validated against the credit
   *  notes already ISSUED, and re-validated and re-priced at issue under the
   *  invoice lock. Otherwise two drafts that each take the whole quantity
   *  would both issue, and an abandoned draft would block every later credit.
   *  The `Idempotency-Key` is optional, as on invoice create: a duplicate is a
   *  visible draft, not money moved. */
  app.post('/invoices/:id/credit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const parsed = creditNoteCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid credit note.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices/:id/credit-notes', status: 201, key }, () =>
        draftCreditNote(tx, request, principal, id, input),
      ),
    )

    reply.code(result.status)
    return result.body
  })

  /** `POST /credit-notes/:id/issue` — the note becomes a tax document, the
   *  invoice's credited figures and status move, and the ledger reversal is
   *  posted, all in one transaction. No `Idempotency-Key`: the status guard
   *  is the replay guard (a second issue is 409), with `alreadyPosted` behind
   *  it. The amounts stored are the ones recomputed here, under the lock —
   *  not the draft's preview. */
  app.post('/credit-notes/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }
    if (deps.debitReversal && (await reversesDebitNote(deps, principal, id))) {
      return deps.debitReversal.issue(request, principal, id)
    }
    return issueCreditNote(request, principal, id)
  })

  /** Issue a credit note against an invoice — the body of
   *  `POST /credit-notes/:id/issue`, shared with billing's credit note, short
   *  pay and dispute resolution (`routes/billing.ts`). */
  async function issueCreditNote(request: FastifyRequest, principal: Principal, id: string) {
    const issued = await withTenant(deps.db, principal, async (tx) => {
      const { invoice, cn } = await lockCreditNoteAndInvoice(tx, id)
      if (cn.status === 'issued') throw conflict('This credit note has already been issued.')
      assertTransition('creditNote', cn.status, 'issued', { allowSame: false })
      assertCreditable(invoice)
      const lines = await invoiceLinesOf(tx, invoice.id)
      assertReconciles(invoice, lines)

      /* Re-validate against what is issued NOW. This is where the second of
       * two competing drafts is refused: the first committed while this one
       * waited on the invoice lock, and its quantities are in `credited`. */
      const cnLines = await creditNoteLinesOf(tx, cn.id)
      const credited = await creditedByLine(tx, invoice.id)
      const byId = new Map(lines.map((line) => [line.id, line]))
      const requested = new Map<string, number>()
      /* Billing core: an amount note (a short pay accepted, a dispute settled)
       * names no invoice line; its own lines price it, with no discount. */
      const amountNote = cnLines.length > 0 && cnLines.every((l) => !l.invoiceLineId && !l.debitNoteLineId)
      if (!amountNote) cnLines.forEach((cnLine, index) => {
        const line = cnLine.invoiceLineId ? byId.get(cnLine.invoiceLineId) : undefined
        if (!line) throw conflict(`${cn.code} names a line that is no longer on ${invoice.code}.`)
        const failure = checkCreditQuantity({
          invoiceQty: line.qty,
          creditedQty: (credited.get(line.id) ?? 0) / QTY_SCALE,
          requestedQty: cnLine.qty,
          index,
          label: line.description,
        })
        if (failure) throw ruleViolated(`${cn.code}: ${failure.message}`, failure.field)
        requested.set(line.id, quantityToMilli(cnLine.qty))
      })
      const totals = amountNote
        ? computeInvoiceTotals(cnLines.map((l) => ({ qty: Number(l.qty), unitPriceHalalas: l.unitPriceHalalas })))
        : priceCredit(invoice, lines, credited, requested)
      if (totals.totalHalalas <= 0) {
        throw ruleViolated('This credit comes to SAR 0; there is nothing to credit.', 'lines')
      }
      /* Billing core: whatever its lines say, no note takes the invoice's
       * credits past the invoice itself (an amount note credits no line, so
       * the per-line check alone would let a later line credit exceed it). */
      const alreadyCredited = Math.max(
        await creditCommitments(tx, invoice.id, { drafts: false, excludeId: cn.id }),
        invoice.creditedHalalas + (await pendingCreditTotal(tx, invoice.id)),
      )
      if (alreadyCredited + totals.totalHalalas > invoice.totalHalalas) throw overCredit(cn.code, invoice.code, 'lines')

      /* Reversing revenue commits an amount, so it sits under the same
       * ceiling as issuing the invoice did — on the invoice's RUNNING credit
       * total (already credited + this note), read under the invoice lock, so
       * the ceiling cannot be walked round by splitting one credit into
       * several sub-ceiling notes. Before any write: a 403 here leaves the
       * note a draft and the ledger untouched. */
      requireApproval(principal, invoice.creditedHalalas + (await pendingCreditTotal(tx, invoice.id)) + totals.totalHalalas)

      /* The seller's VAT registration, captured onto the document at the
       * moment it becomes a tax document — as invoice issue does. */
      const [orgRow] = await tx
        .select({ vatNumber: organizations.vatNumber })
        .from(organizations)
        .where(eq(organizations.id, invoice.orgId))
        .limit(1)
      /* ZATCA Phase 2: an onboarded org's credit note is a signed 381 in the
       * same ICV/PIH chain as its invoices, in the profile of the invoice it
       * corrects. Refusals first, before the chain lock. */
      const unit = deps.zatca ? await deps.zatca.unitForSigning(tx, invoice.orgId) : null
      const profile = (invoice.zatcaProfile as 'standard' | 'simplified' | null) ?? profileFor(invoice.buyerVatNumber)
      if (unit && profile === 'standard' && !invoice.buyerAddress) {
        throw ruleViolated(
          `A standard (B2B) credit note needs the buyer’s national address, and ${invoice.code} has none on record.`,
          'buyerAddress',
        )
      }
      if (!unit && !orgRow?.vatNumber) {
        throw ruleViolated(
          'This organization has no VAT registration number on file. Set it in organization settings before issuing credit notes.',
        )
      }

      /* A standard (B2B) note of an onboarded org is not a tax document until
       * ZATCA clears it, so its effects — the invoice's credited figures and
       * status, the refundable split, the ledger reversal — wait for the
       * clearance (`accounting/credit-effects.ts`, applied by the queue), as
       * a standard invoice's posting does. Every other note applies now; its
       * invoice transition is checked before any write. */
      const deferred = unit !== null && profile === 'standard'
      if (!deferred) {
        const preview = applyCreditToInvoice({
          status: invoice.status,
          totalHalalas: invoice.totalHalalas,
          paidHalalas: invoice.paidHalalas,
          creditedHalalas: invoice.creditedHalalas,
          creditAppliedHalalas: invoice.creditAppliedHalalas,
          creditTotalHalalas: totals.totalHalalas,
        })
        if (preview.nextStatus !== invoice.status) {
          assertTransition('invoice', invoice.status, preview.nextStatus)
        }
      }

      /* One clock read: the row's issued_at and the entry date agree. */
      const issuedAt = new Date()

      let zatcaSet: Partial<typeof creditNotes.$inferInsert> = {}
      if (unit && deps.zatca) {
        /* Lock order: invoice → credit note (both held above) → INV-CHAIN →
         * chart_of_accounts → JE sequence (`db/document-sequences.ts`). */
        const { previousHash, icv } = await lockChain(tx, invoice.orgId)
        const position = ZatcaService.position({ icv, pih: pihOf(previousHash), issuedAt })
        let signed
        try {
          signed = deps.zatca.sign(
            creditNoteDocument({ ...cn, ...totals }, cnLines, invoice, unit, position),
            unit,
          )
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
          zatcaUuid: position.uuid,
          zatcaProfile: profile,
          zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
          qrCode: signed.qr,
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
          /* Set by the effects below (now, or at clearance). */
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
        : await applyCreditNoteEffects(tx, principal, { invoice, note: after, meta: metaOf(request) })
      const noteNow = effects?.note ?? after

      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'credit_note',
        entityId: after.id,
        before: cn,
        after: { ...noteNow, signedXml: noteNow.signedXml ? '[stored on the credit note]' : null },
        reason: deferred ? 'awaiting ZATCA clearance; its effects apply when it is cleared' : null,
        ...metaOf(request),
      })
      const submissionId =
        unit && deps.zatca
          ? await deps.zatca.enqueue(tx, {
              orgId: invoice.orgId,
              documentType: 'credit_note',
              documentId: after.id,
              egsUnitId: (unit as { id: string }).id,
              profile,
              issuedAt,
            })
          : null
      return {
        presented: presentCreditNote(principal, noteNow, cnLines, [], await moveFactOf(tx, 'credit_note', noteNow.id)),
        submissionId,
        profile,
        id: after.id,
        orgId: after.orgId,
      }
    })

    /* As for invoices: clearance synchronously after the commit, reporting in
     * the background. The note's ledger effects were applied at issue (design
     * §8.3 records why, and what a rejection then requires). */
    if (issued.submissionId && deps.zatca) {
      if (issued.profile === 'standard') {
        await submitAfterCommit(deps.zatca, request, issued.orgId, issued.submissionId)
        return withTenant(deps.db, principal, async (tx) => {
          const cn = await loadCreditNote(tx, issued.id)
          return presentCreditNote(principal, cn, await creditNoteLinesOf(tx, cn.id), await creditNoteRefundsOf(tx, cn.id), await moveFactOf(tx, 'credit_note', cn.id))
        })
      }
      deps.zatca.schedule(issued.orgId, 0)
    }
    return issued.presented
  }

  /** `POST /credit-notes/:id/cancel` — withdraw a draft. Touches neither the
   *  invoice nor the ledger, because a draft moved neither. An issued note is
   *  final (422 from the lifecycle table). */
  app.post('/credit-notes/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const cn = await loadCreditNote(tx, id, { forUpdate: true })
      if (cn.status === 'cancelled') throw conflict('This credit note has already been cancelled.')
      assertTransition('creditNote', cn.status, 'cancelled', { allowSame: false })
      const [after] = await tx
        .update(creditNotes)
        .set({ status: 'cancelled', updatedBy: principal.userId })
        .where(and(eq(creditNotes.id, cn.id), eq(creditNotes.version, cn.version)))
        .returning()
      if (!after) throw conflict('This credit note changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'credit_note',
        entityId: after.id,
        before: { status: cn.status },
        after: { status: after.status },
        reason: 'cancelled',
        ...metaOf(request),
      })
      return presentCreditNote(principal, after, await creditNoteLinesOf(tx, after.id), [], await moveFactOf(tx, 'credit_note', after.id))
    })
  })

  /** `POST /credit-notes/:id/refund` — pay back (part of) an issued note's
   *  refundable amount. Money out: `Idempotency-Key` REQUIRED (400 without),
   *  exactly like a payment, and a replay returns the first result with no
   *  second row and no second entry. Posts Dr Customer Refunds Payable /
   *  Cr cash.
   *
   *  `checkRefund` (refund ≤ collected) runs against the invoice's payments net
   *  of the refunds already made on any of its notes. By construction it
   *  cannot be tripped by legal data — a note is only refundable for money
   *  already paid, and Σ refundable across notes ≤ paid — so it is the
   *  backstop; the user-facing refusal is the note's own remaining-refundable
   *  check just before it. */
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
    const parsed = creditNoteRefundCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid refund.', issue?.path.join('.'))
    }
    const input = parsed.data
    const key = idempotencyKeyOf(request, 'Recording a refund')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /credit-notes/:id/refund', status: 201, key }, async () => {
        const { id } = request.params as { id: string }
        return recordCreditNoteRefund(tx, request, principal, id, input)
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
      const cn = await loadCreditNote(tx, id)
      return presentCreditNote(
        principal,
        cn,
        await creditNoteLinesOf(tx, cn.id),
        await creditNoteRefundsOf(tx, cn.id),
        await moveFactOf(tx, 'credit_note', cn.id),
      )
    })
  })

  /** The invoice's credit notes and what is still creditable on it. The
   *  figures count ISSUED notes only; a draft reserves nothing. */
  app.get('/invoices/:id/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, id)
      const notes = await tx
        .select()
        .from(creditNotes)
        .where(and(eq(creditNotes.invoiceId, invoice.id), isNull(creditNotes.deletedAt)))
        .orderBy(creditNotes.code)
      const noteIds = notes.map((n) => n.id)
      const allLines = noteIds.length
        ? await tx
            .select()
            .from(creditNoteLines)
            .where(and(inArray(creditNoteLines.creditNoteId, noteIds), isNull(creditNoteLines.deletedAt)))
            .orderBy(creditNoteLines.sort)
        : []
      const allRefunds = noteIds.length
        ? await tx
            .select()
            .from(creditNoteRefunds)
            .where(and(inArray(creditNoteRefunds.creditNoteId, noteIds), isNull(creditNoteRefunds.deletedAt)))
            .orderBy(creditNoteRefunds.createdAt)
        : []
      const lines = await invoiceLinesOf(tx, invoice.id)
      const credited = await creditedByLine(tx, invoice.id)
      const noteMoves = await moveFactsOf(tx, 'credit_note', noteIds)
      return {
        rows: notes.map((note) =>
          presentCreditNote(
            principal,
            note,
            allLines.filter((l) => l.creditNoteId === note.id),
            allRefunds.filter((r) => r.creditNoteId === note.id),
            noteMoves.get(note.id),
          ),
        ),
        creditable: {
          totalHalalas: invoice.totalHalalas,
          creditedHalalas: invoice.creditedHalalas,
          creditAppliedHalalas: invoice.creditAppliedHalalas,
          remainingCreditableHalalas: invoice.totalHalalas - invoice.creditedHalalas,
          balanceHalalas: invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas,
          lines: lines.map((line) => {
            const creditedMilli = credited.get(line.id) ?? 0
            return {
              invoiceLineId: line.id,
              qty: line.qty,
              creditedQty: creditedMilli / QTY_SCALE,
              remainingQty: (quantityToMilli(line.qty) - creditedMilli) / QTY_SCALE,
            }
          }),
        },
      }
    })
  })

  /* ── BLK-013 pack S: accounts payable & refunds ── */

  /** `GET /credit-notes` — every credit note in the caller's scope, paged, for
   *  the Refund Management screen. There was no list: a note could only be
   *  reached through its invoice.
   *
   *  Not a generic collection, deliberately. The generic router would register
   *  `GET /credit-notes/:id` beside the bespoke one above (a duplicate route),
   *  and its presenter would be a second wire shape for the same document.
   *  This list presents a SUMMARY of each note — no lines, no refunds, no ZATCA
   *  block; `GET /credit-notes/:id` is the full document.
   *
   *  `summary` is computed in SQL over the caller's whole RLS scope, not the
   *  page and not the filter, so the screen's KPIs do not change with a
   *  search (§A10).
   *
   *  `standing` is the approvals.ts pattern: the caller's position on each
   *  note's two actions, as the action routes will judge it. Issue is
   *  ceiling-checked on the invoice's RUNNING credited total plus this note,
   *  and refund on the invoice's running refunded total plus this note's
   *  remaining refundable — the same sums `POST /credit-notes/:id/issue` and
   *  `…/refund` check under the invoice lock. The figures come from one
   *  grouped query over the page's invoices. The server remains the boundary:
   *  both actions re-check everything under lock.
   *
   *  A customer holds `invoices:v` but credit notes carry `r_self` deny, so a
   *  portal login gets an empty page and a zero summary, not an error. */
  app.get('/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const query = parseCreditNoteListQuery(request.query)

    return withTenant(deps.db, principal, async (tx) => {
      const conditions = [isNull(creditNotes.deletedAt)]
      if (query.status) conditions.push(eq(creditNotes.status, query.status))
      if (query.q) {
        const like = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
        conditions.push(
          sql`(${creditNotes.code} ilike ${like} or ${creditNotes.invoiceCode} ilike ${like} or ${creditNotes.debitNoteCode} ilike ${like} or ${creditNotes.customerName} ilike ${like})`,
        )
      }
      const where = and(...conditions)

      const [totalRow] = await tx.select({ n: sql<number>`count(*)::int` }).from(creditNotes).where(where)
      const total = Number(totalRow?.n ?? 0)

      const column = {
        code: creditNotes.code,
        issuedAt: creditNotes.issuedAt,
        totalHalalas: creditNotes.totalHalalas,
        createdAt: creditNotes.createdAt,
      }[query.sort.column]
      const order = query.sort.dir === 'asc' ? sql`${column} asc nulls last` : sql`${column} desc nulls last`
      const notes = await tx
        .select()
        .from(creditNotes)
        .where(where)
        .orderBy(order, creditNotes.id)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize)

      /* The running totals each note's standing is judged against, per
       * document it corrects — an invoice, or for a reversal the debit note:
       * credited (issued notes, plus those still awaiting clearance, which
       * reserve their total) and refunded (across all its notes). */
      const pendingOf = (column: SQL) => sql`coalesce((select sum(p.total_halalas)
                             from credit_notes p
                            where ${column} and p.status = 'issued'
                              and p.zatca_status = 'pending_clearance' and p.deleted_at is null), 0)::bigint`
      const running = new Map<string, { credited: number; refunded: number }>()
      const invoiceIds = [...new Set(notes.flatMap((note) => (note.invoiceId ? [note.invoiceId] : [])))]
      if (invoiceIds.length) {
        const sums = (await tx.execute(sql`
          select i.id as id,
                 i.credited_halalas + ${pendingOf(sql`p.invoice_id = i.id`)} as credited,
                 coalesce((select sum(r.amount_halalas)
                             from credit_note_refunds r
                            where r.invoice_id = i.id and r.deleted_at is null), 0)::bigint as refunded
            from invoices i
           where i.id in (${sql.join(invoiceIds.map((invoiceId) => sql`${invoiceId}`), sql`, `)})
        `)) as unknown as { id: string; credited: string | number; refunded: string | number }[]
        for (const row of sums) running.set(`invoice:${row.id}`, { credited: Number(row.credited), refunded: Number(row.refunded) })
      }
      const debitNoteIds = [...new Set(notes.flatMap((note) => (note.debitNoteId ? [note.debitNoteId] : [])))]
      if (debitNoteIds.length) {
        const sums = (await tx.execute(sql`
          select d.id as id,
                 d.credited_halalas + ${pendingOf(sql`p.debit_note_id = d.id`)} as credited,
                 coalesce((select sum(r.amount_halalas)
                             from credit_note_refunds r
                            where r.debit_note_id = d.id and r.deleted_at is null), 0)::bigint as refunded
            from debit_notes d
           where d.id in (${sql.join(debitNoteIds.map((debitNoteId) => sql`${debitNoteId}`), sql`, `)})
        `)) as unknown as { id: string; credited: string | number; refunded: string | number }[]
        for (const row of sums) running.set(`debit_note:${row.id}`, { credited: Number(row.credited), refunded: Number(row.refunded) })
      }

      const [summaryRow] = (await tx.execute(sql`
        select count(*) filter (where status = 'draft')::int                                  as draft_count,
               count(*) filter (where status = 'issued')::int                                 as issued_count,
               count(*) filter (where status = 'cancelled')::int                              as cancelled_count,
               coalesce(sum(refundable_halalas - refunded_halalas)
                        filter (where status = 'issued'), 0)::bigint                          as refund_outstanding,
               coalesce(sum(refunded_halalas), 0)::bigint                                     as refunded
          from credit_notes
         where deleted_at is null
      `)) as unknown as {
        draft_count: number
        issued_count: number
        cancelled_count: number
        refund_outstanding: string | number
        refunded: string | number
      }[]

      const role = principal.role
      const ceiling = ceilingHalalas(role)
      const mayEdit = granted('invoices', 'e', role)
      const mayRefund = granted('payments', 'c', role) && mayEdit
      return {
        rows: notes.map((note) => {
          const totals = running.get(note.invoiceId ? `invoice:${note.invoiceId}` : `debit_note:${note.debitNoteId}`) ?? {
            credited: 0,
            refunded: 0,
          }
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
        summary: {
          draftCount: Number(summaryRow?.draft_count ?? 0),
          issuedCount: Number(summaryRow?.issued_count ?? 0),
          cancelledCount: Number(summaryRow?.cancelled_count ?? 0),
          refundOutstandingHalalas: Number(summaryRow?.refund_outstanding ?? 0),
          refundedHalalas: Number(summaryRow?.refunded ?? 0),
        },
      }
    })
  })
  /* ── end pack S ── */

  /* Billing core (C3): its routes issue through the two flows above. */
  registerBillingRoutes(app, deps, { issueInvoice, issueCreditNote })
  /* Handed out so the gate pass can queue a card's drafts through this same
   *  issue flow (C5/C6 gap A). */
  return { issueInvoice, issueCreditNote }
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

type InvoiceRow = typeof invoices.$inferSelect

/** DF-002 / DEF-007: an invoice may only be raised against a job card that
 *  has reached delivery (`checkInvoiceable`). Shared by `POST /invoices` and
 *  `POST /estimates/:id/invoice` — the two routes that link an invoice to a
 *  job — so neither can drift from the other. The card is read under the
 *  caller's RLS context, so another tenant's (or a deleted) card is the same
 *  400 as a card that never existed. */
async function assertJobInvoiceable(tx: Tx, jobCardId: string): Promise<void> {
  const [job] = await tx
    .select({ stage: jobCards.stage, status: jobCards.status })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!job) throw badRequest('That job card does not exist.', 'jobCardId')
  const stageFailure = checkInvoiceable({ stage: job.stage as never, status: job.status })
  if (stageFailure) throw ruleViolated(stageFailure.message, 'jobCardId')
}

export async function loadInvoice(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<InvoiceRow> {
  const base = tx
    .select()
    .from(invoices)
    .where(
      and(
        isNull(invoices.deletedAt),
        sql`(${invoices.id} = ${ref} or ${invoices.code} = ${ref})`,
      ),
    )
    .limit(1)

  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Invoice')
  return row
}

type PaymentRecord = typeof payments.$inferSelect
type ReceiptRecord = typeof receipts.$inferSelect

/** Money in against one invoice — the single path both `POST
 *  /invoices/:id/payments` and `POST /receipts` take, so the two cannot drift
 *  apart in what they write or post. Runs inside the caller's transaction and
 *  its `once()`; a throw anywhere rolls every write below back together.
 *
 *  `amountHalalas: 'balance'` settles whatever is outstanding, decided *after*
 *  the row lock, so a payment committed a moment earlier cannot leave the
 *  figure stale. On a settled invoice that is zero and checkPayment refuses it
 *  ("must be greater than zero"); on a draft it refuses "must be issued". */
export async function settleInvoice(
  tx: Tx,
  request: FastifyRequest | null,
  principal: Principal,
  invoiceRef: string,
  input: {
    amountHalalas: number | 'balance'
    /* Free text in the table; the routes narrow it to the contract's tender
     * list, and a gateway capture records the card gateway. */
    method: string
    paidOn?: string
    reference?: string
    note?: string
    via: 'payment' | 'receipt'
  },
): Promise<{ payment: PaymentRecord; invoice: InvoiceRow | undefined; receipt: ReceiptRecord }> {
  /* Locking the invoice row is what makes two simultaneous payments safe: the
   * second waits, then re-reads a balance that already includes the first.
   * Without it both would see the old balance and both would pass the
   * `amount ≤ balance` check. */
  const invoice = await loadInvoice(tx, invoiceRef, { forUpdate: true })
  /* Net of issued credit that reduced the receivable (`drizzle/0032`): after
   * a partial credit the customer owes less, and paying the original amount
   * would drive receivables negative. With no credits this is `total − paid`
   * exactly as before. */
  const documentBalance = invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas
  /* F1-07: a payment registered in Accounting (the wizard) settles the move
   * through matching only, so the move's residual can be below what the
   * invoice's own columns say. Whichever is lower is what is still owed. */
  const twin = await moveFactOf(tx, 'invoice', invoice.id)
  const balance =
    twin.residualHalalas === null ? documentBalance : Math.min(documentBalance, Math.max(0, twin.residualHalalas))
  const amount = input.amountHalalas === 'balance' ? balance : input.amountHalalas

  const failure = checkPayment({
    amountHalalas: amount,
    balanceHalalas: balance,
    invoiceStatus: invoice.status,
  })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const paid = invoice.paidHalalas + amount
  /* The status the payment leaves, checked against the lifecycle before any
   * write. `checkPayment` above has already refused a draft, a cancelled
   * invoice, a zero amount and an over-payment with its own words, so this is
   * a backstop that legal data cannot trip; a partial payment on a partial
   * invoice is a same-state move and passes. */
  const next = paid + invoice.creditAppliedHalalas >= invoice.totalHalalas || amount >= balance ? 'paid' : 'partial'
  assertTransition('invoice', invoice.status, next)

  const paymentId = ulid()
  const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
  const [payment] = await tx
    .insert(payments)
    .values({
      id: paymentId,
      orgId: principal.orgId,
      branchId: principal.branchId,
      invoiceId: invoice.id,
      paidOn,
      method: input.method,
      methodAr: null,
      reference: input.reference ?? null,
      amountHalalas: amount,
      note: input.note ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!payment) throw notFound('Payment')
  /* Billing core: every payment's settlement is in `payment_allocations`; a
   * counter payment pays its one invoice directly. */
  await tx.insert(paymentAllocations).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    paymentId,
    invoiceId: invoice.id,
    amountHalalas: amount,
    mode: 'direct',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const [updated] = await tx
    .update(invoices)
    .set({
      paidHalalas: paid,
      status: next,
      updatedBy: principal.userId,
    })
    .where(eq(invoices.id, invoice.id))
    .returning()

  const [receipt] = await tx
    .insert(receipts)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      code: await nextCode(tx, 'RCP'),
      receiptDate: paidOn,
      customerName: invoice.customerName,
      invoiceCode: invoice.code,
      method: input.method,
      amountHalalas: amount,
      status: 'cleared',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!receipt) throw notFound('Receipt')

  /* DF-001: collecting turns a receivable into cash. Dr cash for what arrived,
   * Cr receivables for the same — revenue is untouched, because it was
   * recognised when the invoice was issued and recognising it again here would
   * double the month's sales.
   *
   * No `alreadyPosted` guard: `paymentId` was minted a few lines above and so
   * cannot already be posted. What stops a retried payment or receipt posting
   * twice is the `Idempotency-Key` both routes now *require* — refused with
   * 400 by `idempotencyKeyOf` before the transaction opens, and a replay
   * returns the stored response from `once()` without reaching here. The guard
   * does belong on invoice issue, where the source id is the invoice's own and
   * a second issue attempt really can arrive.
   *
   * Finance F1-03: in the journal of the tender — the branch's cash journal,
   * MADA for cards, BNK1 for a transfer or cheque. F1-07: through that
   * journal's payment method line (`paymentMethodLineFor`): cash lands on the
   * cash journal's own account, a card or a transfer on outstanding receipts
   * until the bank statement clears it. The payment is an `account_payments`
   * row mirroring this one, and its receivable line is matched against the
   * invoice's. */
  /* F1-05: the payment credits the receivable the invoice's issue debited
   * (individual, corporate or the partner's own), never today's kind. */
  const receivable = await documentReceivable(tx, invoice.orgId, 'invoice', invoice.id)
  const partner = await partnerFor(tx, { orgId: invoice.orgId, customerId: invoice.customerId })
  const recorded = await recordAccountPayment(tx, principal, {
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? invoice.customerId,
    method: input.method,
    amountHalalas: amount,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: receivable,
    posting: {
      source: 'payment',
      sourceId: paymentId,
      ref: invoice.code,
      narration:
        input.via === 'receipt'
          ? `Receipt ${receipt.code} against ${invoice.code}`
          : `Payment received against ${invoice.code}`,
      name: `Payment ${invoice.code}`,
    },
    source: 'payment',
    sourceId: paymentId,
  })
  const invoiceEntryId = await postedEntryIdOf(tx, 'invoice', invoice.id)
  if (invoiceEntryId) await matchLineAgainstEntries(tx, principal, recorded.counterpartLineId, [invoiceEntryId])
  await syncPaymentState(tx, 'invoice', invoice.id, {
    totalHalalas: invoice.totalHalalas,
    paidHalalas: paid,
    creditAppliedHalalas: invoice.creditAppliedHalalas,
  })

  /* CC-07: a payment that settles the invoice is the `paid` trigger. Accrued
   *  in the same transaction as the payment, so the two commit or roll back
   *  together, and guarded against a second accrual by the unique index. */
  if (updated && next === 'paid') {
    await accrueForInvoice(tx, principal, updated, 'paid')
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'invoice',
    entityId: invoice.id,
    before: { paidHalalas: invoice.paidHalalas, status: invoice.status },
    after: { paidHalalas: paid, status: updated?.status, paymentId },
    reason: input.note ?? null,
    ...(request ? metaOf(request) : {}),
  })
  if (input.via === 'receipt') {
    /* The receipt keeps its own trail entry, as it had when it was raised
     * separately from the payment. */
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'receipt',
      entityId: receipt.id,
      after: receipt,
      ...(request ? metaOf(request) : {}),
    })
  }

  /* Workshop flow: paid in full (by any route that settles — a payment, a
   * receipt, a gateway capture) closes the card if it is also signed off. */
  if (updated?.status === 'paid') {
    await autoAdvanceJob(tx, principal, updated.jobCardId, 'invoiced', 'closed', 'invoice paid in full', request ? metaOf(request) : {})
  }
  return { payment, invoice: updated, receipt }
}

/** Records a refund paid against an issued credit note: the remaining-refundable
 *  and collected checks, the approval ceiling on the invoice's running refund
 *  total, the `credit_note_refunds` row, and Dr Customer Refunds Payable /
 *  Cr cash. Shared by `POST /credit-notes/:id/refund` (money paid back at the
 *  counter) and the card-refund route in `routes/payments.ts`, which calls it
 *  once the payment gateway has confirmed the refund, so both paths hold the
 *  same invariants and post the same entry. The caller owns the transaction
 *  and the idempotency guard. */
export async function recordCreditNoteRefund(
  tx: Tx,
  request: FastifyRequest,
  principal: Principal,
  creditNoteRef: string,
  /* `method` is free text here: the counter route has already narrowed it to
   * the contract's tender list, and a card refund records the gateway. */
  input: Omit<CreditNoteRefundCreate, 'method'> & { method: string },
) {
  const { invoice, cn } = await lockCreditNoteAndInvoice(tx, creditNoteRef)
  if (cn.status !== 'issued') {
    throw ruleViolated(`Only an issued credit note can be refunded — ${cn.code} is ${cn.status}.`, 'status')
  }
  const remaining = cn.refundableHalalas - cn.refundedHalalas
  if (remaining <= 0) {
    throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
  }
  const amount = input.amountHalalas ?? remaining
  if (amount > remaining) {
    throw ruleViolated(
      `${cn.code} has ${sarString(remaining)} left to refund; ${sarString(amount)} was requested.`,
      'amountHalalas',
    )
  }

  const [refundedRow] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)` })
    .from(creditNoteRefunds)
    .where(and(eq(creditNoteRefunds.invoiceId, invoice.id), isNull(creditNoteRefunds.deletedAt)))
  const refundedOnInvoice = Number(refundedRow?.total ?? 0)
  const failure = checkRefund({
    refundHalalas: amount,
    collectedHalalas: invoice.paidHalalas - refundedOnInvoice,
  })
  /* The contract names its own argument; the body field is amountHalalas. */
  if (failure) throw ruleViolated(failure.message, 'amountHalalas')

  /* Money out, under the same ceiling as approvals, on the RUNNING
   * total refunded against this invoice across all of its notes (read
   * above under the invoice lock) plus this request — so neither
   * several requests on one note nor several notes on one invoice can
   * pay out more than the role could in one go. Above it, 403
   * approval_required and nothing is written. */
  requireApproval(principal, refundedOnInvoice + amount)

  const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
  const [refund] = await tx
    .insert(creditNoteRefunds)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: cn.branchId,
      creditNoteId: cn.id,
      invoiceId: invoice.id,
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
  /* Money leaves through the tender's journal, as a payment arrives (F1-07:
   * an outbound `account_payments` row). Its Customer Refunds Payable line is
   * matched against the note's refundable line. */
  const refundPartner = await partnerFor(tx, { orgId: invoice.orgId, customerId: invoice.customerId })
  const refundPayment = await recordAccountPayment(tx, principal, {
    paymentType: 'outbound',
    partnerType: 'customer',
    partnerRowId: refundPartner?.id ?? null,
    linePartnerId: refundPartner?.id ?? invoice.customerId,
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
      narration: `Refund against credit note ${cn.code} (${invoice.code})`,
      name: `Refund ${cn.code}`,
    },
    source: 'credit_note_refund',
    sourceId: refund.id,
  })
  const noteEntryId = await postedEntryIdOf(tx, 'credit_note', cn.id)
  if (noteEntryId) await matchLineAgainstEntries(tx, principal, refundPayment.counterpartLineId, [noteEntryId])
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
    creditNote: presentCreditNote(
      principal,
      after,
      await creditNoteLinesOf(tx, cn.id),
      await creditNoteRefundsOf(tx, cn.id),
      await moveFactOf(tx, 'credit_note', cn.id),
    ),
  }
}

/* ------------------------------------------------------ credit-note helpers */

type InvoiceLineRecord = typeof invoiceLines.$inferSelect
/** Whether the credit note `ref` (id or code) reverses a debit note. A 404
 *  for another tenant's note is left to the route that serves it. */
async function reversesDebitNote(deps: RouteDeps, principal: Principal, ref: string): Promise<boolean> {
  return withTenant(deps.db, principal, async (tx) => {
    const [row] = await tx
      .select({ debitNoteId: creditNotes.debitNoteId })
      .from(creditNotes)
      .where(and(isNull(creditNotes.deletedAt), sql`(${creditNotes.id} = ${ref} or ${creditNotes.code} = ${ref})`))
      .limit(1)
    return Boolean(row?.debitNoteId)
  })
}

export type CreditNoteRecord = typeof creditNotes.$inferSelect
export type CreditNoteLineRecord = typeof creditNoteLines.$inferSelect
type CreditNoteRefundRecord = typeof creditNoteRefunds.$inferSelect

/** The statuses an invoice can be credited from (`INVOICE_CREDITABLE_STATUSES`,
 *  the contract): issued and not already reversed. A paid invoice can be
 *  credited — its credit becomes refundable. */
const CREDITABLE_STATUSES: readonly string[] = INVOICE_CREDITABLE_STATUSES

function assertCreditable(invoice: InvoiceRow): void {
  if (invoice.status === 'credited') {
    throw ruleViolated(`${invoice.code} has been fully credited.`, 'status')
  }
  if (!CREDITABLE_STATUSES.includes(invoice.status)) {
    throw ruleViolated(
      `Only an issued invoice can be credited — ${invoice.code} is ${invoice.status}.`,
      'status',
    )
  }
  if (!invoice.issuedAt) {
    /* A credit note's billing reference carries the original's issue date;
     * without one the document cannot be formed. Only a legacy row can be
     * here. */
    throw ruleViolated(`${invoice.code} has no issue date on record, so it cannot be referenced by a credit note.`, 'status')
  }
}

async function invoiceLinesOf(tx: Tx, invoiceId: string): Promise<InvoiceLineRecord[]> {
  return tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.invoiceId, invoiceId), isNull(invoiceLines.deletedAt)))
    .orderBy(invoiceLines.sort)
}

/** A credit is priced line by line against the invoice's header, which is
 *  only sound if the header is what its lines add up to. An invoice whose
 *  lines and header disagree (a hand repair, a legacy import) would otherwise
 *  credit to a figure that is neither — so it is refused, loudly. */
function assertReconciles(invoice: InvoiceRow, lines: readonly InvoiceLineRecord[]): void {
  const recomputed = computeInvoiceTotals(
    lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
    invoice.discountHalalas,
  )
  if (
    recomputed.subtotalHalalas !== invoice.subtotalHalalas ||
    recomputed.discountHalalas !== invoice.discountHalalas ||
    recomputed.taxHalalas !== invoice.taxHalalas ||
    recomputed.totalHalalas !== invoice.totalHalalas
  ) {
    throw conflict(
      `${invoice.code} lines do not reconcile with its header (lines come to ${recomputed.totalHalalas} halalas, the invoice says ${invoice.totalHalalas}); it cannot be credited line by line.`,
    )
  }
}

/** Issued credited quantity per invoice line, in integer thousandths. Drafts
 *  and cancelled notes do not count. Raw SQL: the numeric sum comes back as a
 *  string (qty is numeric(12,3) since 0030), so it goes through Number(). */
async function creditedByLine(tx: Tx, invoiceId: string): Promise<Map<string, number>> {
  const rows = (await tx.execute(sql`
    select l.invoice_line_id as line_id, sum((l.qty * 1000)::bigint) as milli
      from credit_note_lines l
      join credit_notes n on n.id = l.credit_note_id
     where n.invoice_id = ${invoiceId}
       and n.status = 'issued'
       and n.zatca_status is distinct from 'rejected'
       and n.deleted_at is null
       and l.deleted_at is null
     group by l.invoice_line_id
  `)) as unknown as { line_id: string; milli: string | number }[]
  return new Map(rows.map((row) => [row.line_id, Number(row.milli)]))
}

/** Σ totals of standard notes issued but still awaiting ZATCA clearance. Their
 *  quantities are already reserved (`creditedByLine` counts them) but their
 *  money is not yet on the invoice, so the approval ceiling adds it back:
 *  otherwise notes pending clearance would walk round the running total. */
async function pendingCreditTotal(tx: Tx, invoiceId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.invoiceId, invoiceId),
        eq(creditNotes.status, 'issued'),
        eq(creditNotes.zatcaStatus, 'pending_clearance'),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

/** Billing core: Σ totals of every credit note against the invoice that
 *  credits it or may yet — line notes and amount notes alike: issued (cleared,
 *  reported or still pending at ZATCA; a note ZATCA rejected credits nothing)
 *  and, with `drafts`, drafts too. `excludeId` leaves out the note being
 *  issued. Read under the invoice lock, so two settlements cannot both pass. */
async function creditCommitments(
  tx: Tx,
  invoiceId: string,
  opts: { drafts: boolean; excludeId?: string },
): Promise<number> {
  const statuses = opts.drafts ? ['issued', 'draft'] : ['issued']
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.invoiceId, invoiceId),
        inArray(creditNotes.status, statuses),
        sql`coalesce(${creditNotes.zatcaStatus}, '') <> 'rejected'`,
        ...(opts.excludeId ? [sql`${creditNotes.id} <> ${opts.excludeId}`] : []),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

function overCredit(code: string, invoiceCode: string, field: string): ApiError {
  return new ApiError('rule_violated', `${code} would credit more than is left of ${invoiceCode}.`, {
    field,
    messages: {
      en: `${code} would credit more than is left of ${invoiceCode}.`,
      ar: `يتجاوز ${code} المتبقي من الفاتورة ${invoiceCode}.`,
    },
  })
}

/** Prices a credit of `requested` (milli-qty per line) on top of `credited`
 *  (already issued), by cumulative differencing (`computeCreditNoteTotals`). */
function priceCredit(
  invoice: InvoiceRow,
  lines: readonly InvoiceLineRecord[],
  credited: ReadonlyMap<string, number>,
  requested: ReadonlyMap<string, number>,
) {
  const header = {
    subtotalHalalas: invoice.subtotalHalalas,
    discountHalalas: invoice.discountHalalas,
    taxHalalas: invoice.taxHalalas,
    totalHalalas: invoice.totalHalalas,
  }
  const before = lines.map((line) => ({
    qty: (credited.get(line.id) ?? 0) / QTY_SCALE,
    unitPriceHalalas: line.unitPriceHalalas,
  }))
  const after = lines.map((line) => ({
    qty: ((credited.get(line.id) ?? 0) + (requested.get(line.id) ?? 0)) / QTY_SCALE,
    unitPriceHalalas: line.unitPriceHalalas,
  }))
  return computeCreditNoteTotals(header, before, after)
}

export async function loadCreditNote(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<CreditNoteRecord> {
  const base = tx
    .select()
    .from(creditNotes)
    .where(
      and(
        isNull(creditNotes.deletedAt),
        sql`(${creditNotes.id} = ${ref} or ${creditNotes.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Credit note')
  return row
}

/** Issue and refund take the invoice lock BEFORE the credit note's, the same
 *  order everywhere, so two of them on one invoice queue instead of
 *  deadlocking. The unlocked first read only finds the invoice id. */
export async function lockCreditNoteAndInvoice(
  tx: Tx,
  ref: string,
): Promise<{ invoice: InvoiceRow; cn: CreditNoteRecord }> {
  const head = await loadCreditNote(tx, ref)
  if (!head.invoiceId) {
    /* A debit-note reversal is served by routes/debit-notes.ts; reaching an
     * invoice-only path with one is a routing bug, not a request error. */
    throw new Error(`credit note ${head.code} reverses a debit note, not an invoice`)
  }
  const invoice = await loadInvoice(tx, head.invoiceId, { forUpdate: true })
  const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
  return { invoice, cn }
}

export async function creditNoteLinesOf(tx: Tx, creditNoteId: string): Promise<CreditNoteLineRecord[]> {
  return tx
    .select()
    .from(creditNoteLines)
    .where(and(eq(creditNoteLines.creditNoteId, creditNoteId), isNull(creditNoteLines.deletedAt)))
    .orderBy(creditNoteLines.sort)
}

export async function creditNoteRefundsOf(tx: Tx, creditNoteId: string): Promise<CreditNoteRefundRecord[]> {
  return tx
    .select()
    .from(creditNoteRefunds)
    .where(and(eq(creditNoteRefunds.creditNoteId, creditNoteId), isNull(creditNoteRefunds.deletedAt)))
    .orderBy(creditNoteRefunds.createdAt)
}

function sortLines(lines: CreditNoteLineRecord[]): CreditNoteLineRecord[] {
  return [...lines].sort((a, b) => a.sort - b.sort)
}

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

/** A draft credit note against an invoice's lines — the body of
 *  `POST /invoices/:id/credit-notes`, shared with billing's credit note
 *  (`services/billing`). Runs inside the caller's transaction. */
export async function draftCreditNote(
  tx: Tx,
  request: FastifyRequest | null,
  principal: Principal,
  id: string,
  input: z.infer<typeof creditNoteCreate>,
) {
  /* Another tenant's invoice is invisible under RLS, so it is a 404 here
   * — never a 403, which would confirm it exists. */
  const invoice = await loadInvoice(tx, id, { forUpdate: true })
  assertCreditable(invoice)
  const lines = await invoiceLinesOf(tx, invoice.id)
  assertReconciles(invoice, lines)
  const credited = await creditedByLine(tx, invoice.id)

  /* Which lines, and how much of each. */
  const requested = new Map<string, number>()
  if (!input.lines) {
    for (const line of lines) {
      const remaining = quantityToMilli(line.qty) - (credited.get(line.id) ?? 0)
      if (remaining > 0) requested.set(line.id, remaining)
    }
    if (requested.size === 0) {
      throw ruleViolated(`${invoice.code} has nothing left to credit.`, 'lines')
    }
  } else {
    const byId = new Map(lines.map((line) => [line.id, line]))
    input.lines.forEach((wanted, index) => {
      const line = byId.get(wanted.invoiceLineId)
      if (!line) {
        throw badRequest(`That line is not on ${invoice.code}.`, `lines.${index}.invoiceLineId`)
      }
      const failure = checkCreditQuantity({
        invoiceQty: line.qty,
        creditedQty: (credited.get(line.id) ?? 0) / QTY_SCALE,
        requestedQty: wanted.qty,
        index,
        label: line.description,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)
      requested.set(line.id, quantityToMilli(wanted.qty))
    })
  }

  const totals = priceCredit(invoice, lines, credited, requested)
  if (totals.totalHalalas <= 0) {
    throw ruleViolated('This credit comes to SAR 0; there is nothing to credit.', 'lines')
  }
  /* Billing core: every issued or pending credit of either kind (line or
   * amount) plus this one stays within the invoice. Competing drafts are
   * judged when they issue. */
  const issuedCredits = Math.max(
    await creditCommitments(tx, invoice.id, { drafts: false }),
    invoice.creditedHalalas + (await pendingCreditTotal(tx, invoice.id)),
  )
  if (issuedCredits + totals.totalHalalas > invoice.totalHalalas) throw overCredit('This credit note', invoice.code, 'lines')

  const cnId = ulid()
  const [cn] = await tx
    .insert(creditNotes)
    .values({
      id: cnId,
      orgId: principal.orgId,
      /* The invoice's branch, not the caller's: the note belongs with the
       * document it corrects, and r_branch then shows both or neither. */
      branchId: invoice.branchId,
      code: await nextCode(tx, 'CN'),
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
  if (!cn) throw notFound('Credit note')

  const lineById = new Map(lines.map((line) => [line.id, line]))
  /* F1-06: a credit-note line carries the tax and income account of the
   * line it credits, unless the request names others. */
  const overrideOf = new Map((input.lines ?? []).map((l) => [l.invoiceLineId, l]))
  const requestedLines = [...requested.entries()].map(([lineId, milli]) => {
    const line = lineById.get(lineId) as InvoiceLineRecord
    const override = overrideOf.get(lineId)
    return {
      lineId,
      milli,
      line,
      taxId: override?.taxId ?? null,
      incomeAccountId: override?.incomeAccountId ?? line.incomeAccountId ?? null,
    }
  })
  const given = [...overrideOf.values()].filter((l) => l.taxId || l.incomeAccountId)
  if (given.length > 0) await prepareDocumentLines(tx, principal, given)
  const inherited = await inheritedLineTaxIds(
    tx,
    principal,
    requestedLines.map((l) => l.taxId ?? l.line.taxId),
  )
  const creditTaxByLine = new Map(requestedLines.map((l, i) => [l.lineId, inherited[i] as string]))
  const creditIncomeByLine = new Map(requestedLines.map((l) => [l.lineId, l.incomeAccountId]))
  const cnLines = await tx
    .insert(creditNoteLines)
    .values(
      [...requested.entries()].map(([lineId, milli], index) => {
        const line = lineById.get(lineId) as InvoiceLineRecord
        return {
          id: ulid(),
          orgId: principal.orgId,
          branchId: invoice.branchId,
          creditNoteId: cnId,
          invoiceLineId: lineId,
          description: line.description,
          descriptionAr: line.descriptionAr,
          kind: line.kind,
          qty: milli / QTY_SCALE,
          unitPriceHalalas: line.unitPriceHalalas,
          taxId: creditTaxByLine.get(lineId) as string,
          incomeAccountId: creditIncomeByLine.get(lineId) ?? null,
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
    reason: `against ${invoice.code}: ${input.reason}`,
    ...(request ? metaOf(request) : {}),
  })
  return presentCreditNote(principal, cn, sortLines(cnLines), [])
}

/** A draft credit note of a set amount incl. VAT 15% — a short pay
 *  accepted, a dispute settled (billing core). It names no invoice line: one
 *  line, quantity 1, at the net that reaches exactly that gross; the tax and
 *  income account are the invoice's first line's. Refused when VAT rounding
 *  cannot reach the amount to the halala, or when it exceeds what is left of
 *  the invoice. Issued like any note (`POST /credit-notes/:id/issue`). */
export async function draftAmountCreditNote(
  tx: Tx,
  request: FastifyRequest | null,
  principal: Principal,
  invoiceRef: string,
  input: { grossHalalas: number; reason: string; description: string; descriptionAr: string },
) {
  const invoice = await loadInvoice(tx, invoiceRef, { forUpdate: true })
  assertCreditable(invoice)
  const split = creditFromGross(input.grossHalalas)
  if (!split) {
    throw new ApiError('rule_violated', 'No net amount reaches exactly that total at VAT 15%; adjust it by one halala.', {
      field: 'amountHalalas',
      messages: {
        en: 'No net amount reaches exactly that total at VAT 15%; adjust it by one halala.',
        ar: 'لا يوجد مبلغ صافٍ يبلغ هذا الإجمالي تمامًا بضريبة 15%؛ عدّله بهللة واحدة.',
      },
    })
  }
  /* Drafts count here: an amount note settles a short pay or a dispute, and
   * two settlements racing on one invoice must not both fit. */
  const committed = Math.max(
    await creditCommitments(tx, invoice.id, { drafts: true }),
    invoice.creditedHalalas + (await pendingCreditTotal(tx, invoice.id)),
  )
  const left = invoice.totalHalalas - committed
  if (input.grossHalalas > left) {
    throw new ApiError('rule_violated', `That credit is more than is left of ${invoice.code}.`, {
      field: 'amountHalalas',
      messages: { en: `That credit is more than is left of ${invoice.code}.`, ar: `هذا الإشعار أكبر من المتبقي من الفاتورة ${invoice.code}.` },
    })
  }
  const lines = await invoiceLinesOf(tx, invoice.id)
  const first = lines[0]
  const [taxId] = await inheritedLineTaxIds(tx, principal, [first?.taxId ?? null])
  const cnId = ulid()
  const [cn] = await tx
    .insert(creditNotes)
    .values({
      id: cnId,
      orgId: principal.orgId,
      branchId: invoice.branchId,
      code: await nextCode(tx, 'CN'),
      invoiceId: invoice.id,
      invoiceCode: invoice.code,
      invoiceIssuedAt: invoice.issuedAt as Date,
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      status: 'draft',
      reasonCode: 'amount_changed',
      reason: input.reason,
      subtotalHalalas: split.netHalalas,
      discountHalalas: 0,
      taxHalalas: split.vatHalalas,
      totalHalalas: input.grossHalalas,
      buyerVatNumber: invoice.buyerVatNumber,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!cn) throw notFound('Credit note')
  const cnLines = await tx
    .insert(creditNoteLines)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: invoice.branchId,
      creditNoteId: cnId,
      invoiceLineId: null,
      description: input.description,
      descriptionAr: input.descriptionAr,
      kind: first?.kind ?? 'labour',
      qty: 1,
      unitPriceHalalas: split.netHalalas,
      taxId: taxId as string,
      incomeAccountId: first?.incomeAccountId ?? null,
      sort: 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'credit_note',
    entityId: cnId,
    after: cn,
    reason: `against ${invoice.code}: ${input.reason}`,
    ...(request ? metaOf(request) : {}),
  })
  return presentCreditNote(principal, cn, sortLines(cnLines), [])
}

/** The next `INV-YYYY-NNNN` / `RCP-YYYY-NNNN` / `CN-YYYY-NNNN`, unique within the organization.
 *
 *  This used to be `count(*) + 1` over the table, under RLS — which for a
 *  branch-scoped caller counted only that branch's rows against an org-wide
 *  `(org_id, code)` unique index, so the second branch reissued the first
 *  branch's numbers and got a 409; concurrent creates raced on the same count;
 *  and the number never restarted with the year the code carries. It is now
 *  the org's `document_sequences` counter for (prefix, UTC year), advanced in
 *  this same transaction (`src/db/document-sequences.ts`). */
async function nextCode(tx: Tx, prefix: 'INV' | 'RCP' | 'CN'): Promise<string> {
  return nextDocumentCode(tx, prefix, { yearly: true })
}

/** One TLV value's ceiling: ZATCA Phase-1 gives the length a single byte. */
const ZATCA_TLV_MAX_VALUE_BYTES = 255

/** ZATCA **Phase-1** (simplified tax invoice) QR payload, base64-encoded: the
 *  five tags — 1 seller name, 2 seller VAT number, 3 timestamp (ISO-8601),
 *  4 invoice total with VAT, 5 VAT total — in that order. Phase 2 adds tags
 *  6–9 (hash, signature, public key, stamp); none of those are written here.
 *
 *  Format per field: a 1-byte tag, a 1-byte length, then the value. The length
 *  is the value's **UTF-8 byte length**, not its character count — an Arabic
 *  letter is two bytes — so a value can be at most 255 bytes.
 *
 *  A value over 255 bytes is *refused*, not truncated and not given a
 *  multi-byte length:
 *  - A long-form (BER-style 0x81/0x82) length is outside the Phase-1 format,
 *    and verification apps that read one length byte would misparse the rest
 *    of the payload — the defect this replaced wrote `len & 0xFF`, which did
 *    exactly that for any seller name past 255 bytes.
 *  - Truncating would silently change the seller's legal name on a tax
 *    document, and can split a UTF-8 sequence mid-character.
 *  Only tag 1 can realistically overflow (organizations.name is varchar(200)
 *  *characters*, up to ~400 bytes in Arabic), so it is a 422 the owner can
 *  act on. Any other tag overflowing is an internal invariant breaking (the VAT
 *  number is varchar(20), the timestamp and amounts are short), so it is a
 *  plain Error and surfaces as a 500 with a request id.
 *
 *  Tag 1 is the *seller's* name. It read `invoice.customerName` until an
 *  earlier fix — the buyer's name, in the seller's slot. A verification app
 *  trusts this payload over what the printed page says, so a wrong tag 1 is
 *  not cosmetic: it misidentifies who issued the invoice.
 *
 *  Tag 3 is `issuedAt` — the same instant stored as the row's issued_at — never
 *  a fresh clock read. Amounts are formatted from integer halalas with
 *  `(h / 100).toFixed(2)`, which is exact for any integer below 2^53. */
function zatcaQr(
  invoice: InvoiceRow,
  seller: { name: string; vatNumber: string },
  issuedAt: Date,
): string {
  const fields: [number, string][] = [
    [1, seller.name],
    [2, seller.vatNumber],
    [3, issuedAt.toISOString()],
    [4, (invoice.totalHalalas / 100).toFixed(2)],
    [5, (invoice.taxHalalas / 100).toFixed(2)],
  ]
  const parts = fields.map(([tag, value]) => {
    const bytes = Buffer.from(value, 'utf8')
    if (bytes.length > ZATCA_TLV_MAX_VALUE_BYTES) {
      if (tag === 1) {
        throw ruleViolated(
          `The organization name is ${bytes.length} bytes in UTF-8; the ZATCA QR code carries at most ${ZATCA_TLV_MAX_VALUE_BYTES}. Shorten it in organization settings before issuing invoices.`,
          'sellerName',
        )
      }
      throw new Error(`ZATCA QR tag ${tag} is ${bytes.length} bytes; the TLV length byte holds at most ${ZATCA_TLV_MAX_VALUE_BYTES}.`)
    }
    /* Safe as one byte now: the length is guaranteed ≤ 255 above. */
    return Buffer.concat([Buffer.from([tag, bytes.length]), bytes])
  })
  return Buffer.concat(parts).toString('base64')
}

/** Exported for the numbering tests (`tests/document-numbering.test.ts`). The
 *  estimate router numbers its own EST- series through the same sequence
 *  module, not through this function. */
export { nextCode }

/* ── BLK-013 pack S: accounts payable & refunds ── */

const CREDIT_NOTE_SORTS = ['code', 'issuedAt', 'totalHalalas', 'createdAt'] as const
type CreditNoteSort = (typeof CREDIT_NOTE_SORTS)[number]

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
/* ── end pack S ── */
