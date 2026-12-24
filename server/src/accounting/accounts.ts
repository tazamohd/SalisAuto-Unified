/** Where a posting's accounts and journal come from (finance F1-03).
 *
 *  Odoo resolves the accounts of an automatic entry from the company's
 *  defaults and the journal's own accounts; here that is
 *  `company_accounting_settings` (one row per organization, one account per
 *  posting *role*) and `account_journals`. Every posting rule names a role and
 *  a journal, never an account code, and this module is the only reader of the
 *  two tables on the posting path.
 *
 *  Read under the caller's tenant context and narrowed to its organization
 *  explicitly, so a platform-scope caller resolves the one organization it is
 *  posting into. An organization without a settings row (created before
 *  F1-03 and not yet backfilled, or the demo organization) gets the template
 *  seeded once, in the caller's transaction, and is read again. A role that is
 *  still unmapped refuses the posting with a message naming it — there is no
 *  fallback to a literal code.
 */
import { and, asc, eq, gt, inArray, isNull, sql } from 'drizzle-orm'
import {
  ACCOUNT_ROLES,
  STORE_CREDIT_METHOD,
  accountRoleSettingKey,
  computeDueDate,
  isCorporateCustomerKind,
  paymentTermLines,
  type AccountRole,
  type CustomerKind,
  type JournalType,
  type PaymentMethod,
  type PaymentTermLike,
} from '@salis/contract'
import {
  accountJournals,
  branches,
  chartOfAccounts,
  companyAccountingSettings,
  journalEntries,
  journalLineReconcileState,
  journalLines,
  partners,
  paymentTerms,
  purchaseOrders,
  supplierBills,
} from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'
import { seedFinanceSetup } from './templates/seed-finance-setup'

export interface ResolvedAccount {
  id: string
  code: string
}

export interface ResolvedJournal {
  id: string
  code: string
  type: JournalType
  defaultAccountId: string | null
  branchId: string | null
  /** The journal's branch is the organization's main branch. */
  mainBranch: boolean
  active: boolean
}

export interface ResolvedAccounts {
  /** A role is absent when the settings leave it unmapped (or point at an
   *  account that is deleted); `accountForRole` turns that into a refusal. */
  byRole: Partial<Record<AccountRole, ResolvedAccount>>
  /** Every live journal the caller can see, by code. */
  journals: Record<string, ResolvedJournal>
}

/** The journal code a posting names for "this branch's cash box". */
export const BRANCH_CASH_JOURNAL = 'CSH1'

async function readSettings(tx: Tx, orgId: string) {
  const [row] = await tx
    .select()
    .from(companyAccountingSettings)
    .where(and(eq(companyAccountingSettings.orgId, orgId), isNull(companyAccountingSettings.deletedAt)))
    .limit(1)
  return row ?? null
}

/** The organization's default accounts by role, as the settings row maps
 *  them today — no seeding. For readers (the cash-flow statement); postings go
 *  through `resolveAccounts`. */
export async function readRoleAccounts(tx: Tx, orgId: string): Promise<Partial<Record<AccountRole, ResolvedAccount>>> {
  return roleAccountsOf(tx, orgId, await readSettings(tx, orgId))
}

async function roleAccountsOf(
  tx: Tx,
  orgId: string,
  settings: Awaited<ReturnType<typeof readSettings>>,
): Promise<Partial<Record<AccountRole, ResolvedAccount>>> {
  const roleIds = new Map<AccountRole, string>()
  if (settings) {
    for (const { role } of ACCOUNT_ROLES) {
      const accountId = settings[accountRoleSettingKey(role)]
      if (accountId) roleIds.set(role, accountId)
    }
  }
  const ids = [...new Set(roleIds.values())]
  const accounts = ids.length
    ? await tx
        .select({ id: chartOfAccounts.id, code: chartOfAccounts.code })
        .from(chartOfAccounts)
        .where(and(eq(chartOfAccounts.orgId, orgId), inArray(chartOfAccounts.id, ids), isNull(chartOfAccounts.deletedAt)))
    : []
  const codeById = new Map(accounts.map((a) => [a.id, a.code]))
  const byRole: Partial<Record<AccountRole, ResolvedAccount>> = {}
  for (const [role, id] of roleIds) {
    const code = codeById.get(id)
    if (code) byRole[role] = { id, code }
  }
  return byRole
}

