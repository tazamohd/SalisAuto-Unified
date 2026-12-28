/* Row shapes for the chart of accounts and account groups (finance F1-01),
 * kept beside `rows.ts` rather than in it so that file stays under the
 * 1000-line ratchet. */
import * as T from '../generated/tables'
import type { WithMeta } from './rows'
import type { EntityMeta } from './types'

/** An account, as `GET /accounting/coa` presents it (finance F1-01): the
 *  design fixture's shape plus Odoo's fields (`drizzle/0147`). The Odoo
 *  fields are optional because the fixture build's seed rows predate them;
 *  the server always sends them. `type` is the derived five-class view. */
export type AccountRow = WithMeta<(typeof T.ACCOUNTS_COA)[number]> & {
  nameAr?: string
  accountType?: string
  reconcile?: boolean
  deprecated?: boolean
  currency?: string
  note?: string
  groupId?: string | null
  parentId?: string | null
  odooExternalId?: string
  balanceHalalas?: number
}

/** An account group (Odoo's `account.group`), as
 *  `GET /accounting/account-groups` presents it (finance F1-01). No design
 *  fixture, so declared here. */
export interface AccountGroupRow extends EntityMeta {
  codePrefixStart: string
  codePrefixEnd: string
  name: string
  nameAr: string
  parentId: string | null
  odooExternalId?: string
}

/** A journal entry, as `GET /accounting/journal-entries` presents it: the
 *  design fixture's shape plus the journal it was posted in (finance F1-03).
 *  `journal` is the journal's code (`INV`); an entry posted before journals
 *  existed has no `journalId` and is shown as a legacy entry. Optional because
 *  the fixture build's rows predate journals. */
export type JournalEntryRow = WithMeta<(typeof T.JOURNAL_ENTRIES)[number]> & {
  journal?: string
  journalAr?: string
  journalId?: string | null
  /** Finance F1-04 (Odoo `account.move`): `entry`, `out_invoice`, `out_refund`,
   *  `in_invoice` or `in_refund`; and the payment state of an invoice or refund
   *  (`not_paid`, `partial`, `in_payment`, `paid`, `reversed`), null for a plain
   *  entry. Optional because the fixture build's rows predate both. */
  moveType?: string
  paymentState?: string | null
  /** Finance F1-05: the counterparty, resolved to its partner. */
  partnerName?: string | null
  partnerNameAr?: string | null
  /** What posted the entry (`invoice`, `supplier_bill`, `reversal`), or null for
   *  one written by hand. */
  source?: string | null
  /** Whether another entry already reverses this one, and, on a reversal, the
   *  entry it reverses. */
  reversed?: boolean
  reversedEntryId?: string | null
}

/** A journal (Odoo `account.journal`), as `GET /accounting/journals` presents
 *  it (finance F1-03). No design fixture, so declared here. Read and edited on
 *  Accounting → Configuration (finance F1-09, H6). */
export interface AccountJournalRow extends EntityMeta {
  code: string
  name: string
  nameAr: string
  type: 'sale' | 'purchase' | 'cash' | 'bank' | 'general'
  defaultAccountId: string | null
  suspenseAccountId: string | null
  profitAccountId: string | null
  lossAccountId: string | null
  cashBranchId: string | null
  active: boolean
  odooExternalId?: string
}

/** A payment term (Odoo `account.payment.term`), as
 *  `GET /accounting/payment-terms` presents it (finance F1-05). No design
 *  fixture, so declared here. `lines` is the contract's `paymentTermLines`. */
export interface PaymentTermRow extends EntityMeta {
  name: string
  nameAr: string
  lines: { valueType: 'balance' | 'percent' | 'fixed'; valueHalalas?: number; percent?: number; days: number; endOfMonth: boolean }[]
  active: boolean
  odooExternalId?: string
}

/** A tax (Odoo `account.tax`), as `GET /accounting/taxes` presents it (finance
 *  F1-06). No design fixture, so declared here. `amountBps` is basis points for
 *  a percent tax (1500 = 15 %) and halalas for a fixed one. */
