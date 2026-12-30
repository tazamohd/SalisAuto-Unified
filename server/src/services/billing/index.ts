/** Billing core (C3, PLAN §2 `BillingService`): the database side.
 *
 *  - `createInvoiceFromDraft` / `issueForJob`: invoices from the payer
 *    strategy's `invoicesOnRelease` (billable lines only — approved or
 *    adjusted, never rework), one or several per release (an insurer's B2B
 *    and the customer's B2C deductible).
 *  - `assertZatcaReady`: the explicit `GovAccessNotConfigured` refusal.
 *  - `recordPartnerPayment` / `allocatePayment`: money from a partner and its
 *    allocation over the partner's open cleared invoices, oldest first or as
 *    listed; never past the payment or an invoice. Each allocation is matched
 *    in the ledger against that invoice's receivable for exactly its amount.
 *  - `exposureOf` / `partnerKpis`: credit exposure and the statement figures.
 *  - `recordShortPay` / disputes.
 *
 *  Issuing an invoice or a credit note (signing, the chain, ZATCA) stays in
 *  `routes/invoices.ts`; the billing routes call it there. Every function runs
 *  inside the caller's `withTenant` transaction. */
import { and, asc, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { INVOICE_JOB_RELEASED_STATUSES } from '@salis/contract'
import type {
  BillingAllocate,
  BillingInvoiceView,
  BillingPaymentCreate,
  BillingPaymentView,
  DisputeReasonCode,
  ExposureView,
  InvoiceDisputeView,
  InvoiceDraft,
  InvoiceKind,
  PartnerBillingKpis,
  ShortPayView,
} from '@salis/contract'
import {
  billingStatusOf,
  checkExplicitAllocations,
  computeExposure,
  computeInvoiceTotals,
  defaultKind,
  kindRefusal,
  planOldestFirst,
} from '@salis/contract/rules'
import { accountPaymentOf, entryResidualsOf, lineAt, mirrorSettlementOfEntry, recordAccountPayment } from '../../accounting/account-payments'
import { customerDocumentPosting, partnerFor, receivableTarget } from '../../accounting/accounts'
import { postedEntryIdOf } from '../../accounting/posting'
import { matchLineAgainstEntries } from '../../accounting/reconcile'
import { prepareDocumentLines } from '../../accounting/taxes'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import { orgDay } from '../../db/org-timezone'
import {
  creditNotes,
  invoiceDisputes,
  invoiceLines,
  invoices,
  jobCards,
  partners,
  paymentAllocations,
  payments,
  shortPays,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound } from '../../http/errors'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { zatcaNotConfigured } from '../../gov/ports/zatca-einvoicing'
import { assertDueDate } from '../../modules/invoices/invoices.service'
import { assertTransition } from '../../writers/writers'
import type { ZatcaService } from '../../zatca/service'
import { evaluateReleaseGate, payerStrategyFor, type JobRow } from '../jobcore'
import { returnedPartLineIds } from '../jobcore/returned-parts'
import { liveLinesOfJob } from '../jobcore/versions'

type InvoiceRow = typeof invoices.$inferSelect
type PartnerRow = typeof partners.$inferSelect

/** A refusal in both languages. */
export function refuse(code: 'rule_violated' | 'conflict', en: string, ar: string, field?: string): ApiError {
  return new ApiError(code, en, { messages: { en, ar }, ...(field ? { field } : {}) })
}

/* ── ZATCA readiness ── */

/** Throws `GovAccessNotConfigured` unless this deployment can sign and the
 *  org has an active EGS unit. Read before anything is written, so a refused
 *  submit leaves the draft as it was. */
export async function assertZatcaReady(zatca: ZatcaService | undefined, tx: Tx, orgId: string): Promise<void> {
  if (!zatca || !zatca.configured) throw zatcaNotConfigured()
  if (!(await zatca.unitForSigning(tx, orgId))) throw zatcaNotConfigured()
}

/* ── views ── */

function rejectionReasons(row: InvoiceRow): { code: string | null; message: string }[] {
  if (row.zatcaStatus !== 'rejected') return []
  const messages = row.zatcaMessages as { errors?: unknown } | null
  const errors = Array.isArray(messages?.errors) ? (messages?.errors as unknown[]) : []
  return errors.map((e) => {
    if (typeof e === 'string') {
      /* The client keeps the authority's `CODE: message` lines as strings. */
      const m = /^([A-Z][A-Z0-9_-]+):\s*(.*)$/.exec(e)
      return m ? { code: m[1] as string, message: m[2] as string } : { code: null, message: e }
    }
    const o = (e ?? {}) as { code?: unknown; message?: unknown }
    return { code: typeof o.code === 'string' ? o.code : null, message: typeof o.message === 'string' ? o.message : JSON.stringify(e) }
  })
}

export function kindOf(row: Pick<InvoiceRow, 'invoiceKind' | 'buyerVatNumber'>): InvoiceKind {
  return (row.invoiceKind as InvoiceKind | null) ?? (row.buyerVatNumber ? 'b2b' : 'b2c')
}

export function billingView(row: InvoiceRow): BillingInvoiceView {
  return {
    id: row.id,
    code: row.code,
    kind: kindOf(row),
    billingStatus: billingStatusOf(row),
    rejectionReasons: rejectionReasons(row),
    status: row.status,
    zatcaStatus: row.zatcaStatus,
    customerName: row.customerName,
    dueDate: String(row.dueDate),
    totalHalalas: row.totalHalalas,
    paidHalalas: row.paidHalalas,
    creditedHalalas: row.creditedHalalas,
    balanceHalalas: row.totalHalalas - row.paidHalalas - row.creditAppliedHalalas,
    resubmitsInvoiceId: row.resubmitsInvoiceId ?? null,
  }
}

export async function loadInvoiceRow(tx: Tx, id: string, forUpdate = false): Promise<InvoiceRow> {
  const q = tx
    .select()
    .from(invoices)
    .where(and(isNull(invoices.deletedAt), sql`(${invoices.id} = ${id} or ${invoices.code} = ${id})`))
    .limit(1)
  const [row] = forUpdate ? await q.for('update') : await q
  if (!row) throw notFound('Invoice')
  return row
}

/* ── kind on a draft ── */

/** Fixes a draft's kind before it is submitted. Refused when the draft does
 *  not carry what that kind needs. */
export async function setDraftKind(tx: Tx, principal: Principal, row: InvoiceRow, kind: InvoiceKind): Promise<InvoiceRow> {
  const refusal = kindRefusal(kind, { buyerVatNumber: row.buyerVatNumber, hasBuyerAddress: Boolean(row.buyerAddress) })
  if (refusal) throw refuse('rule_violated', refusal.en, refusal.ar, refusal.field)
  if (row.invoiceKind === kind) return row
  const [after] = await tx
    .update(invoices)
    .set({ invoiceKind: kind, updatedBy: principal.userId })
    .where(and(eq(invoices.id, row.id), eq(invoices.version, row.version)))
    .returning()
  if (!after) throw refuse('conflict', 'This invoice changed since you loaded it.', 'تغيّرت هذه الفاتورة منذ تحميلها.')
  return after
}

/* ── invoices from the payer strategy ── */

async function partnerRow(tx: Tx, partnerId: string): Promise<PartnerRow> {
  const [row] = await tx
    .select()
    .from(partners)
    .where(and(eq(partners.id, partnerId), isNull(partners.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Partner')
  return row
}

function partnerAddress(p: PartnerRow) {
  if (!p.street || !p.buildingNumber || !p.district || !p.city || !p.postalCode) return null
  return {
    street: p.street,
    buildingNumber: p.buildingNumber,
    district: p.district,
    city: p.city,
    postalCode: p.postalCode,
    country: 'SA',
    additionalNumber: p.additionalNumber ?? null,
  }
}

const LINE_KIND = { part: 'part', labour: 'labour', paint: 'labour' } as const

/** `BillingService.issue(draft)`: one draft invoice from an `InvoiceDraft`.
 *  The totals are recomputed here and must equal the draft's. */
export async function createInvoiceFromDraft(
  tx: Tx,
  principal: Principal,
  args: { draft: InvoiceDraft; job: JobRow | null; meta: Partial<RequestMeta> },
): Promise<InvoiceRow> {
  const { draft, job } = args
  if (draft.lines.length === 0) {
    throw refuse('rule_violated', 'There is nothing billable on this draft.', 'لا يوجد ما يُفوتر في هذه المسودة.', 'lines')
  }
  const discount = draft.discountHalalas ?? 0
  const gross = computeInvoiceTotals(draft.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas })))
  if (!Number.isSafeInteger(discount) || discount < 0 || (discount > 0 && discount >= gross.subtotalHalalas)) {
    throw refuse('rule_violated', 'The draft’s discount must be at least zero and below its subtotal.', 'يجب أن يكون خصم المسودة صفرًا أو أكثر وأقل من إجماليها قبل الضريبة.', 'discountHalalas')
  }
  const totals = computeInvoiceTotals(draft.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas })), discount)
  if (totals.totalHalalas !== draft.totals.totalHalalas || totals.taxHalalas !== draft.totals.vatHalalas) {
    throw refuse('conflict', 'The draft’s totals do not match its lines.', 'إجماليات المسودة لا تطابق بنودها.', 'totals')
  }

  let customerId: string | null = job?.customerId ?? null
  let customerName: string = job?.customerName ?? ''
  let buyerVatNumber: string | null = null
  let buyerAddress: ReturnType<typeof partnerAddress> = null
  if (draft.payerPartnerId) {
    const partner = await partnerRow(tx, draft.payerPartnerId)
    customerId = partner.customerId
    customerName = partner.name
    buyerVatNumber = partner.vatNumber
    buyerAddress = partnerAddress(partner)
  }
  if (!customerName) throw refuse('rule_violated', 'The invoice has no payer named.', 'لا يوجد دافع لهذه الفاتورة.', 'payerPartnerId')
  const refusal = kindRefusal(draft.kind, { buyerVatNumber, hasBuyerAddress: buyerAddress !== null })
  if (refusal) throw refuse('rule_violated', refusal.en, refusal.ar, refusal.field)

  const today = await orgDay(tx, principal.orgId)
  const { dueDate } = await customerDocumentPosting(tx, principal.orgId, customerId, today, null)
  const lines = draft.lines.map((l) => ({
    description: l.description,
    descriptionAr: l.descriptionAr,
    kind: LINE_KIND[l.type],
    qty: l.qty,
    unitPriceHalalas: l.unitHalalas,
    partSku: l.partSku,
  }))
  const taxIds = await prepareDocumentLines(tx, principal, lines.map(() => ({})))
  const id = ulid()
  const [row] = await tx
    .insert(invoices)
    .values({
      id,
      orgId: principal.orgId,
      branchId: job?.branchId ?? principal.branchId,
      code: await nextDocumentCode(tx, 'INV', { yearly: true }),
      customerId,
      customerName,
      jobCardId: job?.id ?? null,
      jobCardShare: draft.share ?? null,
      vehicleId: job?.vehicleId ?? null,
      dueDate,
      status: 'draft',
      subtotalHalalas: totals.subtotalHalalas,
      taxHalalas: totals.taxHalalas,
      discountHalalas: totals.discountHalalas,
      totalHalalas: totals.totalHalalas,
      buyerVatNumber,
      buyerAddress,
      invoiceKind: draft.kind,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Invoice')
  await tx.insert(invoiceLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: row.branchId,
      invoiceId: id,
      description: line.description,
      descriptionAr: line.descriptionAr,
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      partSku: line.partSku,
      taxId: taxIds[index] as string,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'invoice', entityId: id, after: row, reason: 'billing: from release', ...args.meta })
  return row
}