/** The organization's default accounts by role, and its journals. */
export async function resolveAccounts(
  tx: Tx,
  principal: Pick<Principal, 'orgId' | 'userId'>,
): Promise<ResolvedAccounts> {
  const orgId = principal.orgId
  let settings = await readSettings(tx, orgId)
  if (!settings) {
    await seedFinanceSetup(tx, { orgId, userId: principal.userId })
    settings = await readSettings(tx, orgId)
  }
  const byRole = await roleAccountsOf(tx, orgId, settings)

  const journalRows = await tx
    .select({
      id: accountJournals.id,
      code: accountJournals.code,
      type: accountJournals.type,
      defaultAccountId: accountJournals.defaultAccountId,
      branchId: accountJournals.branchId,
      active: accountJournals.active,
      mainBranch: branches.isMain,
    })
    .from(accountJournals)
    .leftJoin(branches, eq(branches.id, accountJournals.branchId))
    .where(and(eq(accountJournals.orgId, orgId), isNull(accountJournals.deletedAt)))
  const journals: Record<string, ResolvedJournal> = {}
  for (const j of journalRows) {
    journals[j.code] = {
      id: j.id,
      code: j.code,
      type: j.type as JournalType,
      defaultAccountId: j.defaultAccountId,
      branchId: j.branchId,
      mainBranch: j.mainBranch ?? false,
      active: j.active,
    }
  }
  return { byRole, journals }
}

/** The account a role maps to, or a refusal naming the role. */
export function accountForRole(resolved: ResolvedAccounts, role: AccountRole): ResolvedAccount {
  const account = resolved.byRole[role]
  if (account) return account
  throw ruleViolated(
    `No default account is configured for ${role}. Set it in Accounting → Configuration → Default accounts.`,
  )
}

/** The journal a posting names. `CSH1` means "the cash journal of the branch
 *  posting": the caller's branch's cash journal, else the main branch's, else
 *  an organization-level cash journal. Any other code is looked up as is. */
export function journalFor(
  resolved: ResolvedAccounts,
  code: string,
  branchId: string | null,
): ResolvedJournal {
  const all = Object.values(resolved.journals).filter((j) => j.active)
  let journal: ResolvedJournal | undefined
  if (code === BRANCH_CASH_JOURNAL) {
    const cash = all.filter((j) => j.type === 'cash')
    journal =
      (branchId ? cash.find((j) => j.branchId === branchId) : undefined) ??
      cash.find((j) => j.mainBranch) ??
      cash.find((j) => j.branchId === null)
    if (!journal) {
      throw ruleViolated(
        'This branch has no cash journal. Add one in Accounting → Configuration → Journals (type cash, this branch).',
      )
    }
    return journal
  }
  journal = resolved.journals[code]
  if (!journal || !journal.active) {
    throw ruleViolated(`No active journal ${code}. Add or restore it in Accounting → Configuration → Journals.`)
  }
  return journal
}

/** A payment journal and the role of the account it moves. */
export interface PaymentJournal {
  journal: typeof BRANCH_CASH_JOURNAL | 'MADA' | 'BNK1'
  role: Extract<AccountRole, 'cash' | 'madaClearing' | 'bank'>
}

const CASH: PaymentJournal = { journal: BRANCH_CASH_JOURNAL, role: 'cash' }
const CARDS: PaymentJournal = { journal: 'MADA', role: 'madaClearing' }
const BANK: PaymentJournal = { journal: 'BNK1', role: 'bank' }

/** Where money a customer pays (or is refunded) moves, by the method the
 *  contract accepts (`paymentMethod`): the cash box, the mada-and-cards
 *  clearing account, or the bank. `Credit` is a credit card — it settles
 *  through the card acquirer like mada, Visa and Mastercard. */
const CUSTOMER_PAYMENT_JOURNALS: Readonly<Record<PaymentMethod, PaymentJournal>> = {
  Cash: CASH,
  Mada: CARDS,
  Visa: CARDS,
  Mastercard: CARDS,
  Credit: CARDS,
  'Bank transfer': BANK,
  'Bank Transfer': BANK,
  Cheque: BANK,
}