export interface AccountTaxRow extends EntityMeta {
  code: string
  name: string
  nameAr: string | null
  typeTaxUse: 'sale' | 'purchase' | 'none'
  amountType: 'percent' | 'fixed'
  amountBps: number
  treatment: 'standard' | 'zero_rated' | 'exempt' | 'out_of_scope'
  accountId: string | null
  accountCode: string | null
  refundAccountId: string | null
  refundAccountCode: string | null
  priceInclude: boolean
  sequence: number
  active: boolean
  odooExternalId?: string
}

/** A partner (Odoo `res.partner`), as `GET /partners` presents it (finance
 *  F1-05): the mirror of one customer or supplier (`customerId` /
 *  `supplierId`) and the accounting fields neither carries. `phone`, `email`,
 *  `iban` and `bankName` arrive null for a role the field rules hide them
 *  from. */
export interface PartnerRow extends EntityMeta {
  kind: 'customer' | 'vendor' | 'both'
  isCompany: boolean
  name: string
  nameAr: string | null
  ref: string | null
  active: boolean
  customerId: string | null
  supplierId: string | null
  vatNumber: string | null
  crNumber: string | null
  email: string | null
  phone: string | null
  website: string | null
  lang: 'ar' | 'en' | null
  buildingNumber: string | null
  street: string | null
  streetAr: string | null
  district: string | null
  districtAr: string | null
  city: string | null
  cityAr: string | null
  postalCode: string | null
  additionalNumber: string | null
  unitNumber: string | null
  shortAddress: string | null
  customerKind: 'individual' | 'corporate' | 'insurer' | 'fleet'
  receivableAccountId: string | null
  creditLimitHalalas: number | null
  paymentTermId: string | null
  payableAccountId: string | null
  supplierPaymentTermId: string | null
  bankName: string | null
  iban: string | null
  customerRank: number
  supplierRank: number
}

/** A payment method line (finance F1-07, `/accounting/payment-method-lines`):
 *  how money of one method moves through one journal in one direction. */
export interface PaymentMethodLineRow extends EntityMeta {
  journalId: string
  methodCode: string
  paymentType: 'inbound' | 'outbound'
  name: string
  nameAr: string | null
  paymentAccountId: string | null
  /** The branch a branch line is for; null for an organization-level line. */
  lineBranchId: string | null
  sequence: number
  active: boolean
  odooExternalId: string | null
}

/** A payment (finance F1-07, `/accounting/payments`, read-only): one movement
 *  of money with one partner, with what of it is matched and what stays open
 *  on account. */
export interface AccountPaymentRow extends EntityMeta {
  paymentType: 'inbound' | 'outbound'
  partnerType: 'customer' | 'supplier'
  partnerId: string | null
  partnerName: string | null
  partnerNameAr: string | null
  journalId: string
  journalCode: string | null
  journalName: string | null
  journalNameAr: string | null
  paymentMethodLineId: string | null
  methodLineName: string | null
  methodLineNameAr: string | null
  methodCode: string | null
  amountHalalas: number
  matchedHalalas: number
  residualHalalas: number
  paymentDate: string
  memo: string | null
  reference: string | null
  state: 'draft' | 'in_process' | 'paid' | 'canceled' | 'rejected'
  moveId: string | null
  moveCode: string | null
  reversalMoveId: string | null
  source: string | null
  sourceId: string | null
}

/** A payment matched against an invoice (finance F1-07), as the invoice
 *  presenter serves it. */
export interface InvoiceMatchedPayment {
  paymentId: string
  amountHalalas: number
  paymentDate: string
  state: string
  paymentType: string
  journalCode: string | null
}

/** What `GET /invoices` serves from Accounting beside the invoice's own
 *  columns: the move's payment state and residual (F1-06), the payments
 *  matched against it, and whether it is open on a corporate, insurer or
 *  fleet account and whose (F1-07, D1). */
export interface InvoiceAccountingFacts {
  customerId?: string | null
  paymentState?: string | null
  residualHalalas?: number | null
  matchedPayments?: readonly InvoiceMatchedPayment[]
  onAccount?: boolean
  onAccountPartnerName?: string | null
  onAccountPartnerNameAr?: string | null
}
