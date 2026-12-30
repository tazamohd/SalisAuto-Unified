/** ZATCA Phase 2 at runtime: the org's EGS unit, turning an invoice or a
 *  credit note into a signed chained document, and getting that document
 *  cleared or reported through a durable queue.
 *
 *  THE QUEUE (`zatca_submissions`). Every signed document gets one row, in
 *  the same transaction that signs and chains it — so a document can never be
 *  issued without a record that it must reach the authority. Submitting is
 *  then done *outside* any transaction: a row is leased (its
 *  `next_attempt_at` pushed past the HTTP timeout, and `attempts` bumped) in a
 *  short transaction, the Fatoora call is made with no lock held, and the
 *  answer is applied in a second short transaction. Two workers cannot send
 *  the same document at once (the lease is a compare-and-set on
 *  `next_attempt_at`), a crashed worker's lease simply expires, and the chain
 *  head is never locked across a network call.
 *
 *  WHO DRIVES IT.
 *   - Clearance (standard, B2B) is synchronous: the issue route submits right
 *     after its transaction commits and answers with the outcome. If the
 *     authority is unreachable the invoice stays `pending_clearance` and the
 *     queue retries it — it is still not shareable and takes no payment.
 *   - Reporting (simplified, B2C) is scheduled immediately and runs in the
 *     background; the 24-hour deadline is on the row.
 *   - Retries run on an in-process per-org timer (`schedule`), and
 *     `jobs/zatca-drain.ts` drains every org's due rows shortly after start
 *     and every five minutes, which is what survives a restart.
 *     `scripts/zatca-drain.ts` runs the same pass by hand.
 *
 *  Every state change on a document is audited with `source: 'job'` when the
 *  queue makes it. */