/** `issueForJob(jobCardId)`: the drafts the payer strategy gives for a card
 *  whose release gate passes, each made an invoice draft. Once per card: a
 *  card that already has a live invoice is refused. */
export async function issueForJob(tx: Tx, principal: Principal, jobRef: string, meta: Partial<RequestMeta>): Promise<InvoiceRow[]> {
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${jobRef} or ${jobCards.code} = ${jobRef})`))
    .limit(1)
    .for('update')
  if (!job) throw notFound('Job card')
  const strategy = payerStrategyFor(job.payerType)
  if (!strategy) {
    throw refuse('rule_violated', `No billing rules are registered for the ${job.payerType} payer.`, `لا توجد قواعد فوترة مسجلة للدافع ${job.payerType}.`, 'payerType')
  }
  const gate = await evaluateReleaseGate(tx, principal, job, meta)
  if (!gate.canRelease) {
    const blocking = gate.checks.filter((c) => !c.ok)
    throw refuse(
      'rule_violated',
      `The card cannot be released yet: ${blocking.map((c) => c.blockingReason).join(' ')}`,
      `لا يمكن تسليم البطاقة بعد: ${blocking.map((c) => c.blockingReasonAr).join(' ')}`,
      `releaseGate.${blocking[0]?.key ?? 'unknown'}`,
    )
  }
  /* One live invoice per card (drizzle/0184): a cancelled or fully credited one
   * releases it, exactly as for an invoice typed by hand. */
  const [live] = await tx
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, job.id),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...INVOICE_JOB_RELEASED_STATUSES]),
      ),
    )
    .limit(1)
  if (live) throw refuse('conflict', 'This card has already been invoiced.', 'سبقت فوترة هذه البطاقة.', 'jobCardId')
  const drafts = await strategy.invoicesOnRelease({ tx, principal, job, meta })
  if (drafts.length === 0) {
    throw refuse('rule_violated', 'Nothing on this card is billable.', 'لا يوجد ما يُفوتر في هذه البطاقة.', 'lines')
  }
  const out: InvoiceRow[] = []
  for (const draft of drafts) out.push(await createInvoiceFromDraft(tx, principal, { draft, job, meta }))
  return out
}

/** The card's billable lines for this payer, rebuilt the way release builds
 *  them (`PayerStrategy.invoicesOnRelease` over `billableLineInputs`): the
 *  draft whose payer is the rejected invoice's customer. */
async function rebuiltDraftFor(tx: Tx, principal: Principal, rejected: InvoiceRow, meta: Partial<RequestMeta>): Promise<InvoiceDraft> {
  if (!rejected.jobCardId) {
    throw refuse('rule_violated', 'Only a job card invoice rebuilds its lines.', 'تُعاد بنود فاتورة بطاقة العمل فقط.', 'patch.rebuildLines')
  }
  const [job] = await tx.select().from(jobCards).where(eq(jobCards.id, rejected.jobCardId)).limit(1)
  const strategy = job ? payerStrategyFor(job.payerType) : null
  if (!job || !strategy) {
    throw refuse('rule_violated', 'No billing rules are registered for this card’s payer.', 'لا توجد قواعد فوترة مسجلة لدافع هذه البطاقة.', 'patch.rebuildLines')
  }
  const drafts = await strategy.invoicesOnRelease({ tx, principal, job, meta })
  const payerCustomer = async (d: InvoiceDraft) => (d.payerPartnerId ? (await partnerRow(tx, d.payerPartnerId))?.customerId ?? null : job.customerId)
  const matching: InvoiceDraft[] = []
  for (const d of drafts) if ((await payerCustomer(d)) === rejected.customerId) matching.push(d)
  /* Only this payer's own draft: a card's single draft for someone else is
   *  never borrowed. */
  const draft = matching.length === 1 ? matching[0] : undefined
  if (!draft || draft.lines.length === 0) {
    throw refuse('rule_violated', 'Nothing on this card is billable to this payer.', 'لا يوجد ما يُفوتر لهذا الدافع في هذه البطاقة.', 'patch.rebuildLines')
  }
  return draft
}

/** Whether a part billed on this card has since been returned. Takes the job
 *  card's lock, as a return does, so one cannot slip in beside the re-issue. */
async function cardHasReturnedPart(tx: Tx, jobCardId: string | null): Promise<boolean> {
  if (!jobCardId) return false
  await tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.id, jobCardId)).for('update')
  const lines = await liveLinesOfJob(tx, jobCardId)
  return (await returnedPartLineIds(tx, lines.map((l) => l.id))).size > 0
}

/** A corrected re-issue of a rejected invoice: a new draft with the patch
 *  applied, naming the rejected one. The caller voids the rejected one in the
 *  same transaction and issues this one after. Its lines are the rejected
 *  invoice's, unless a rebuild is asked for or a part on the card was returned
 *  since: copying them would bill that part again. */
export async function draftResubmission(
  tx: Tx,
  principal: Principal,
  rejected: InvoiceRow,
  patch: import('@salis/contract').BillingFixPatch,
  meta: Partial<RequestMeta>,
): Promise<InvoiceRow> {
  const old = await tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.invoiceId, rejected.id), isNull(invoiceLines.deletedAt)))
    .orderBy(asc(invoiceLines.sort))
  let lines = old.map((l) => ({
    description: l.description,
    descriptionAr: l.descriptionAr,
    kind: l.kind as 'part' | 'labour' | 'fee',
    qty: Number(l.qty),
    unitPriceHalalas: l.unitPriceHalalas,
    partSku: l.partSku,
    taxId: l.taxId,
    incomeAccountId: l.incomeAccountId,
    cannedJobId: l.cannedJobId,
  }))
  let discount = rejected.discountHalalas
  if (patch.rebuildLines || (await cardHasReturnedPart(tx, rejected.jobCardId))) {
    const draft = await rebuiltDraftFor(tx, principal, rejected, meta)
    lines = draft.lines.map((l) => ({
      description: l.description,
      descriptionAr: l.descriptionAr,
      kind: LINE_KIND[l.type],
      qty: l.qty,
      unitPriceHalalas: l.unitHalalas,
      partSku: l.partSku,
      taxId: null,
      incomeAccountId: null,
      cannedJobId: null,
    }))
    /* The payer's own discount (an insurance deductible) is computed afresh;
     * one given to the customer on the rejected invoice is kept. */
    discount = draft.discountHalalas || rejected.discountHalalas
  }
  const totals = computeInvoiceTotals(lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })), discount)
  const buyerVatNumber = patch.buyerVatNumber === undefined ? rejected.buyerVatNumber : patch.buyerVatNumber
  const buyerAddress = patch.buyerAddress === undefined ? rejected.buyerAddress : patch.buyerAddress
  const kind: InvoiceKind = patch.kind ?? kindOf(rejected)
  const refusal = kindRefusal(kind, { buyerVatNumber, hasBuyerAddress: Boolean(buyerAddress) })
  if (refusal) throw refuse('rule_violated', refusal.en, refusal.ar, `patch.${refusal.field}`)
  /* Asked here, before the rejected invoice is voided for good: issuing
   * refuses a due date already past, and the date is never moved for the user. */
  const dueDate = patch.dueDate ?? String(rejected.dueDate)
  await assertDueDate(tx, rejected.orgId, dueDate)
  const taxIds = await prepareDocumentLines(tx, principal, lines)
  const id = ulid()
  const [row] = await tx
    .insert(invoices)
    .values({
      id,
      orgId: rejected.orgId,
      branchId: rejected.branchId,
      code: await nextDocumentCode(tx, 'INV', { yearly: true }),
      customerId: rejected.customerId,
      customerName: patch.customerName ?? rejected.customerName,
      jobCardId: rejected.jobCardId,
      jobCardShare: rejected.jobCardShare,
      /* The corrected invoice still bills what the estimate approved, no more. */
      estimateId: rejected.estimateId,
      vehicleId: rejected.vehicleId,
      dueDate,
      status: 'draft',
      subtotalHalalas: totals.subtotalHalalas,
      taxHalalas: totals.taxHalalas,
      discountHalalas: totals.discountHalalas,
      totalHalalas: totals.totalHalalas,
      buyerVatNumber,
      buyerAddress,
      notes: patch.notes === undefined ? rejected.notes : patch.notes,
      invoiceKind: kind,
      resubmitsInvoiceId: rejected.id,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Invoice')
  await tx.insert(invoiceLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: rejected.orgId,
      branchId: rejected.branchId,
      invoiceId: id,
      description: line.description,
      descriptionAr: line.descriptionAr,
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      partSku: line.partSku,
      cannedJobId: line.cannedJobId,
      taxId: taxIds[index] as string,
      incomeAccountId: line.incomeAccountId,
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
    after: row,
    reason: `resubmits ${rejected.code}, rejected by ZATCA`,
    ...meta,
  })
  return row
}

/* ── payments and allocation ── */

const OPEN_STATUSES = ['unpaid', 'partial', 'overdue'] as const

/** The partner's open invoices the authority has cleared, locked. */
async function openClearedInvoices(tx: Tx, customerId: string, lock: boolean): Promise<InvoiceRow[]> {
  const q = tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.customerId, customerId),
        isNull(invoices.deletedAt),
        inArray(invoices.zatcaStatus, ['cleared', 'reported']),
        inArray(invoices.status, [...OPEN_STATUSES]),
      ),
    )
    .orderBy(asc(invoices.dueDate), asc(invoices.issuedAt), asc(invoices.id))
  return lock ? q.for('update') : q
}

/** What a partner owes for exposure: every issued invoice that is not
 *  cancelled, whatever its ZATCA status — one still awaiting clearance is
 *  owed all the same. Allocation, by contrast, settles cleared ones only. */
async function exposureInvoices(tx: Tx, customerId: string): Promise<InvoiceRow[]> {
  return tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.customerId, customerId),
        isNull(invoices.deletedAt),
        sql`${invoices.issuedAt} is not null`,
        sql`${invoices.status} <> 'cancelled'`,
      ),
    )
}

const balanceOf = (r: InvoiceRow) => r.totalHalalas - r.paidHalalas - r.creditAppliedHalalas

function requireCustomerPartner(p: PartnerRow): string {
  if (!p.customerId) {
    throw refuse('rule_violated', 'This partner is not a customer of the garage, so it has no invoices.', 'هذا الشريك ليس عميلًا للورشة، فلا فواتير له.', 'partnerId')
  }
  return p.customerId
}

/** Money received from a partner, not yet allocated: a `payments` row naming
 *  the partner and no invoice, posted Dr the method's account / Cr the
 *  partner's receivable (an on-account payment until it is allocated). */
export async function recordPartnerPayment(tx: Tx, principal: Principal, input: BillingPaymentCreate, meta: Partial<RequestMeta>): Promise<string> {
  const partner = await partnerRow(tx, input.partnerId)
  requireCustomerPartner(partner)
  const resolved = await partnerFor(tx, { orgId: principal.orgId, partnerId: partner.id })
  const paymentId = ulid()
  const paidOn = input.paidOn ?? (await orgDay(tx, principal.orgId))
  await tx.insert(payments).values({
    id: paymentId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    invoiceId: null,
    partnerId: partner.id,
    paidOn,
    method: input.method,
    reference: input.reference ?? null,
    amountHalalas: input.amountHalalas,
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await recordAccountPayment(tx, principal, {
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerRowId: partner.id,
    linePartnerId: partner.id,
    method: input.method,
    amountHalalas: input.amountHalalas,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: receivableTarget(resolved),
    posting: {
      source: 'payment',
      sourceId: paymentId,
      ref: input.reference ?? null,
      narration: `Payment received from ${partner.name}`,
      name: `Payment ${partner.name}`.slice(0, 200),
    },
    source: 'payment',
    sourceId: paymentId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'payment',
    entityId: paymentId,
    after: { partnerId: partner.id, amountHalalas: input.amountHalalas, paidOn },
    ...meta,
  })
  return paymentId
}

async function allocationsOf(tx: Tx, paymentId: string) {
  return tx
    .select({
      id: paymentAllocations.id,
      paymentId: paymentAllocations.paymentId,
      invoiceId: paymentAllocations.invoiceId,
      invoiceCode: invoices.code,
      amountHalalas: paymentAllocations.amountHalalas,
      mode: paymentAllocations.mode,
    })
    .from(paymentAllocations)
    .innerJoin(invoices, and(eq(invoices.orgId, paymentAllocations.orgId), eq(invoices.id, paymentAllocations.invoiceId)))
    .where(and(eq(paymentAllocations.paymentId, paymentId), isNull(paymentAllocations.deletedAt)))
    .orderBy(asc(paymentAllocations.createdAt), asc(paymentAllocations.id))
}

export async function paymentView(tx: Tx, paymentId: string): Promise<BillingPaymentView> {
  const [payment] = await tx.select().from(payments).where(and(eq(payments.id, paymentId), isNull(payments.deletedAt))).limit(1)
  if (!payment) throw notFound('Payment')
  const allocations = await allocationsOf(tx, payment.id)
  const allocated = allocations.reduce((s, a) => s + a.amountHalalas, 0)
  return {
    id: payment.id,
    partnerId: payment.partnerId ?? null,
    amountHalalas: payment.amountHalalas,
    allocatedHalalas: allocated,
    unallocatedHalalas: payment.amountHalalas - allocated,
    allocations: allocations.map((a) => ({ ...a, mode: a.mode as 'oldest_first' | 'explicit' | 'direct' })),
  }
}

/** `BillingService.allocate`: spreads what is left on a partner payment over
 *  the partner's open cleared invoices. Each allocation is matched in the
 *  ledger for exactly its amount and mirrored into the invoice's paid figure
 *  and status; what is not allocated stays on the payment. */
export async function allocatePayment(
  tx: Tx,
  principal: Principal,
  paymentId: string,
  body: BillingAllocate,
  meta: Partial<RequestMeta>,
): Promise<BillingPaymentView> {
  const [payment] = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.id, paymentId), isNull(payments.deletedAt)))
    .limit(1)
    .for('update')
  if (!payment) throw notFound('Payment')
  if (!payment.partnerId) {
    throw refuse('rule_violated', 'A counter payment already pays its one invoice.', 'دفعة الكاونتر مخصصة لفاتورتها أصلًا.', 'paymentId')
  }
  const allocated = (await allocationsOf(tx, payment.id)).reduce((s, a) => s + a.amountHalalas, 0)
  const available = payment.amountHalalas - allocated
  if (available <= 0) {
    throw refuse('rule_violated', 'Nothing is left on this payment to allocate.', 'لم يتبقَّ من هذه الدفعة ما يوزَّع.', 'paymentId')
  }
  const partner = await partnerRow(tx, payment.partnerId)
  const open = await openClearedInvoices(tx, requireCustomerPartner(partner), true)
  const byId = new Map(open.map((r) => [r.id, r]))

  let plan: { invoiceId: string; amountHalalas: number }[]
  if (body.mode === 'oldest_first') {
    plan = planOldestFirst(
      open.map((r) => ({
        invoiceId: r.id,
        dueDate: String(r.dueDate),
        issuedAt: r.issuedAt ? new Date(r.issuedAt).toISOString() : null,
        balanceHalalas: balanceOf(r),
      })),
      available,
    )
  } else {
    const failure = checkExplicitAllocations(body.allocations, new Map(open.map((r) => [r.id, balanceOf(r)])), available)
    if (failure) throw refuse('rule_violated', failure.en, failure.ar, failure.field)
    plan = body.allocations.map((a) => ({ invoiceId: a.invoiceId, amountHalalas: a.amountHalalas }))
  }
  if (plan.length === 0) {
    throw refuse('rule_violated', 'This payer has no open cleared invoice to allocate to.', 'لا توجد لهذا الدافع فاتورة معتمدة مفتوحة للتوزيع عليها.', 'mode')
  }

  const accountPayment = await accountPaymentOf(tx, principal.orgId, 'payment', payment.id)
  const counterpartLineId = accountPayment?.moveId ? await lineAt(tx, principal.orgId, accountPayment.moveId, 1) : null
  for (const step of plan) {
    const invoice = byId.get(step.invoiceId) as InvoiceRow
    const entryId = await postedEntryIdOf(tx, 'invoice', invoice.id)
    if (entryId && counterpartLineId) {
      const before = (await entryResidualsOf(tx, principal.orgId, [entryId])).get(entryId) ?? 0
      await matchLineAgainstEntries(tx, principal, counterpartLineId, [entryId], { capHalalas: step.amountHalalas })
      const after = (await entryResidualsOf(tx, principal.orgId, [entryId])).get(entryId) ?? 0
      const settled = before - after
      if (settled !== step.amountHalalas) {
        throw refuse(
          'conflict',
          `The ledger shows ${invoice.code} open for a different amount; reconcile it before allocating.`,
          `يُظهر الدفتر مبلغًا مفتوحًا مختلفًا للفاتورة ${invoice.code}؛ سوِّها قبل التوزيع.`,
          'allocations',
        )
      }
      await mirrorSettlementOfEntry(tx, principal, entryId, settled)
    } else {
      const paid = invoice.paidHalalas + step.amountHalalas
      const status = paid + invoice.creditAppliedHalalas >= invoice.totalHalalas ? 'paid' : 'partial'
      await tx.update(invoices).set({ paidHalalas: paid, status, updatedBy: principal.userId }).where(eq(invoices.id, invoice.id))
    }
    await tx.insert(paymentAllocations).values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: payment.branchId,
      paymentId: payment.id,
      invoiceId: invoice.id,
      amountHalalas: step.amountHalalas,
      mode: body.mode,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'payment',
    entityId: payment.id,
    after: { mode: body.mode, allocations: plan },
    ...meta,
  })
  return paymentView(tx, payment.id)
}

/* ── exposure ── */

export async function exposureOf(tx: Tx, partnerId: string, today: string): Promise<ExposureView> {
  const partner = await partnerRow(tx, partnerId)
  const open = partner.customerId ? await exposureInvoices(tx, partner.customerId) : []
  const facts = computeExposure(
    open.map((r) => ({ dueDate: String(r.dueDate), balanceHalalas: balanceOf(r) })),
    { limitHalalas: partner.creditLimitHalalas ?? null, onHold: partner.onHold },
    today,
  )
  return { partnerId: partner.id, ...facts }
}

export async function setPartnerHold(
  tx: Tx,
  principal: Principal,
  partnerId: string,
  input: { onHold: boolean; reason?: string },
  meta: Partial<RequestMeta>,
): Promise<void> {
  const before = await partnerRow(tx, partnerId)
  await tx
    .update(partners)
    .set({ onHold: input.onHold, onHoldReason: input.onHold ? (input.reason ?? null) : null, updatedBy: principal.userId })
    .where(eq(partners.id, before.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'partner',
    entityId: before.id,
    before: { onHold: before.onHold },
    after: { onHold: input.onHold },
    reason: input.reason ?? null,
    ...meta,
  })
}

/** The statement figures over the partner's cleared invoices. */
export async function partnerKpis(tx: Tx, partnerId: string): Promise<PartnerBillingKpis> {
  const partner = await partnerRow(tx, partnerId)
  if (!partner.customerId) {
    return { partnerId: partner.id, invoicedHalalas: 0, receivedHalalas: 0, shortPaidHalalas: 0, outstandingHalalas: 0 }
  }
  const [row] = await tx.execute<{ invoiced: string; received: string; short_paid: string; outstanding: string }>(sql`
    select
      coalesce(sum(i.total_halalas), 0) as invoiced,
      coalesce((select sum(a.amount_halalas) from payment_allocations a
                 join invoices x on x.org_id = a.org_id and x.id = a.invoice_id
                where x.customer_id = ${partner.customerId} and a.deleted_at is null
                  and x.zatca_status in ('cleared','reported') and x.deleted_at is null), 0) as received,
      coalesce((select sum(s.shortfall_halalas) from short_pays s
                 join invoices y on y.org_id = s.org_id and y.id = s.invoice_id
                where y.customer_id = ${partner.customerId} and s.deleted_at is null and y.deleted_at is null), 0) as short_paid,
      coalesce(sum(case when i.status in ('unpaid','partial','overdue')
                        then i.total_halalas - i.paid_halalas - i.credit_applied_halalas else 0 end), 0) as outstanding
    from invoices i
    where i.customer_id = ${partner.customerId} and i.deleted_at is null and i.zatca_status in ('cleared','reported')
  `)
  return {
    partnerId: partner.id,
    invoicedHalalas: Number(row?.invoiced ?? 0),
    receivedHalalas: Number(row?.received ?? 0),
    shortPaidHalalas: Number(row?.short_paid ?? 0),
    outstandingHalalas: Number(row?.outstanding ?? 0),
  }
}

/* ── short pays and disputes ── */

type DisputeRow = typeof invoiceDisputes.$inferSelect
type ShortPayRow = typeof shortPays.$inferSelect

export function disputeView(row: DisputeRow): InvoiceDisputeView {
  return {
    id: row.id,
    invoiceId: row.invoiceId,
    reasonCode: row.reasonCode as DisputeReasonCode,
    note: row.note,
    amountHalalas: row.amountHalalas ?? null,
    status: row.status as 'open' | 'resolved',
    outcome: (row.outcome as 'credit_note' | 'no_change' | null) ?? null,
    resolutionNote: row.resolutionNote ?? null,
    creditNoteId: row.creditNoteId ?? null,
  }
}

export function shortPayView(row: ShortPayRow): ShortPayView {
  return {
    id: row.id,
    invoiceId: row.invoiceId,
    receivedHalalas: row.receivedHalalas,
    shortfallHalalas: row.shortfallHalalas,
    resolution: row.resolution as 'accept' | 'dispute',
    reason: row.reason,
    creditNoteId: row.creditNoteId ?? null,
    disputeId: row.disputeId ?? null,
  }
}

/** Only a cleared invoice is disputed, short-paid or credited in billing. */
export function assertCleared(row: InvoiceRow): void {
  if (row.zatcaStatus !== 'cleared' && row.zatcaStatus !== 'reported') {
    throw refuse(
      'rule_violated',
      `${row.code} is not cleared by ZATCA; only a cleared invoice is corrected by a credit note.`,
      `الفاتورة ${row.code} غير معتمدة من الهيئة؛ لا تُصحَّح بإشعار دائن إلا فاتورة معتمدة.`,
      'invoiceId',
    )
  }
}

export async function createDispute(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  input: { reasonCode: DisputeReasonCode; note: string; amountHalalas?: number | null },
  meta: Partial<RequestMeta>,
): Promise<DisputeRow> {
  const [row] = await tx
    .insert(invoiceDisputes)
    .values({
      id: ulid(),
      orgId: invoice.orgId,
      branchId: invoice.branchId,
      invoiceId: invoice.id,
      reasonCode: input.reasonCode,
      note: input.note,
      amountHalalas: input.amountHalalas ?? null,
      status: 'open',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Dispute')
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'invoice_dispute', entityId: row.id, after: row, ...meta })
  return row
}

export async function loadDispute(tx: Tx, id: string, forUpdate = false): Promise<DisputeRow> {
  const q = tx.select().from(invoiceDisputes).where(and(eq(invoiceDisputes.id, id), isNull(invoiceDisputes.deletedAt))).limit(1)
  const [row] = forUpdate ? await q.for('update') : await q
  if (!row) throw notFound('Dispute')
  return row
}

export async function resolveDispute(
  tx: Tx,
  principal: Principal,
  dispute: DisputeRow,
  input: { outcome: 'credit_note' | 'no_change'; note: string; creditNoteId: string | null },
  meta: Partial<RequestMeta>,
): Promise<DisputeRow> {
  if (dispute.status !== 'open') {
    throw refuse('conflict', 'This dispute is already resolved.', 'سبق حل هذا الاعتراض.', 'status')
  }
  const [after] = await tx
    .update(invoiceDisputes)
    .set({
      status: 'resolved',
      outcome: input.outcome,
      resolutionNote: input.note,
      creditNoteId: input.creditNoteId,
      resolvedAt: new Date(),
      resolvedBy: principal.userId,
      updatedBy: principal.userId,
    })
    .where(and(eq(invoiceDisputes.id, dispute.id), eq(invoiceDisputes.version, dispute.version)))
    .returning()
  if (!after) throw refuse('conflict', 'This dispute changed since you loaded it.', 'تغيّر هذا الاعتراض منذ تحميله.')
  await writeAudit(tx, { actor: principal, action: 'update', entity: 'invoice_dispute', entityId: after.id, before: dispute, after, ...meta })
  return after
}

export async function recordShortPay(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  input: { receivedHalalas: number; shortfallHalalas: number; reason: string; resolution: 'accept' | 'dispute'; creditNoteId: string | null; disputeId: string | null },
  meta: Partial<RequestMeta>,
): Promise<ShortPayRow> {
  const [row] = await tx
    .insert(shortPays)
    .values({
      id: ulid(),
      orgId: invoice.orgId,
      branchId: invoice.branchId,
      invoiceId: invoice.id,
      receivedHalalas: input.receivedHalalas,
      shortfallHalalas: input.shortfallHalalas,
      reason: input.reason,
      resolution: input.resolution,
      creditNoteId: input.creditNoteId,
      disputeId: input.disputeId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Short pay')
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'short_pay', entityId: row.id, after: row, ...meta })
  return row
}

/* ── corrections in flight ── */

/** Voids a rejected invoice so its correction can be issued as a new one. The
 *  rejected document's chain position is spent and its signature is
 *  immutable: nothing on it is edited but its status. */
export async function voidRejectedInvoice(
  tx: Tx,
  principal: Principal,
  rejected: InvoiceRow,
  reason: string,
  meta: Partial<RequestMeta>,
): Promise<void> {
  assertTransition('invoice', rejected.status, 'cancelled')
  const [voided] = await tx
    .update(invoices)
    .set({ status: 'cancelled', updatedBy: principal.userId })
    .where(and(eq(invoices.id, rejected.id), eq(invoices.version, rejected.version)))
    .returning({ id: invoices.id })
  if (!voided) throw refuse('conflict', 'This invoice changed since you loaded it.', 'تغيّرت هذه الفاتورة منذ تحميلها.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'invoice',
    entityId: rejected.id,
    before: { status: rejected.status, zatcaStatus: rejected.zatcaStatus },
    after: { status: 'cancelled' },
    reason: `fix and resubmit: ${reason}`,
    ...meta,
  })
}

/** Withdraws a drafted note whose issue was refused, so a failed correction
 *  leaves nothing behind. */
export async function cancelDraftedNote(tx: Tx, principal: Principal, creditNoteId: string): Promise<void> {
  await tx
    .update(creditNotes)
    .set({ status: 'cancelled', updatedBy: principal.userId })
    .where(and(eq(creditNotes.id, creditNoteId), eq(creditNotes.status, 'draft')))
}

export async function listDisputes(tx: Tx, invoiceId: string): Promise<DisputeRow[]> {
  return tx
    .select()
    .from(invoiceDisputes)
    .where(and(eq(invoiceDisputes.invoiceId, invoiceId), isNull(invoiceDisputes.deletedAt)))
    .orderBy(asc(invoiceDisputes.createdAt), asc(invoiceDisputes.id))
}

/** The reason a note that settles a dispute carries; it names the dispute, so
 *  `disputeIsSettling` can find the note while it is still being issued. */
export const disputeNoteReason = (disputeId: string, note: string) => `Dispute ${disputeId} settled: ${note}`

/** Whether a note settling this dispute is already drafted or issued. */
export async function disputeIsSettling(tx: Tx, dispute: DisputeRow): Promise<boolean> {
  const [settling] = await tx
    .select({ id: creditNotes.id })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.invoiceId, dispute.invoiceId),
        inArray(creditNotes.status, ['draft', 'issued']),
        sql`coalesce(${creditNotes.zatcaStatus}, '') <> 'rejected'`,
        sql`${creditNotes.reason} like ${`Dispute ${dispute.id} %`}`,
      ),
    )
    .limit(1)
  return Boolean(settling)
}

/** The card's draft invoices that can go to ZATCA now, each with its kind
 *  fixed. None when ZATCA is not configured for the tenant: they stay drafts
 *  and nothing is pretended. A draft whose kind is refused (a missing buyer
 *  field) is reported to `onRefused` and left for the desk. */
export async function submittableDraftsOf(
  tx: Tx,
  principal: Principal,
  jobCardId: string,
  zatca: ZatcaService | undefined,
  onRefused: (invoiceId: string, cause: unknown) => void,
): Promise<{ id: string; kind: InvoiceKind }[]> {
  try {
    await assertZatcaReady(zatca, tx, principal.orgId)
  } catch (cause) {
    if (cause instanceof GovAccessNotConfigured) return []
    throw cause
  }
  const rows = await tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        eq(invoices.status, 'draft'),
        isNull(invoices.zatcaStatus),
        isNull(invoices.deletedAt),
      ),
    )
    .orderBy(asc(invoices.createdAt), asc(invoices.id))
  const ready: { id: string; kind: InvoiceKind }[] = []
  for (const row of rows) {
    const kind = (row.invoiceKind as InvoiceKind | null) ?? defaultKind(row.buyerVatNumber)
    try {
      await tx.transaction((sp) => setDraftKind(sp as unknown as Tx, principal, row, kind))
      ready.push({ id: row.id, kind })
    } catch (cause) {
      onRefused(row.id, cause)
    }
  }
  return ready
}