/** `method` is free text on the payment tables: the counter routes narrow it
 *  to `paymentMethod`, and a gateway capture or refund records
 *  `Card (<gateway>)`, which settles through the card clearing account too.
 *  Anything else is taken as cash, which is where every payment posted before
 *  journals existed. */
export function customerPaymentJournal(method: string): PaymentJournal {
  /* No money moves: `paymentMethodLineFor` answers for it before this is asked. */
  if (method === STORE_CREDIT_METHOD) throw new Error('store credit has no payment journal')
  const known = (CUSTOMER_PAYMENT_JOURNALS as Readonly<Record<string, PaymentJournal | undefined>>)[method]
  if (known) return known
  return /^card\b/i.test(method) ? CARDS : CASH
}

/** A payment to a supplier: from the cash box when paid in cash, from the
 *  bank otherwise (a card or cheque payment to a supplier leaves the bank). */
export function supplierPaymentJournal(method: string): PaymentJournal {
  return method === 'Cash' ? CASH : BANK
}

/* ── finance F1-05: the partner of a posting (`drizzle/0151`) ── */

/** What a posting needs to know about its counterparty (Odoo `res.partner`). */
export interface ResolvedPartner {
  id: string
  customerId: string | null
  supplierId: string | null
  customerKind: CustomerKind
  receivableAccountId: string | null
  payableAccountId: string | null
  /** The customer's payment term (its lines), or null for immediate payment. */
  paymentTerm: PaymentTermLike | null
  /** The vendor's payment term, or null for immediate payment. */
  supplierPaymentTerm: PaymentTermLike | null
}

/** One payment term's lines, or null when there is no term to read. */
export async function termLines(tx: Tx, orgId: string, termId: string | null): Promise<PaymentTermLike | null> {
  if (!termId) return null
  const [term] = await tx
    .select({ lines: paymentTerms.lines })
    .from(paymentTerms)
    .where(and(eq(paymentTerms.orgId, orgId), eq(paymentTerms.id, termId), isNull(paymentTerms.deletedAt)))
    .limit(1)
  /* The writer validated the lines against `paymentTermLines`; a row written
   * any other way that no longer parses is treated as no term (immediate)
   * rather than failing the posting. */
  const parsed = paymentTermLines.safeParse(term?.lines)
  return parsed.success ? { lines: parsed.data } : null
}

/** The partner of a customer or a supplier, by its back-reference (or by the
 *  partner's own id), with its payment terms. Null when there is no
 *  counterparty (a walk-in invoice without a customer) or no partner row.
 *  Read under the caller's tenant context and narrowed to `orgId`. */
export async function partnerFor(
  tx: Tx,
  ref: { orgId: string } & ({ customerId: string | null } | { supplierId: string | null } | { partnerId: string | null }),
): Promise<ResolvedPartner | null> {
  const key =
    'customerId' in ref
      ? ref.customerId && eq(partners.customerId, ref.customerId)
      : 'supplierId' in ref
        ? ref.supplierId && eq(partners.supplierId, ref.supplierId)
        : ref.partnerId && eq(partners.id, ref.partnerId)
  if (!key) return null
  const [row] = await tx
    .select({
      id: partners.id,
      customerId: partners.customerId,
      supplierId: partners.supplierId,
      customerKind: partners.customerKind,
      receivableAccountId: partners.receivableAccountId,
      payableAccountId: partners.payableAccountId,
      paymentTermId: partners.paymentTermId,
      supplierPaymentTermId: partners.supplierPaymentTermId,
    })
    .from(partners)
    .where(and(eq(partners.orgId, ref.orgId), key, isNull(partners.deletedAt)))
    .limit(1)
  if (!row) return null
  return {
    id: row.id,
    customerId: row.customerId,
    supplierId: row.supplierId,
    customerKind: row.customerKind as CustomerKind,
    receivableAccountId: row.receivableAccountId,
    payableAccountId: row.payableAccountId,
    paymentTerm: await termLines(tx, ref.orgId, row.paymentTermId),
    supplierPaymentTerm: await termLines(tx, ref.orgId, row.supplierPaymentTermId),
  }
}

/** Which receivable a *new* customer document debits: the partner's own
 *  receivable account when it names one, the corporate receivable for a
 *  corporate, insurer or fleet customer, the individual receivable otherwise
 *  (and when there is no partner). */