import { randomUUID } from 'node:crypto'
import { and, asc, eq, lte, ne, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import { alreadyPosted, postJournalEntry } from '../accounting/posting'
import { customerDocumentPosting, documentReceivable, partnerIdFor } from '../accounting/accounts'
import { debitNoteLinesForPosting, documentIncomeLines, invoiceLinesForPosting } from '../accounting/document-postings'
import { applyCreditNoteEffects, applyDebitReversalEffects } from '../accounting/credit-effects'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import {
  creditNoteLines,
  creditNotes,
  debitNoteLines,
  debitNotes,
  invoiceLines,
  invoices,
  zatcaEgsUnits,
  zatcaSubmissions,
} from '../db/schema'
import { orgDay } from '../db/org-timezone'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { zatcaBaseUrl, type IntegrationConfig } from '../integrations/config'
import { assertTransition } from '../writers/writers'
import { createFatooraClient, type CsidCredentials, type FatooraClient, type FatooraResult } from './fatoora'
import { certificateFromToken, parseKek, privateKeyFrom, unseal } from './keys'
import type { ZatcaDocument, ZatcaProfile, ZatcaSeller } from './ubl'
import { signDocument, type EgsSigner, type SignedDocument } from './xades'

export type EgsUnitRow = typeof zatcaEgsUnits.$inferSelect
type InvoiceRow = typeof invoices.$inferSelect
type CreditNoteRow = typeof creditNotes.$inferSelect
type DebitNoteRow = typeof debitNotes.$inferSelect

/** The documents the queue submits. */
export type ZatcaDocumentType = 'invoice' | 'credit_note' | 'debit_note'

/** A debit note's receivable: Dr receivables for the total, Cr revenue for
 *  the net and Cr VAT payable for the tax — the invoice's own posting, for
 *  the additional charge. Dated on the workshop's day of the note's tax
 *  point. */
export async function postDebitNote(tx: Tx, principal: Principal, note: DebitNoteRow): Promise<void> {
  const issuedOn = await orgDay(tx, note.orgId, note.issuedAt ? new Date(note.issuedAt) : undefined)
  /* F1-05: the additional charge sits on the same receivable as the invoice
   * it adjusts (so the corporate customer's balance stays on one account);
   * a note with no posted invoice behind it follows the partner's kind. */
  const partnerId = await partnerIdFor(tx, { orgId: note.orgId, customerId: note.customerId })
  const receivable =
    (note.invoiceId ? await settledReceivableOrNull(tx, note.orgId, note.invoiceId) : null) ??
    (await customerDocumentPosting(tx, note.orgId, note.customerId, issuedOn, null)).receivable
  await postJournalEntry(tx, principal, {
    journal: 'INV',
    entryDate: issuedOn,
    ref: note.code,
    narration: `Debit note ${note.code} against ${note.invoiceCode}`,
    source: 'debit_note',
    sourceId: note.id,
    /* F1-04: a debit note is a further customer invoice (Odoo's `out_invoice`).
     * It has no payment terms of its own, so it falls due on its tax point, as
     * an Odoo invoice with no payment term does. */
    moveType: 'out_invoice',
    partnerId,
    invoiceDate: issuedOn,
    invoiceDateDue: issuedOn,
    lines: [
      {
        ...receivable,
        debitHalalas: note.totalHalalas,
        partnerId,
        name: `Debit note ${note.code}`,
        dateMaturity: issuedOn,
      },
      ...(await documentIncomeLines(tx, principal, {
        side: 'invoice',
        lines: await debitNoteLinesForPosting(tx, note.orgId, note.id),
        subtotalHalalas: note.subtotalHalalas,
        discountHalalas: note.discountHalalas,
        taxHalalas: note.taxHalalas,
        offset: 1,
        fallbackName: `Debit note ${note.code}`,
      })),
    ],
  })
}

/** The receivable account an invoice's posted entry debited, or null. */
async function settledReceivableOrNull(tx: Tx, orgId: string, invoiceId: string): Promise<{ accountId: string } | null> {
  const target = await documentReceivable(tx, orgId, 'invoice', invoiceId)
  return 'accountId' in target ? target : null
}

/** The actor the queue writes as. Not a user: a fixed id that reads as the
 *  ZATCA job in the audit log. */
export const ZATCA_JOB_USER_ID = '01ZATCAQUEUE00000000000000'

const REPORTING_WINDOW_MS = 24 * 60 * 60 * 1000
const LEASE_MS_EXTRA = 30_000
const MAX_BACKOFF_MS = 60 * 60 * 1000

export class ZatcaUnavailable extends Error {
  constructor(readonly requires: readonly string[]) {
    super(
      requires.length > 0
        ? `ZATCA Phase 2 is not configured in this deployment (missing: ${requires.join(', ')}).`
        : 'ZATCA Phase 2 is switched off in this deployment (ZATCA_MODE=off).',
    )
    this.name = 'ZatcaUnavailable'
  }
}

export function sellerOf(unit: EgsUnitRow): ZatcaSeller {
  return {
    name: unit.sellerName,
    vatNumber: unit.vatNumber,
    crNumber: unit.crNumber,
    address: {
      street: unit.street,
      buildingNumber: unit.buildingNumber,
      district: unit.district,
      city: unit.city,
      postalCode: unit.postalCode,
      country: 'SA',
      additionalNumber: unit.additionalNumber,
    },
  }
}

/** A buyer VAT number makes a document standard (B2B, cleared); without one
 *  it is simplified (B2C, reported). Design §5.1. */
export function profileFor(buyerVatNumber: string | null | undefined): ZatcaProfile {
  return buyerVatNumber ? 'standard' : 'simplified'
}

/** The org's active unit. `orgId` is the *document's* org, never the
 *  caller's: a platform-scoped superadmin issuing another org's invoice must
 *  sign with that org's CSID and seller identity, as `lockChain` extends that
 *  org's chain. For every staff scope RLS pins it to `app_org()` anyway. */
export async function activeUnit(tx: Tx, orgId: string): Promise<EgsUnitRow | null> {
  const [unit] = await tx
    .select()
    .from(zatcaEgsUnits)
    .where(and(eq(zatcaEgsUnits.status, 'active'), eq(zatcaEgsUnits.orgId, orgId)))
    .limit(1)
  return unit ?? null
}

export async function liveUnit(tx: Tx): Promise<EgsUnitRow | null> {
  const [unit] = await tx
    .select()
    .from(zatcaEgsUnits)
    .where(and(ne(zatcaEgsUnits.status, 'revoked'), sql`${zatcaEgsUnits.orgId} = app_org()`))
    .limit(1)
  return unit ?? null
}

export interface InvoiceChainPosition {
  icv: number
  pih: string
  uuid: string
  issuedAt: Date
}

type InvoiceLineRow = typeof invoiceLines.$inferSelect

export function invoiceDocument(
  invoice: InvoiceRow,
  lines: readonly InvoiceLineRow[],
  unit: EgsUnitRow,
  at: InvoiceChainPosition,
): ZatcaDocument {
  /* The invoice kind decides the profile (billing core, drizzle/0229); a
   * draft that has none follows its buyer VAT number, as before. */
  const profile: ZatcaProfile = invoice.invoiceKind === 'b2b' ? 'standard' : invoice.invoiceKind === 'b2c' ? 'simplified' : profileFor(invoice.buyerVatNumber)
  return {
    kind: 'invoice',
    profile,
    code: invoice.code,
    uuid: at.uuid,
    issuedAt: at.issuedAt,
    icv: at.icv,
    pih: at.pih,
    seller: sellerOf(unit),
    buyer: {
      name: invoice.customerName,
      vatNumber: invoice.buyerVatNumber ?? null,
      address: invoice.buyerAddress ?? null,
    },
    lines: lines.map((line) => ({
      name: line.description,
      qty: Number(line.qty),
      unitPriceHalalas: line.unitPriceHalalas,
    })),
    header: {
      subtotalHalalas: invoice.subtotalHalalas,
      discountHalalas: invoice.discountHalalas,
      taxHalalas: invoice.taxHalalas,
      totalHalalas: invoice.totalHalalas,
    },
  }
}

type CreditNoteLineRow = typeof creditNoteLines.$inferSelect

export function creditNoteDocument(
  note: Pick<CreditNoteRow, 'code' | 'reason' | 'invoiceCode' | 'invoiceIssuedAt' | 'debitNoteCode' | 'debitNoteIssuedAt'> & {
    subtotalHalalas: number
    discountHalalas: number
    taxHalalas: number
    totalHalalas: number
  },
  lines: readonly CreditNoteLineRow[],
  invoice: InvoiceRow,
  unit: EgsUnitRow,
  at: InvoiceChainPosition,
): ZatcaDocument {
  return {
    kind: 'credit',
    /* A credit note takes the profile of the invoice it corrects. */
    profile: (invoice.zatcaProfile as ZatcaProfile | null) ?? profileFor(invoice.buyerVatNumber),
    code: note.code,
    uuid: at.uuid,
    issuedAt: at.issuedAt,
    icv: at.icv,
    pih: at.pih,
    seller: sellerOf(unit),
    buyer: {
      name: invoice.customerName,
      vatNumber: invoice.buyerVatNumber ?? null,
      address: invoice.buyerAddress ?? null,
    },
    lines: lines.map((line) => ({ name: line.description, qty: Number(line.qty), unitPriceHalalas: line.unitPriceHalalas })),
    header: {
      subtotalHalalas: note.subtotalHalalas,
      discountHalalas: note.discountHalalas,
      taxHalalas: note.taxHalalas,
      totalHalalas: note.totalHalalas,
    },
    /* BG-3 names the document corrected: the invoice, or — for a note that
     * reverses a debit note — the debit note. */
    billingReference: {
      code: (note.invoiceCode ?? note.debitNoteCode) as string,
      issuedAt: note.invoiceIssuedAt ?? note.debitNoteIssuedAt,
    },
    reason: note.reason,
    paymentMeansCode: '10',
  }
}

type DebitNoteLineRow = typeof debitNoteLines.$inferSelect

export function debitNoteDocument(
  note: Pick<DebitNoteRow, 'code' | 'reason' | 'invoiceCode' | 'invoiceIssuedAt'> & {
    subtotalHalalas: number
    discountHalalas: number
    taxHalalas: number
    totalHalalas: number
  },
  lines: readonly DebitNoteLineRow[],
  invoice: InvoiceRow,
  unit: EgsUnitRow,
  at: InvoiceChainPosition,
): ZatcaDocument {
  return {
    kind: 'debit',
    /* A debit note takes the profile of the invoice it adds to. */
    profile: (invoice.zatcaProfile as ZatcaProfile | null) ?? profileFor(invoice.buyerVatNumber),
    code: note.code,
    uuid: at.uuid,
    issuedAt: at.issuedAt,
    icv: at.icv,
    pih: at.pih,
    seller: sellerOf(unit),
    buyer: {
      name: invoice.customerName,
      vatNumber: invoice.buyerVatNumber ?? null,
      address: invoice.buyerAddress ?? null,
    },
    lines: lines.map((line) => ({ name: line.description, qty: Number(line.qty), unitPriceHalalas: line.unitPriceHalalas })),
    header: {
      subtotalHalalas: note.subtotalHalalas,
      discountHalalas: note.discountHalalas,
      taxHalalas: note.taxHalalas,
      totalHalalas: note.totalHalalas,
    },
    billingReference: { code: note.invoiceCode, issuedAt: note.invoiceIssuedAt },
    reason: note.reason,
    paymentMeansCode: '10',
  }
}

export interface ProcessResult {
  submissionId: string
  outcome: FatooraResult['outcome'] | 'not_due' | 'skipped'
  status: string
  errors: string[]
}

/** The ZATCA runtime for one process. */
export class ZatcaService {
  readonly client: FatooraClient | null
  readonly #kek: Buffer | null
  readonly #timers = new Map<string, { timer: NodeJS.Timeout; at: number }>()
  #closed = false

  constructor(
    readonly config: IntegrationConfig,
    private readonly db: Database,
    private readonly log: FastifyBaseLogger | null,
    client?: FatooraClient,
  ) {
    this.#kek = config.zatcaConfigured ? parseKek(config.ZATCA_KEY_ENCRYPTION_KEY) : null
    this.client =
      client ??
      (config.zatcaConfigured
        ? createFatooraClient({ baseUrl: zatcaBaseUrl(config), timeoutMs: config.ZATCA_HTTP_TIMEOUT_MS })
        : null)
  }

  get configured(): boolean {
    return this.#kek !== null && this.client !== null
  }

  /** Throws `ZatcaUnavailable` unless onboarding and signing can run. */
  require(): { kek: Buffer; client: FatooraClient } {
    if (!this.#kek || !this.client) throw new ZatcaUnavailable(this.config.zatcaMissing)
    return { kek: this.#kek, client: this.client }
  }

  /** The environment an EGS unit onboarded now belongs to. */
  get environment(): 'mock' | 'sandbox' | 'simulation' | 'production' {
    const mode = this.config.ZATCA_MODE
    if (mode === 'off') throw new ZatcaUnavailable([])
    return mode
  }

  signerFor(unit: EgsUnitRow, certificate: 'production' | 'compliance' = 'production'): EgsSigner {
    const { kek } = this.require()
    const token = certificate === 'production' ? unit.productionToken : unit.complianceToken
    if (!token) throw new Error(`ZATCA: the unit has no ${certificate} CSID`)
    return {
      privateKey: privateKeyFrom(unseal(kek, unit.orgId, 'egs-private-key', unit.privateKeySealed)),
      certificate: certificateFromToken(token),
    }
  }

  credentialsFor(unit: EgsUnitRow, which: 'production' | 'compliance'): CsidCredentials {
    const { kek } = this.require()
    const token = which === 'production' ? unit.productionToken : unit.complianceToken
    const sealed = which === 'production' ? unit.productionSecretSealed : unit.complianceSecretSealed
    if (!token || !sealed) throw new Error(`ZATCA: the unit has no ${which} CSID`)
    return { token, secret: unseal(kek, unit.orgId, which === 'production' ? 'production-secret' : 'compliance-secret', sealed) }
  }

  /** The document org's active unit, when this deployment can sign for it. */
  async unitForSigning(tx: Tx, orgId: string): Promise<EgsUnitRow | null> {
    if (!this.configured) return null
    return activeUnit(tx, orgId)
  }

  sign(doc: ZatcaDocument, unit: EgsUnitRow): SignedDocument {
    return signDocument(doc, this.signerFor(unit))
  }

  /** A fresh chain position for a document being signed now. */
  static position(args: { icv: number; pih: string; issuedAt: Date }): InvoiceChainPosition {
    return { ...args, uuid: randomUUID() }
  }

  /** Records that a signed document must reach the authority. Same
   *  transaction as the signing. */
  async enqueue(
    tx: Tx,
    args: {
      orgId: string
      documentType: ZatcaDocumentType
      documentId: string
      /** The unit that signed it — the CSID it is submitted under. */
      egsUnitId: string
      profile: ZatcaProfile
      issuedAt: Date
    },
  ): Promise<string> {
    const id = ulid()
    await tx.insert(zatcaSubmissions).values({
      id,
      orgId: args.orgId,
      documentType: args.documentType,
      documentId: args.documentId,
      egsUnitId: args.egsUnitId,
      mode: args.profile === 'standard' ? 'clearance' : 'reporting',
      status: 'pending',
      deadlineAt: new Date(args.issuedAt.getTime() + REPORTING_WINDOW_MS),
    })
    return id
  }

  /** Leases, submits and applies one submission. Safe to call concurrently
   *  and repeatedly: a row that is not due, not pending or already leased is
   *  skipped. */
  async process(orgId: string, submissionId: string): Promise<ProcessResult> {
    const { client } = this.require()
    const principal = systemPrincipal(orgId, ZATCA_JOB_USER_ID)
    const leaseMs = this.config.ZATCA_HTTP_TIMEOUT_MS * 2 + LEASE_MS_EXTRA

    const leased = await withTenant(this.db, principal, async (tx) => {
      const [row] = await tx
        .update(zatcaSubmissions)
        .set({
          attempts: sql`${zatcaSubmissions.attempts} + 1`,
          nextAttemptAt: sql`now() + make_interval(secs => ${leaseMs / 1000})`,
        })
        .where(
          and(
            eq(zatcaSubmissions.id, submissionId),
            eq(zatcaSubmissions.status, 'pending'),
            lte(zatcaSubmissions.nextAttemptAt, sql`now()`),
          ),
        )
        .returning()
      if (!row) return null
      const doc = await loadDocument(tx, row.documentType as ZatcaDocumentType, row.documentId)
      /* The unit that signed the document, even if it has since been
       * revoked and another onboarded: the XML carries its certificate, so
       * only its CSID can submit it. */
      const [unit] = await tx.select().from(zatcaEgsUnits).where(eq(zatcaEgsUnits.id, row.egsUnitId)).limit(1)
      if (!doc || !unit || !doc.signedXml || !doc.hashSelf || !doc.zatcaUuid) {
        return { row, doc: null, creds: null }
      }
      return {
        row,
        doc: { xml: doc.signedXml, invoiceHash: doc.hashSelf, uuid: doc.zatcaUuid },
        creds: this.credentialsFor(unit, 'production'),
      }
    })

    if (!leased) return { submissionId, outcome: 'not_due', status: 'not due', errors: [] }
    if (!leased.doc || !leased.creds) {
      await this.#applyRetry(principal, leased.row.id, leased.row.attempts, null, [
        'the signing EGS unit or the signed document is missing',
      ])
      return { submissionId, outcome: 'retry', status: 'unavailable', errors: ['the signing EGS unit is missing'] }
    }

    let mode = leased.row.mode as 'clearance' | 'reporting'
    let result = mode === 'clearance' ? await client.clearance(leased.creds, leased.doc) : await client.reporting(leased.creds, leased.doc)
    if (result.outcome === 'clearance_off') {
      mode = 'reporting'
      result = await client.reporting(leased.creds, leased.doc)
    }

    if (result.outcome === 'accepted' || result.outcome === 'rejected') {
      await withTenant(this.db, principal, (tx) => this.#applyFinal(tx, principal, leased.row.id, mode, result))
    } else {
      await this.#applyRetry(principal, leased.row.id, leased.row.attempts, result.httpStatus, result.errors)
      this.schedule(orgId, backoffMs(leased.row.attempts))
    }
    this.log?.info(
      { zatca: { submissionId, mode, outcome: result.outcome, httpStatus: result.httpStatus } },
      'zatca submission',
    )
    return { submissionId, outcome: result.outcome, status: result.status, errors: result.errors }
  }

  async #applyRetry(
    principal: Principal,
    submissionId: string,
    attempts: number,
    httpStatus: number | null,
    errors: string[],
  ): Promise<void> {
    await withTenant(this.db, principal, async (tx) => {
      await tx
        .update(zatcaSubmissions)
        .set({
          nextAttemptAt: new Date(Date.now() + backoffMs(attempts)),
          lastHttpStatus: httpStatus,
          lastError: errors.join('; ').slice(0, 2000) || 'unknown error',
        })
        .where(and(eq(zatcaSubmissions.id, submissionId), eq(zatcaSubmissions.status, 'pending')))
    })
  }

  async #applyFinal(
    tx: Tx,
    principal: Principal,
    submissionId: string,
    mode: 'clearance' | 'reporting',
    result: FatooraResult,
  ): Promise<void> {
    const [row] = await tx
      .select()
      .from(zatcaSubmissions)
      .where(eq(zatcaSubmissions.id, submissionId))
      .for('update')
    if (!row || row.status !== 'pending') return
    const accepted = result.outcome === 'accepted'
    const settled = accepted ? 'done' : 'rejected'
    assertTransition('zatcaSubmission', row.status, settled)
    const zatcaNext = accepted ? (mode === 'clearance' ? 'cleared' : 'reported') : 'rejected'
    const messages = { status: result.status, warnings: result.warnings, errors: result.errors }

    await tx
      .update(zatcaSubmissions)
      .set({
        status: settled,
        mode,
        lastHttpStatus: result.httpStatus,
        lastError: accepted ? null : result.errors.join('; ').slice(0, 2000),
        response: messages,
      })
      .where(eq(zatcaSubmissions.id, submissionId))

    const settledAt = new Date()
    if (row.documentType === 'invoice') {
      const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, row.documentId)).for('update')
      if (!invoice) return
      assertTransition('invoiceZatca', String(invoice.zatcaStatus), zatcaNext)
      let status = invoice.status
      if (invoice.status === 'pending_clearance') {
        status = accepted ? 'unpaid' : 'rejected'
        assertTransition('invoice', invoice.status, status)
      }
      const [after] = await tx
        .update(invoices)
        .set({
          zatcaStatus: zatcaNext,
          status,
          clearedXml: accepted && result.clearedXml ? result.clearedXml : invoice.clearedXml,
          zatcaMessages: messages,
          zatcaSettledAt: settledAt,
          updatedBy: principal.userId,
        })
        .where(eq(invoices.id, invoice.id))
        .returning()
      /* A standard invoice becomes a receivable when it is cleared — not
       * before (design §8.2). */
      if (accepted && invoice.status === 'pending_clearance' && !(await alreadyPosted(tx, 'invoice', invoice.id))) {
        /* On the invoice's branch (branch reports would otherwise lose B2B
         * revenue) and dated at its tax point, as a B2C invoice's is. */
        const issuedOn = invoice.issuedAt ? new Date(invoice.issuedAt) : settledAt
        const invoiceDate = await orgDay(tx, invoice.orgId, issuedOn)
        /* F1-05: as on issue — the invoice's own due date, the partner's kind and receivable. */
        const counterparty = await customerDocumentPosting(
          tx,
          invoice.orgId,
          invoice.customerId,
          invoiceDate,
          invoice.dueDate,
        )
        await postJournalEntry(tx, { ...principal, branchId: invoice.branchId }, {
          journal: 'INV',
          entryDate: invoiceDate,
          ref: invoice.code,
          narration: `Invoice ${invoice.code} cleared by ZATCA, issued to ${invoice.customerName}`,
          source: 'invoice',
          sourceId: invoice.id,
          moveType: 'out_invoice',
          partnerId: counterparty.partnerId,
          invoiceDate,
          invoiceDateDue: counterparty.dueDate,
          lines: [
            {
              ...counterparty.receivable,
              debitHalalas: invoice.totalHalalas,
              partnerId: counterparty.partnerId,
              name: `Invoice ${invoice.code}`,
              dateMaturity: counterparty.dueDate,
            },
            ...(await documentIncomeLines(tx, principal, {
              side: 'invoice',
              lines: await invoiceLinesForPosting(tx, invoice.orgId, invoice.id),
              subtotalHalalas: invoice.subtotalHalalas,
              discountHalalas: invoice.discountHalalas,
              taxHalalas: invoice.taxHalalas,
              offset: 1,
              fallbackName: `Invoice ${invoice.code}`,
            })),
          ],
        })
      }
      await writeAudit(tx, {
        actor: { ...principal, orgId: invoice.orgId, branchId: invoice.branchId },
        action: 'transition',
        entity: 'invoice',
        entityId: invoice.id,
        before: { status: invoice.status, zatcaStatus: invoice.zatcaStatus },
        after: { status: after?.status, zatcaStatus: zatcaNext, zatca: messages },
        reason: `ZATCA ${mode}: ${result.status}`,
        source: 'job',
      })
      /* C6: once the policyholder's deductible invoice is cleared or
       * reported, the deductible the desk already took is allocated to it.
       * In a savepoint, so a refused allocation never undoes the settlement;
       * the payment then stays unallocated for finance. Loaded lazily: the
       * insurance service imports billing, which imports this module. */
      if (accepted && invoice.jobCardId) {
        const jobCardId = invoice.jobCardId
        const { allocateDeductiblePayment } = await import('../services/insurance/claims')
        await tx
          .transaction((sp) => allocateDeductiblePayment(sp as unknown as Tx, { ...principal, orgId: invoice.orgId, branchId: invoice.branchId }, jobCardId, {}))
          .catch((cause: unknown) => this.log?.warn({ err: cause, invoiceId: invoice.id }, 'deductible allocation after ZATCA settlement refused'))
      }
    } else if (row.documentType === 'debit_note') {
      const [note] = await tx.select().from(debitNotes).where(eq(debitNotes.id, row.documentId)).for('update')
      if (!note) return
      assertTransition('invoiceZatca', String(note.zatcaStatus), zatcaNext)
      await tx
        .update(debitNotes)
        .set({
          zatcaStatus: zatcaNext,
          clearedXml: accepted && result.clearedXml ? result.clearedXml : note.clearedXml,
          zatcaMessages: messages,
          zatcaSettledAt: settledAt,
          updatedBy: principal.userId,
        })
        .where(eq(debitNotes.id, note.id))
      /* A standard debit note becomes a receivable when it is cleared, as a
       * standard invoice does; a simplified one was posted at issue. */
      if (accepted && note.zatcaProfile === 'standard' && !(await alreadyPosted(tx, 'debit_note', note.id))) {
        await postDebitNote(tx, { ...principal, branchId: note.branchId }, note)
      }
      await writeAudit(tx, {
        actor: { ...principal, orgId: note.orgId, branchId: note.branchId },
        action: 'transition',
        entity: 'debit_note',
        entityId: note.id,
        before: { zatcaStatus: note.zatcaStatus },
        after: { zatcaStatus: zatcaNext, zatca: messages },
        reason: `ZATCA ${mode}: ${result.status}`,
        source: 'job',
      })
    } else {
      /* Lock order, as every credit-note path takes it: the document the
       * note corrects (its invoice, or for a reversal its debit note) first,
       * then the note (`db/document-sequences.ts`). The reference is read
       * unlocked — it is frozen once the note is issued (`drizzle/0051`). */
      const [ref] = await tx
        .select({ invoiceId: creditNotes.invoiceId, debitNoteId: creditNotes.debitNoteId })
        .from(creditNotes)
        .where(eq(creditNotes.id, row.documentId))
      if (!ref) return
      /* The document the note corrects is locked first, then the note — as
       * the issue and refund routes take them. */
      const [invoice] = ref.invoiceId
        ? await tx.select().from(invoices).where(eq(invoices.id, ref.invoiceId)).for('update')
        : [undefined]
      const [debitNote] = ref.debitNoteId
        ? await tx.select().from(debitNotes).where(eq(debitNotes.id, ref.debitNoteId)).for('update')
        : [undefined]
      const [note] = await tx.select().from(creditNotes).where(eq(creditNotes.id, row.documentId)).for('update')
      if (!note || (!invoice && !debitNote)) return
      assertTransition('invoiceZatca', String(note.zatcaStatus), zatcaNext)
      /* A standard note's effects wait for this moment: accepted, it now
       * reduces what it corrects and reverses the posting (idempotent — a
       * note applied at issue is already posted and is skipped); rejected, it
       * never does. Applied BEFORE the status moves: `credit_notes_issued_split`
       * admits a 0/0 split only while the note is pending or rejected. */
      if (accepted && invoice) {
        await applyCreditNoteEffects(tx, { ...principal, branchId: invoice.branchId }, { invoice, note, source: 'job' })
      }
      if (accepted && debitNote) {
        await applyDebitReversalEffects(tx, { ...principal, branchId: debitNote.branchId }, {
          debitNote,
          note,
          source: 'job',
        })
      }
      await tx
        .update(creditNotes)
        .set({
          zatcaStatus: zatcaNext,
          clearedXml: accepted && result.clearedXml ? result.clearedXml : note.clearedXml,
          zatcaMessages: messages,
          zatcaSettledAt: settledAt,
          updatedBy: principal.userId,
        })
        .where(eq(creditNotes.id, note.id))
      await writeAudit(tx, {
        actor: { ...principal, orgId: note.orgId, branchId: note.branchId },
        action: 'transition',
        entity: 'credit_note',
        entityId: note.id,
        before: { zatcaStatus: note.zatcaStatus },
        after: { zatcaStatus: zatcaNext, zatca: messages },
        reason: `ZATCA ${mode}: ${result.status}`,
        source: 'job',
      })
    }
  }

  /** Submits every due pending row of the org, oldest first. Stops between
   *  rows once the service is closed; what is left stays due. */
  async drain(orgId: string, limit = 50): Promise<ProcessResult[]> {
    const principal = systemPrincipal(orgId, ZATCA_JOB_USER_ID)
    const due = await withTenant(this.db, principal, (tx) =>
      tx
        .select({ id: zatcaSubmissions.id })
        .from(zatcaSubmissions)
        .where(and(eq(zatcaSubmissions.status, 'pending'), lte(zatcaSubmissions.nextAttemptAt, sql`now()`)))
        .orderBy(asc(zatcaSubmissions.nextAttemptAt))
        .limit(limit),
    )
    const results: ProcessResult[] = []
    for (const { id } of due) {
      if (this.#closed) break
      results.push(await this.process(orgId, id))
    }
    return results
  }

  /** Runs `drain(orgId)` after `delayMs` — one timer per org. A request for
   *  an earlier run replaces a later one (a new document must not wait out an
   *  older document's backoff); a later request never postpones an earlier
   *  one. The timer never keeps the process alive, and `close()` cancels all. */
  schedule(orgId: string, delayMs: number): void {
    if (this.#closed || !this.configured) return
    const at = Date.now() + delayMs
    const existing = this.#timers.get(orgId)
    if (existing) {
      if (existing.at <= at) return
      clearTimeout(existing.timer)
    }
    const timer = setTimeout(() => {
      this.#timers.delete(orgId)
      this.drain(orgId).catch((err: unknown) => {
        this.log?.error({ err: err instanceof Error ? err.message : String(err) }, 'zatca drain failed')
        this.schedule(orgId, MAX_BACKOFF_MS / 4)
      })
    }, delayMs)
    timer.unref()
    this.#timers.set(orgId, { timer, at })
  }

  close(): void {
    this.#closed = true
    for (const { timer } of this.#timers.values()) clearTimeout(timer)
    this.#timers.clear()
  }
}

/** 30 s, 1 min, 2 min … capped at an hour — 24 hours holds ~30 attempts. */
export function backoffMs(attempts: number): number {
  return Math.min(30_000 * 2 ** Math.max(attempts - 1, 0), MAX_BACKOFF_MS)
}

async function loadDocument(
  tx: Tx,
  type: ZatcaDocumentType,
  id: string,
): Promise<{ signedXml: string | null; hashSelf: string | null; zatcaUuid: string | null } | null> {
  const table = type === 'invoice' ? invoices : type === 'credit_note' ? creditNotes : debitNotes
  const [row] = await tx
    .select({ signedXml: table.signedXml, hashSelf: table.hashSelf, zatcaUuid: table.zatcaUuid })
    .from(table)
    .where(eq(table.id, id))
  return row ?? null
}
