/** Invoicing: invoices and lines, the summary rollup, credit and debit
 *  notes, document sequences and ZATCA e-invoicing. */
import { sql } from 'drizzle-orm'
import {
  bigint,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, quantity, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { organizations } from './organizations'
import { estimates } from './estimates-approvals'
import { accountTaxes, chartOfAccounts } from './accounting'
import { discountCodes } from './marketing'

export const invoices = pgTable(
  'invoices',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** The approved estimate this invoice was raised from (DF-007). A partial
     *  unique index makes one estimate produce at most one live invoice. Null
     *  for an invoice with no estimate behind it — a parts sale, a fee. */
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }),
    /** Set only by `drizzle/0184` on an already-issued invoice that billed the
     *  same job card as another one before the one-live-invoice-per-job rule
     *  existed: it names the invoice kept for that job. The flagged row is left
     *  out of `invoices_org_job_card_id_idx` and is reversed by a credit note in
     *  the normal way. The application never writes it. */
    jobCardDuplicateOf: varchar('job_card_duplicate_of', { length: ULID_LENGTH }),
    /** Null on a card's main invoice. `deductible` marks the policyholder's
     *  deductible raised beside the insurer's invoice for the same card
     *  (INVOICE_SHARES); each share has its own one-live rule. */
    jobCardShare: varchar('job_card_share', { length: 20 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    dueDate: date('due_date').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    /** The discount code this invoice carries, when the discount came from one
     *  (MM-11) — including an invoice raised from an estimate that carried one.
     *
     *  This is provenance only. **It is not part of the ZATCA document**: the
     *  signed XML carries `discount_halalas` as a document-level
     *  `cac:AllowanceCharge` with VAT computed on the net, and the hash and QR
     *  are taken over that document. Whether the discount arrived from a
     *  promotion or from a number typed into the form changes nothing the
     *  authority sees, which is exactly why the two are stored separately. */
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }),
    totalHalalas: money('total_halalas').notNull().default(0),
    /** Sum of cleared payments — maintained by the payment route, never by a
     *  client-supplied figure. */
    paidHalalas: money('paid_halalas').notNull().default(0),
    /** Σ issued credit-note totals (`drizzle/0032`), and the part of that
     *  which reduced the receivable rather than becoming refundable. Both are
     *  maintained by `POST /credit-notes/:id/issue` only. The balance is
     *  `total − paid − creditApplied`; the database holds
     *  `paid + creditApplied ≤ total` and `creditApplied ≤ credited ≤ total`. */
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    /* ZATCA phase-2 fields (`DATA_MODEL.md` §INVOICES). */
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    qrCode: text('qr_code'),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    notes: text('notes'),
    /* ZATCA Phase 2 (`drizzle/0047`). `hashScheme` says which recipe derives
     * `hashSelf`: 'v1' (the pre-Phase-2 pipe hash, hex) or 'zatca' (the
     * canonical-XML invoice hash, base64). `icv` is the document's position
     * in the org's INV-CHAIN. A signed document carries its XML, UUID and
     * authority status together (CHECK `*_zatca_signed`). */
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    /** The authority's cleared document (standard profile), as returned. */
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
    /** The buyer's postal address (a standard B2B document requires it). */
    buyerAddress: jsonb('buyer_address').$type<{
      street: string
      buildingNumber: string
      district: string
      city: string
      postalCode: string
      country?: string
      additionalNumber?: string | null
    } | null>(),
    /** Billing core (`drizzle/0230`): `b2b` (standard, cleared) · `b2c`
     *  (simplified, reported). Null on a draft not yet given one; set when it
     *  is issued. A b2b invoice carries the buyer's VAT number (CHECKed). */
    invoiceKind: varchar('invoice_kind', { length: 3 }),
    /** The ZATCA-rejected invoice this one re-issues (voided, never edited). */
    resubmitsInvoiceId: varchar('resubmits_invoice_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('invoices_org_code_idx').on(t.orgId, t.code),
    icvPerOrg: uniqueIndex('invoices_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('invoices_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    byOrg: index('invoices_org_idx').on(t.orgId, t.branchId, t.status),
    byEstimate: index('invoices_estimate_idx').on(t.orgId, t.estimateId),
    /* `drizzle/0203`: one live invoice per estimate. Cancelled and fully
     *  credited invoices release it, as they do the job card below. */
    estimateOnce: uniqueIndex('invoices_estimate_once_idx')
      .on(t.orgId, t.estimateId)
      .where(sql`estimate_id IS NOT NULL AND deleted_at IS NULL AND status NOT IN ('cancelled', 'credited')`),
    /* ADR-009 Tier 1 (`drizzle/0188`): the code that set the discount
     *  charged. A single-column key until `0188`. */
    discountCode: foreignKey({
      name: 'invoices_discount_code_fk',
      columns: [t.orgId, t.discountCodeId],
      foreignColumns: [discountCodes.orgId, discountCodes.id],
    }).onDelete('restrict'),
    /* `drizzle/0184`: one live invoice per job card. Cancelled and fully
     *  credited invoices release the job (INVOICE_JOB_RELEASED_STATUSES), and
     *  the legacy duplicates the migration flagged are left out. */
    jobCardPerOrg: uniqueIndex('invoices_org_job_card_id_idx')
      .on(t.orgId, t.jobCardId)
      .where(
        sql`job_card_id IS NOT NULL AND deleted_at IS NULL AND job_card_duplicate_of IS NULL AND job_card_share IS NULL AND status NOT IN ('cancelled', 'credited')`,
      ),
    jobCardSharePerOrg: uniqueIndex('invoices_org_job_card_share_idx')
      .on(t.orgId, t.jobCardId, t.jobCardShare)
      .where(
        sql`job_card_id IS NOT NULL AND deleted_at IS NULL AND job_card_share IS NOT NULL AND status NOT IN ('cancelled', 'credited')`,
      ),
    /* V5-SEG: a segment's "invoiced for…" criterion walks a customer's invoices. */
    byCustomer: index('invoices_customer_idx').on(t.orgId, t.customerId).where(sql`${t.deletedAt} is null`),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for `invoice_lines`
     *  and `payments`. */
    orgScopedId: uniqueIndex('invoices_org_id_key').on(t.orgId, t.id),
    /* Tier 1: the approved estimate is the invoice's authority to charge. */
    estimate: foreignKey({
      name: 'invoices_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
    duplicateOf: foreignKey({
      name: 'invoices_job_card_duplicate_of_fk',
      columns: [t.orgId, t.jobCardDuplicateOf],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
  }),
)

/** The `/invoices/summary` totals, kept as invoices change (DEF-012,
 *  `drizzle/0129`): one row per (org, branch, status) over live invoices,
 *  written only by statement triggers on `invoices` — the application role
 *  holds no INSERT, UPDATE or DELETE on it. It carries the same `p_tenant`
 *  and `r_branch` policies as `invoices`, so summing the rows a principal can
 *  see equals aggregating the invoices it can see, for every scope but
 *  `self`. The migration header records why this is a trigger-maintained
 *  rollup and not a cache. */
export const invoiceSummaryRollup = pgTable(
  'invoice_summary_rollup',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    status: varchar('status', { length: 20 }).notNull(),
    invoiceCount: bigint('invoice_count', { mode: 'number' }).notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    key: unique('invoice_summary_rollup_key').on(t.orgId, t.branchId, t.status).nullsNotDistinct(),
  }),
)

export const invoiceLines = pgTable(
  'invoice_lines',
  {
    ...tenant,
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    /** Net unit price. VAT is computed at the invoice level, never per line. */
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /** The canned job a line was copied from (CC-07). Null for a hand-typed
     *  line; commission rules keyed on a canned job read it. */
    cannedJobId: varchar('canned_job_id', { length: ULID_LENGTH }),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byInvoice: index('invoice_lines_invoice_idx').on(t.orgId, t.invoiceId),
    /* ADR-009 (`drizzle/0188`): a legal target for `credit_note_lines`. */
    orgScopedId: uniqueIndex('invoice_lines_org_id_key').on(t.orgId, t.id),
    /* Finance F1-06 (`drizzle/0152`): the lines that name a tax, for the delete rule. */
    byTax: index('invoice_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    byCannedJob: index('invoice_lines_canned_job_idx').on(t.orgId, t.cannedJobId),
    /* ADR-009 Tier 1 (`drizzle/0137`): an invoice's total is the sum of its
     *  lines; an orphan line is money in no document. */
    invoice: foreignKey({
      name: 'invoice_lines_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
    taxRef: foreignKey({
      name: 'invoice_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'invoice_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

/** Credit notes (`drizzle/0032`, S3-T4): the only way an issued invoice is
 *  reduced. Served by `routes/invoices.ts`, not the generic registry. The
 *  amounts are computed by the server from the original invoice's lines and
 *  header (`computeCreditNoteTotals`) and re-computed under the invoice lock
 *  at issue. `appliedToReceivableHalalas + refundableHalalas = totalHalalas`
 *  once issued. The ZATCA fields (type 381, billing reference, reason code and
 *  text) are stored for Batch 6; `hashPrev`/`hashSelf` are reserved, NULL. */
export const creditNotes = pgTable(
  'credit_notes',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /** Exactly one of the invoice or the debit note the note corrects
     *  (`drizzle/0051`): a debit-note reversal never touches the invoice. */
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    /** ZATCA BG-3: the original invoice's number and issue date. */
    invoiceCode: varchar('invoice_code', { length: 32 }),
    invoiceIssuedAt: timestamp('invoice_issued_at', { withTimezone: true }),
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH }),
    /** ZATCA BG-3 for a debit-note reversal: the debit note's number and date. */
    debitNoteCode: varchar('debit_note_code', { length: 32 }),
    debitNoteIssuedAt: timestamp('debit_note_issued_at', { withTimezone: true }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** ZATCA KSA-10, as a code and as mandatory text. */
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    reason: text('reason').notNull(),
    zatcaTypeCode: smallint('zatca_type_code').notNull().default(381),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    appliedToReceivableHalalas: money('applied_to_receivable_halalas').notNull().default(0),
    refundableHalalas: money('refundable_halalas').notNull().default(0),
    refundedHalalas: money('refunded_halalas').notNull().default(0),
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    notes: text('notes'),
    /** The Phase-2 QR (tags 1–9), set when the note is signed. */
    qrCode: text('qr_code'),
    /* ZATCA Phase 2 (`drizzle/0047`). `hashScheme` says which recipe derives
     * `hashSelf`: 'v1' (the pre-Phase-2 pipe hash, hex) or 'zatca' (the
     * canonical-XML invoice hash, base64). `icv` is the document's position
     * in the org's INV-CHAIN. A signed document carries its XML, UUID and
     * authority status together (CHECK `*_zatca_signed`). */
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    /** The authority's cleared document (standard profile), as returned. */
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('credit_notes_org_code_idx').on(t.orgId, t.code),
    icvPerOrg: uniqueIndex('credit_notes_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('credit_notes_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    byInvoice: index('credit_notes_invoice_idx').on(t.orgId, t.invoiceId),
    /* ADR-009 (`drizzle/0188`): a legal target for the lines, refunds and
     *  commission clawbacks that name this note. */
    orgScopedId: uniqueIndex('credit_notes_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0188`): the invoice the note reduces. */
    invoice: foreignKey({
      name: 'credit_notes_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
    byDebitNote: index('credit_notes_debit_note_idx').on(t.orgId, t.debitNoteId).where(sql`${t.debitNoteId} is not null`),
    /* Composite, so a reversal can only name a debit note of its own org. */
    debitNote: foreignKey({
      name: 'credit_notes_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
  }),
)

export const creditNoteLines = pgTable(
  'credit_note_lines',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** Exactly one of an invoice line or a debit-note line (`drizzle/0051`). */
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    invoiceLineId: varchar('invoice_line_id', { length: ULID_LENGTH }),
    debitNoteLineId: varchar('debit_note_line_id', { length: ULID_LENGTH }),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    sort: integer('sort').notNull().default(0),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byNote: index('credit_note_lines_note_idx').on(t.orgId, t.creditNoteId),
    byTax: index('credit_note_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    byInvoiceLine: index('credit_note_lines_invoice_line_idx').on(t.orgId, t.invoiceLineId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a credit note's total is the sum of
     *  its lines, and the invoice line being credited supplies the amount.
     *  Both were single-column keys until `0188`. */
    creditNote: foreignKey({
      name: 'credit_note_lines_credit_note_fk',
      columns: [t.orgId, t.creditNoteId],
      foreignColumns: [creditNotes.orgId, creditNotes.id],
    }).onDelete('restrict'),
    invoiceLine: foreignKey({
      name: 'credit_note_lines_invoice_line_fk',
      columns: [t.orgId, t.invoiceLineId],
      foreignColumns: [invoiceLines.orgId, invoiceLines.id],
    }).onDelete('restrict'),
    oncePerNote: uniqueIndex('credit_note_lines_once_per_note_idx')
      .on(t.creditNoteId, t.invoiceLineId)
      .where(sql`${t.deletedAt} is null`),
    oncePerDebitLine: uniqueIndex('credit_note_lines_once_per_debit_line_idx')
      .on(t.creditNoteId, t.debitNoteLineId)
      .where(sql`${t.deletedAt} is null and ${t.debitNoteLineId} is not null`),
    byDebitNoteLine: index('credit_note_lines_debit_line_idx')
      .on(t.orgId, t.debitNoteLineId)
      .where(sql`${t.debitNoteLineId} is not null`),
    debitNoteLine: foreignKey({
      name: 'credit_note_lines_debit_note_line_fk',
      columns: [t.orgId, t.debitNoteLineId],
      foreignColumns: [debitNoteLines.orgId, debitNoteLines.id],
    }).onDelete('restrict'),
    taxRef: foreignKey({
      name: 'credit_note_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'credit_note_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

export const creditNoteRefunds = pgTable(
  'credit_note_refunds',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    creditNoteId: varchar('credit_note_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** Exactly one: the invoice or the debit note whose collected money this
     *  pays back (`drizzle/0051`). */
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH }),
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({
    byNote: index('credit_note_refunds_note_idx').on(t.orgId, t.creditNoteId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a refund against no credit note
     *  cannot be reconciled. */
    creditNote: foreignKey({
      name: 'credit_note_refunds_credit_note_fk',
      columns: [t.orgId, t.creditNoteId],
      foreignColumns: [creditNotes.orgId, creditNotes.id],
    }).onDelete('restrict'),
    debitNote: foreignKey({
      name: 'credit_note_refunds_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
  }),
)

/** A debit note (ZATCA 383): additional charges on an issued invoice, as its
 *  own receivable. See `packages/contract/src/entities/debitNote.ts`. */
export const debitNotes = pgTable(
  'debit_notes',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** ZATCA BG-3: the original invoice's number and issue date. */
    invoiceCode: varchar('invoice_code', { length: 32 }).notNull(),
    invoiceIssuedAt: timestamp('invoice_issued_at', { withTimezone: true }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    /** ZATCA KSA-10, as a code and as mandatory text. */
    reasonCode: varchar('reason_code', { length: 32 }).notNull(),
    reason: text('reason').notNull(),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    totalHalalas: money('total_halalas').notNull().default(0),
    paidHalalas: money('paid_halalas').notNull().default(0),
    /** Σ issued reversal credit notes, and the part of that which reduced
     *  the receivable (`drizzle/0051`). Balance = total − paid − creditApplied. */
    creditedHalalas: money('credited_halalas').notNull().default(0),
    creditAppliedHalalas: money('credit_applied_halalas').notNull().default(0),
    sellerVatNumber: varchar('seller_vat_number', { length: 20 }),
    buyerVatNumber: varchar('buyer_vat_number', { length: 20 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: ULID_LENGTH }),
    notes: text('notes'),
    qrCode: text('qr_code'),
    hashPrev: varchar('hash_prev', { length: 64 }),
    hashSelf: varchar('hash_self', { length: 64 }),
    hashScheme: varchar('hash_scheme', { length: 8 }),
    icv: bigint('icv', { mode: 'number' }),
    zatcaStatus: varchar('zatca_status', { length: 20 }),
    zatcaProfile: varchar('zatca_profile', { length: 10 }),
    zatcaUuid: varchar('zatca_uuid', { length: 36 }),
    signedXml: text('signed_xml'),
    clearedXml: text('cleared_xml'),
    zatcaMessages: jsonb('zatca_messages'),
    zatcaSettledAt: timestamp('zatca_settled_at', { withTimezone: true }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('debit_notes_org_code_idx').on(t.orgId, t.code),
    byInvoice: index('debit_notes_invoice_idx').on(t.orgId, t.invoiceId),
    /* ADR-009 Tier 1 (`drizzle/0188`): the invoice the note adds to. */
    invoice: foreignKey({
      name: 'debit_notes_invoice_fk',
      columns: [t.orgId, t.invoiceId],
      foreignColumns: [invoices.orgId, invoices.id],
    }).onDelete('restrict'),
    icvPerOrg: uniqueIndex('debit_notes_org_icv_idx').on(t.orgId, t.icv).where(sql`${t.icv} is not null`),
    zatcaUuidPerOrg: uniqueIndex('debit_notes_org_zatca_uuid_idx')
      .on(t.orgId, t.zatcaUuid)
      .where(sql`${t.zatcaUuid} is not null`),
    /** The target of the composite (org_id, id) foreign keys (`drizzle/0051`). */
    orgAndId: uniqueIndex('debit_notes_org_id_id_idx').on(t.orgId, t.id),
  }),
)

export const debitNoteLines = pgTable(
  'debit_note_lines',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH })
      .notNull()
      ,
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /** F1-06: this line's tax (`account_taxes`); NULL = the organization's
     *  default sale tax. */
    taxId: varchar('tax_id', { length: ULID_LENGTH }),
    /** F1-06: an income account overriding the role of the line's `kind`. */
    incomeAccountId: varchar('income_account_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byNote: index('debit_note_lines_note_idx').on(t.orgId, t.debitNoteId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a debit note's total is the sum of
     *  its lines. */
    debitNote: foreignKey({
      name: 'debit_note_lines_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
    byTax: index('debit_note_lines_tax_idx').on(t.orgId, t.taxId).where(sql`tax_id IS NOT NULL`),
    orgAndId: uniqueIndex('debit_note_lines_org_id_id_idx').on(t.orgId, t.id),
    taxRef: foreignKey({
      name: 'debit_note_lines_tax_fk',
      columns: [t.orgId, t.taxId],
      foreignColumns: [accountTaxes.orgId, accountTaxes.id],
    }).onDelete('restrict'),
    incomeAccountRef: foreignKey({
      name: 'debit_note_lines_income_account_fk',
      columns: [t.orgId, t.incomeAccountId],
      foreignColumns: [chartOfAccounts.orgId, chartOfAccounts.id],
    }).onDelete('restrict'),
  }),
)

export const debitNotePayments = pgTable(
  'debit_note_payments',
  {
    ...tenant,
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    debitNoteId: varchar('debit_note_id', { length: ULID_LENGTH })
      .notNull()
      ,
    paidOn: date('paid_on').notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 64 }),
    amountHalalas: money('amount_halalas').notNull(),
    note: text('note'),
  },
  (t) => ({
    byNote: index('debit_note_payments_note_idx').on(t.orgId, t.debitNoteId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a payment against no debit note
     *  cannot be reconciled. */
    debitNote: foreignKey({
      name: 'debit_note_payments_debit_note_fk',
      columns: [t.orgId, t.debitNoteId],
      foreignColumns: [debitNotes.orgId, debitNotes.id],
    }).onDelete('restrict'),
  }),
)

/** Per-organization document numbering and the invoice hash-chain head
 *  (`drizzle/0029_document_sequences.sql`, `src/db/document-sequences.ts`).
 *
 *  One row per (org, document type, period): `last_value` is the last number
 *  handed out, advanced by an upsert in the same transaction as the document
 *  insert so the row lock serializes concurrent allocators. `period` is the
 *  UTC year for the yearly formats (INV/RCP/JE) and 0 for the ones that never
 *  reset. The `INV-CHAIN` row carries `chain_hash`, the org's last issued
 *  invoice hash.
 *
 *  Deliberately not a universal-column tenant table — no id, no `branch_id`,
 *  no version, no soft delete, not in `TENANT_TABLES`, not in the registry. It
 *  is a counter, and it is org-wide on purpose: RLS here is org isolation plus
 *  the self-scope deny, with no branch narrowing, because a branch-narrowed
 *  count was what made two branches issue the same code. Triggers refuse a
 *  decrement, a cleared chain head, and any delete. Not money: a plain
 *  `bigint`, not the halala helper. */
export const documentSequences = pgTable(
  'document_sequences',
  {
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    docType: varchar('doc_type', { length: 16 }).notNull(),
    period: integer('period').notNull(),
    lastValue: bigint('last_value', { mode: 'number' }).notNull(),
    chainHash: varchar('chain_hash', { length: 64 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'document_sequences_pk', columns: [t.orgId, t.docType, t.period] }),
  }),
)

/** An EGS unit — the solution instance ZATCA issued a CSID to. One live unit
 *  per org. The private key and the CSID secrets are stored only as sealed
 *  ciphertext (`src/zatca/keys.ts`); never select them into a response. */
export const zatcaEgsUnits = pgTable(
  'zatca_egs_units',
  {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  orgId: varchar('org_id', { length: ULID_LENGTH })
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' }),
  status: varchar('status', { length: 20 }).notNull(),
  environment: varchar('environment', { length: 12 }).notNull(),
  commonName: varchar('common_name', { length: 200 }).notNull(),
  egsSerial: varchar('egs_serial', { length: 200 }).notNull(),
  invoiceType: varchar('invoice_type', { length: 4 }).notNull(),
  sellerName: varchar('seller_name', { length: 200 }).notNull(),
  vatNumber: varchar('vat_number', { length: 15 }).notNull(),
  crNumber: varchar('cr_number', { length: 20 }).notNull(),
  street: varchar('street', { length: 200 }).notNull(),
  buildingNumber: varchar('building_number', { length: 4 }).notNull(),
  district: varchar('district', { length: 120 }).notNull(),
  city: varchar('city', { length: 120 }).notNull(),
  postalCode: varchar('postal_code', { length: 5 }).notNull(),
  additionalNumber: varchar('additional_number', { length: 4 }),
  privateKeySealed: text('private_key_sealed').notNull(),
  csr: text('csr').notNull(),
  complianceRequestId: varchar('compliance_request_id', { length: 64 }),
  complianceToken: text('compliance_token'),
  complianceSecretSealed: text('compliance_secret_sealed'),
  complianceChecks: jsonb('compliance_checks'),
  productionToken: text('production_token'),
  productionSecretSealed: text('production_secret_sealed'),
  certificate: text('certificate'),
  certificateExpiresAt: timestamp('certificate_expires_at', { withTimezone: true }),
  /** When the workshop was told this certificate has under 30 days left
   *  (`drizzle/0222`, `jobs/zatca-warnings.ts`); null: not told. */
  certificateWarnedAt: timestamp('certificate_warned_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar('created_by', { length: ULID_LENGTH }),
  updatedBy: varchar('updated_by', { length: ULID_LENGTH }),
  version: integer('version').notNull().default(1),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('zatca_egs_units_org_id_key').on(t.orgId, t.id),
    oneLive: uniqueIndex('zatca_egs_units_one_live_idx').on(t.orgId).where(sql`${t.status} <> 'revoked'`),
  }),
)

/** The durable clearance/reporting queue: one row per signed document. */
export const zatcaSubmissions = pgTable(
  'zatca_submissions',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH })
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    documentType: varchar('document_type', { length: 12 }).notNull(),
    documentId: varchar('document_id', { length: ULID_LENGTH }).notNull(),
    /** The unit that signed the document; it is submitted under that CSID. */
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    egsUnitId: varchar('egs_unit_id', { length: ULID_LENGTH })
      .notNull()
      ,
    mode: varchar('mode', { length: 10 }).notNull(),
    status: varchar('status', { length: 10 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    deadlineAt: timestamp('deadline_at', { withTimezone: true }).notNull(),
    /** When the workshop was told that under six hours are left, and that the
     *  limit has passed (`drizzle/0222`, `jobs/zatca-warnings.ts`). */
    deadlineWarnedAt: timestamp('deadline_warned_at', { withTimezone: true }),
    overdueWarnedAt: timestamp('overdue_warned_at', { withTimezone: true }),
    lastHttpStatus: integer('last_http_status'),
    lastError: text('last_error'),
    response: jsonb('response'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `egs_unit_id`. */
    egsUnit: foreignKey({
      name: 'zatca_submissions_egs_unit_fk',
      columns: [t.orgId, t.egsUnitId],
      foreignColumns: [zatcaEgsUnits.orgId, zatcaEgsUnits.id],
    }).onDelete('restrict'),
    byDocument: uniqueIndex('zatca_submissions_document_idx').on(t.orgId, t.documentType, t.documentId),
    due: index('zatca_submissions_due_idx').on(t.orgId, t.nextAttemptAt).where(sql`${t.status} = 'pending'`),
    recent: index('zatca_submissions_recent_idx').on(t.orgId, t.createdAt),
  }),
)