export function receivableTarget(
  partner: ResolvedPartner | null,
): { role: Extract<AccountRole, 'receivableIndividual' | 'receivableCorporate'> } | { accountId: string } {
  if (partner?.receivableAccountId) return { accountId: partner.receivableAccountId }
  return { role: isCorporateCustomerKind(partner?.customerKind) ? 'receivableCorporate' : 'receivableIndividual' }
}

/** Which payable a *new* vendor document credits: the partner's own payable
 *  account when it names one, the default payable otherwise. */
export function payableTarget(partner: ResolvedPartner | null): { role: 'payable' } | { accountId: string } {
  if (partner?.payableAccountId) return { accountId: partner.payableAccountId }
  return { role: 'payable' }
}

/** The account a posted document's own entry put its receivable (debit) or
 *  payable (credit) on, so that settling it — a payment, a credit note —
 *  moves the same account the document moved, whatever the partner's kind or
 *  override says today. `null` when the document has no posted entry or its
 *  entry has no such line. */
export async function settledAccountOf(
  tx: Tx,
  orgId: string,
  side: 'receivable' | 'payable',
  source: string,
  sourceId: string,
): Promise<{ accountId: string } | null> {
  const [line] = await tx
    .select({ accountId: journalLines.accountId })
    .from(journalLines)
    .innerJoin(
      journalEntries,
      and(eq(journalEntries.orgId, journalLines.orgId), eq(journalEntries.id, journalLines.journalEntryId)),
    )
    .innerJoin(
      chartOfAccounts,
      and(eq(chartOfAccounts.orgId, journalLines.orgId), eq(chartOfAccounts.id, journalLines.accountId)),
    )
    .where(
      and(
        eq(journalEntries.orgId, orgId),
        eq(journalEntries.source, source),
        eq(journalEntries.sourceId, sourceId),
        isNull(journalEntries.deletedAt),
        side === 'receivable'
          ? and(eq(chartOfAccounts.accountType, 'asset_receivable'), gt(journalLines.debitHalalas, 0))
          : and(eq(chartOfAccounts.accountType, 'liability_payable'), gt(journalLines.creditHalalas, 0)),
      ),
    )
    .orderBy(asc(journalLines.sort))
    .limit(1)
  return line ? { accountId: line.accountId } : null
}

/** The counterparty side of a new customer document (an invoice, a debit
 *  note): the partner's id to write on the entry and its receivable line, the
 *  receivable to debit, and the due date — from the customer's payment term
 *  when it has one (Odoo computes `invoice_date_due` from the term), else the
 *  document's own due date, else the document date (immediate). A customer
 *  with no partner row keeps its `customers` id on the entry, which readers
 *  resolve through `partners.customer_id`. */
export async function customerDocumentPosting(
  tx: Tx,
  orgId: string,
  customerId: string | null,
  documentDate: string,
  ownDueDate: string | null,
): Promise<{
  partnerId: string | null
  receivable: ReturnType<typeof receivableTarget>
  dueDate: string
}> {
  const partner = await partnerFor(tx, { orgId, customerId })
  return {
    partnerId: partner?.id ?? customerId,
    receivable: receivableTarget(partner),
    dueDate: partner?.paymentTerm ? computeDueDate(documentDate, partner.paymentTerm) : (ownDueDate ?? documentDate),
  }
}

/** The partner id to write on a posting about a customer or a supplier: the
 *  partner's own id, else the back-reference id itself (see above). */
export async function partnerIdFor(
  tx: Tx,
  ref: { orgId: string } & ({ customerId: string | null } | { supplierId: string | null }),
): Promise<string | null> {
  const partner = await partnerFor(tx, ref)
  if (partner) return partner.id
  return 'customerId' in ref ? ref.customerId : ref.supplierId
}

/** The receivable a settlement of a customer document credits (a payment, a
 *  credit note): the account that document's own entry debited, else the
 *  individual receivable — where every customer document posted before
 *  F1-05 went. */
export async function documentReceivable(
  tx: Tx,
  orgId: string,
  source: string,
  sourceId: string,
): Promise<{ accountId: string } | { role: 'receivableIndividual' }> {
  return (await settledAccountOf(tx, orgId, 'receivable', source, sourceId)) ?? { role: 'receivableIndividual' }
}

/** The counterparty side of a new vendor document (a bill, a goods receipt):
 *  the partner's id, the payable to credit (its own account, else the default
 *  payable), and the due date from the vendor's payment term, else the
 *  document's own, else the document date. */
export async function supplierDocumentPosting(
  tx: Tx,
  orgId: string,
  supplierId: string | null,
  documentDate: string,
  ownDueDate: string | null,
): Promise<{ partnerId: string | null; payable: ReturnType<typeof payableTarget>; dueDate: string }> {
  const partner = await partnerFor(tx, { orgId, supplierId })
  return {
    partnerId: partner?.id ?? supplierId,
    payable: payableTarget(partner),
    dueDate: partner?.supplierPaymentTerm
      ? computeDueDate(documentDate, partner.supplierPaymentTerm)
      : (ownDueDate ?? documentDate),
  }
}

/** The payable a payment of a vendor bill debits: the account the bill's own
 *  entry credited, else — a bill on a purchase order its goods receipts
 *  already accrued, which posted no payable line of its own — the account
 *  those receipts' entries credited, so the payment clears the accrual the
 *  receipt opened even when the vendor's payable override changed since.
 *  Only when neither exists, the vendor's payable today. */
export async function documentPayable(
  tx: Tx,
  orgId: string,
  supplierId: string | null,
  source: string,
  sourceId: string,
): Promise<ReturnType<typeof payableTarget>> {
  return (
    (await settledAccountOf(tx, orgId, 'payable', source, sourceId)) ??
    (source === 'supplier_bill' ? await receiptAccruedPayableOf(tx, orgId, sourceId) : null) ??
    payableTarget(await partnerFor(tx, { orgId, supplierId }))
  )
}

/** The payable the goods receipts of a bill's purchase order credited
 *  (`source = 'goods_receipt'`, `ref` = the order's code, as
 *  `modules/procurement/procurement.service.ts` posts them and
 *  `matchBillPayment` in `modules/payables/payables.service.ts` finds them):
 *  the oldest receipt payable line still open, else the oldest one. `null`
 *  for a bill with no order, no cleared accrual, or no receipt entry. */
async function receiptAccruedPayableOf(
  tx: Tx,
  orgId: string,
  billId: string,
): Promise<{ accountId: string } | null> {
  const [bill] = await tx
    .select({ code: purchaseOrders.code, cleared: supplierBills.accrualClearedHalalas })
    .from(supplierBills)
    .innerJoin(
      purchaseOrders,
      and(eq(purchaseOrders.orgId, supplierBills.orgId), eq(purchaseOrders.id, supplierBills.purchaseOrderId)),
    )
    .where(and(eq(supplierBills.orgId, orgId), eq(supplierBills.id, billId)))
    .limit(1)
  if (!bill || bill.cleared <= 0) return null
  const [line] = await tx
    .select({ accountId: journalLines.accountId })
    .from(journalLines)
    .innerJoin(
      journalEntries,
      and(eq(journalEntries.orgId, journalLines.orgId), eq(journalEntries.id, journalLines.journalEntryId)),
    )
    .innerJoin(
      chartOfAccounts,
      and(eq(chartOfAccounts.orgId, journalLines.orgId), eq(chartOfAccounts.id, journalLines.accountId)),
    )
    .leftJoin(
      journalLineReconcileState,
      and(
        eq(journalLineReconcileState.orgId, journalLines.orgId),
        eq(journalLineReconcileState.journalLineId, journalLines.id),
      ),
    )
    .where(
      and(
        eq(journalEntries.orgId, orgId),
        eq(journalEntries.source, 'goods_receipt'),
        eq(journalEntries.ref, bill.code),
        isNull(journalEntries.deletedAt),
        eq(chartOfAccounts.accountType, 'liability_payable'),
        gt(journalLines.creditHalalas, 0),
      ),
    )
    .orderBy(
      /* Open lines (no state row yet counts as open) before settled ones. */
      sql`case when coalesce(${journalLineReconcileState.amountResidualHalalas}, -1) <> 0 then 0 else 1 end`,
      asc(journalEntries.entryDate),
      asc(journalEntries.id),
      asc(journalLines.sort),
    )
    .limit(1)
  return line ? { accountId: line.accountId } : null
}
