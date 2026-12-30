/** Finance reports: the rules that turn the aggregate sums into the invoice
 *  summary, the VAT return, the trial balance and net income by year (§A10,
 *  F-028).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the report. Queries live in
 *  `finance-reports.repository.ts`; the route has already checked the grant
 *  (`invoices:v` or `accounting:v`) and parsed the range and status filter.
 *  Money stays integer halalas throughout: nothing here divides by 100, and
 *  nothing is smoothed — an imbalance is reported, not forced to tie.
 */
import { INVOICE_NON_SALE_STATUSES, INVOICE_PAYABLE_STATUSES, type DataScope } from '@salis/contract'
import { VAT_RATE_BPS } from '@salis/contract/rules'
import { dayInZone, orgTimeZoneForCaller } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import { hasPermission } from '../../security/permissions'
import { num } from './finance-statements.service'
import * as repo from './finance-reports.repository'
import type { DateRange } from './finance-reports.repository'

export type { DateRange } from './finance-reports.repository'

/* -------------------------------------------------------- invoice summary */

/** The scopes `r_branch` does not narrow to one branch. */
const WHOLE_ORG_SCOPES: ReadonlySet<DataScope> = new Set(['platform', 'all', 'org'])

/** The issued credit and debit notes of a range, by the day each was issued. */
async function notesOf(tx: Tx, range: DateRange, timeZone: string) {
  return {
    credit: await repo.creditNoteOutputVat(tx, range, timeZone),
    debit: await repo.debitNoteOutputVat(tx, range, timeZone),
  }
}

/** What happened in a dated period, each figure by its own date: notes by the
 *  day the note was issued, cash by the day it was paid.
 *
 *  The summary's headline describes the invoices ISSUED in the period, so its
 *  `paidHalalas` and `creditedHalalas` are everything ever paid and credited
 *  on those invoices, whenever that happened. That answers "how are March's
 *  invoices doing", not "what did we collect in March". These figures answer
 *  the second question and do not change once the period is over.
 *
 *  `netInvoicedHalalas` is invoiced plus debit notes less credit notes: the
 *  VAT return's gross sales when the organization keeps Riyadh time. None of
 *  these is recognized revenue, which only the ledger reports.
 *
 *  The three cash figures need `payments:v`, the grant the payments list is
 *  behind, and are null without it: a role that may read invoices (the call
 *  centre) is not thereby shown the workshop's takings. A caller confined to one
 *  branch gets the cash of that branch's invoices, whichever branch took it. */
export async function periodActivity(
  tx: Tx,
  principal: Principal,
  range: DateRange,
  invoicedHalalas: number,
  timeZone: string,
  notes?: Awaited<ReturnType<typeof notesOf>>,
) {
  const { credit, debit } = notes ?? (await notesOf(tx, range, timeZone))
  const readCash = WHOLE_ORG_SCOPES.has(principal.scope) ? repo.customerCash : repo.customerCashForBranch
  const cash = hasPermission(principal, 'payments', 'v') ? await readCash(tx, range) : null
  return {
    creditNoteCount: num(credit?.count),
    creditNoteHalalas: num(credit?.gross),
    debitNoteCount: num(debit?.count),
    debitNoteHalalas: num(debit?.gross),
    netInvoicedHalalas: invoicedHalalas + num(debit?.gross) - num(credit?.gross),
    receivedHalalas: cash === null ? null : num(cash?.received),
    refundedHalalas: cash === null ? null : num(cash?.refunded),
    collectedHalalas: cash === null ? null : num(cash?.received) - num(cash?.refunded),
  }
}

/** The period's invoiced, paid, outstanding and VAT totals over every invoice
 *  in scope, with the split by status. */
export async function invoiceSummary(tx: Tx, principal: Principal, range: DateRange, status: string | null) {
  /* The range is over the day each invoice was issued, as the VAT return's is.
   * Its days, and today, are the organization's own calendar days. */
  const timeZone = await orgTimeZoneForCaller(tx, principal)
  /* Two sources, one answer. Without a date range the figures come from
   * `invoice_summary_rollup` (DEF-012, drizzle/0129): totals kept per
   * (org, branch, status) by triggers on `invoices` in the same
   * transaction as every invoice write, so this reads a handful of rows
   * instead of aggregating every invoice. The rollup carries the same
   * p_tenant and r_branch policies as `invoices`, so the rows this
   * principal sees sum to exactly the invoices it would have aggregated.
   *
   * The live aggregate stays for the two cases the rollup cannot answer:
   * a `from`/`to` range (the rollup holds no dates; the range bounds the
   * scan), and a `self`-scoped customer, whose view of `invoices` is
   * narrowed by customer, a column the rollup does not carry — the rollup
   * denies that scope outright, so reading it would report zero. */
  const byStatus =
    range.from === null && range.to === null && principal.scope !== 'self'
      ? await repo.summaryFromRollup(tx, status)
      : await repo.summaryFromInvoices(tx, range, status, timeZone)
  /* The headline is what was billed. Without a status filter it leaves out
   * the statuses that are not a sale (INVOICE_NON_SALE_STATUSES: draft,
   * pending clearance, rejected, cancelled) — a cancelled draft used to be
   * counted as invoiced revenue, and a draft as money owed. The split below
   * still lists every status, so nothing disappears from the report; it
   * just stops being added into the totals. A caller that asks for one
   * status explicitly gets that status's totals, whatever it is. */
  const excluded: readonly string[] = status ? [] : INVOICE_NON_SALE_STATUSES
  /* What is still owed, and the late part of it. The headline is what was
   * billed, settled invoices included; these are the invoices a customer can
   * still pay. Late is judged on the organization's own day, by the same rule
   * the invoice list uses. */
  const payable = byStatus.filter((row) => (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(row.status))
  const overdue = await repo.overdueInvoices(tx, range, status, dayInZone(timeZone), timeZone)
  const billed = byStatus.filter((row) => !excluded.includes(row.status))
  const total = (field: keyof (typeof byStatus)[number]) =>
    billed.reduce((sum, row) => sum + num(row[field] as number), 0)
  const totals = {
    count: total('count'),
    invoiced: total('invoiced'),
    subtotal: total('subtotal'),
    vat: total('vat'),
    discount: total('discount'),
    paid: total('paid'),
    credited: total('credited'),
    outstanding: total('outstanding'),
  }
  /* Only for a dated request over whole sales. A status picks out invoices, and
   * a note or a payment has no invoice status to match; a customer reading
   * their own invoices is not shown the workshop's cash position. The same
   * holds for the notes' VAT, dated request or not. */
  const wholeSales = status === null && principal.scope !== 'self'
  const notes = wholeSales ? await notesOf(tx, range, timeZone) : null
  const dated = range.from !== null || range.to !== null
  const period =
    dated && notes ? await periodActivity(tx, principal, range, totals.invoiced, timeZone, notes) : null

  return {
    range,
    /** Notes and cash by their own dates; null when the request is not for a
     *  dated period of all sales. */
    period,
    count: num(totals?.count),
    invoicedHalalas: num(totals?.invoiced),
    subtotalHalalas: num(totals?.subtotal),
    /** VAT on the invoices alone. */
    vatHalalas: num(totals?.vat),
    /** Output VAT as the VAT return nets it: that, plus issued debit notes less
     *  issued credit notes. Null where notes cannot be placed, as `period` is. */
    outputVatHalalas: notes ? num(totals?.vat) + num(notes.debit?.output_vat) - num(notes.credit?.output_vat) : null,
    discountHalalas: num(totals?.discount),
    paidHalalas: num(totals?.paid),
    creditedHalalas: num(totals?.credited),
    outstandingHalalas: num(totals?.outstanding),
    /** The statuses listed in `byStatus` but left out of the totals above. */
    excludedStatuses: [...excluded],
    /** How many invoices still carry money owed (the payable statuses). */
    payableCount: payable.reduce((sum, row) => sum + num(row.count), 0),
    /** What those invoices still owe, in halalas. */
    payableOutstandingHalalas: payable.reduce((sum, row) => sum + num(row.outstanding), 0),
    /** How many of them are late, by the one shared overdue rule. */
    overdueCount: num(overdue?.count),
    /** What the late ones owe, in halalas. */
    overdueHalalas: num(overdue?.outstanding),
    byStatus: byStatus.map((row) => ({
      status: row.status,
      count: num(row.count),
      invoicedHalalas: num(row.invoiced),
      outstandingHalalas: num(row.outstanding),
    })),
  }
}

/* ------------------------------------------------------------- VAT return */

/** Output VAT for a filing period, net of credit notes and plus debit notes,
 *  each by its own tax point, and input VAT from posted supplier bills. The
 *  rules are written out on the route (`GET /accounting/tax/return`). */
export async function taxReturn(tx: Tx, range: DateRange) {
  const row = await repo.invoiceOutputVat(tx, range)
  const credit = await repo.creditNoteOutputVat(tx, range)
  const debit = await repo.debitNoteOutputVat(tx, range)

  /* ── BLK-013 pack S: accounts payable & refunds ── */
  const input = await repo.supplierBillInputVat(tx, range)
  const inputVatHalalas = num(input?.vat)
  const outputVatHalalas = num(row?.output_vat) + num(debit?.output_vat) - num(credit?.output_vat)
  /* ── end pack S ── */

  return {
    range,
    taxPoint: 'issuedAt' as const,
    taxPointTimeZone: repo.TAX_TIME_ZONE,
    /* The rate tax_halalas was computed with at issue. Invoices store no
     * rate, so this is the contract's standard rate — never the env. */
    rateBps: VAT_RATE_BPS,
    rateSource: 'contract-standard-rate' as const,
    invoiceCount: num(row?.count),
    /* Plus issued debit notes, net of issued credit notes, in the period
     * (see the route's doc comment). */
    taxableSalesHalalas: num(row?.taxable) + num(debit?.taxable) - num(credit?.taxable),
    grossSalesHalalas: num(row?.gross) + num(debit?.gross) - num(credit?.gross),
    outputVatHalalas,
    /* The two halves the net figures above are made of. */
    invoicedTaxableSalesHalalas: num(row?.taxable),
    invoicedOutputVatHalalas: num(row?.output_vat),
    creditNoteCount: num(credit?.count),
    creditNoteTaxableHalalas: num(credit?.taxable),
    creditNoteGrossHalalas: num(credit?.gross),
    creditNoteVatHalalas: num(credit?.output_vat),
    debitNoteCount: num(debit?.count),
    debitNoteTaxableHalalas: num(debit?.taxable),
    debitNoteGrossHalalas: num(debit?.gross),
    debitNoteVatHalalas: num(debit?.output_vat),
    /* ── BLK-013 pack S: accounts payable & refunds ──
     * Input VAT is recorded now, on supplier bills (see the route's doc
     * comment). */
    inputVatModelled: true,
    inputVatStatus: 'recorded' as const,
    inputVatSource: 'supplier-bills-by-bill-date' as const,
    inputVatReason:
      'Input VAT is the VAT on posted supplier bills dated in the period. Expenses recorded without a supplier bill carry no VAT split and contribute none.',
    inputVatHalalas,
    supplierBillCount: num(input?.count),
    inputTaxablePurchasesHalalas: num(input?.net),
    netVatPayableHalalas: outputVatHalalas - inputVatHalalas,
    /* ── end pack S ── */
  }
}

/* ---------------------------------------------------------- trial balance */

/** The trial balance over the chart of accounts, the balance-sheet identity,
 *  a P&L roll-up and the journal roll-up. Computed, never forced to tie. */
export async function trialBalance(tx: Tx) {
  const accounts = await repo.trialBalanceAccounts(tx)
  const byClass = await repo.balancesByClass(tx)
  const journal = await repo.journalRollup(tx)

  const assets = num(byClass?.assets)
  const liabilities = num(byClass?.liabilities)
  const equity = num(byClass?.equity)
  const revenue = num(byClass?.revenue)
  const expense = num(byClass?.expense)

  const totalDebit = assets + expense
  const totalCredit = liabilities + equity + revenue
  const liabilitiesPlusEquity = liabilities + equity

  return {
    accounts: accounts.map((r) => ({
      code: r.code,
      name: r.name,
      type: r.type,
      debitHalalas: num(r.debit),
      creditHalalas: num(r.credit),
    })),
    /* The full trial balance. Not forced to balance: `balanced` is the
     * honest answer, and it is false for the seeded ledger. */
    totals: {
      debitHalalas: totalDebit,
      creditHalalas: totalCredit,
      differenceHalalas: totalDebit - totalCredit,
    },
    balanced: totalDebit === totalCredit,
    /* The balance-sheet identity, Assets = Liabilities + Equity. F-008: the
     * seed is out by SAR 257,050, and `differenceHalalas` says so. */
    balanceSheet: {
      assetsHalalas: assets,
      liabilitiesHalalas: liabilities,
      equityHalalas: equity,
      liabilitiesPlusEquityHalalas: liabilitiesPlusEquity,
      differenceHalalas: assets - liabilitiesPlusEquity,
      balanced: assets === liabilitiesPlusEquity,
    },
    profitAndLoss: {
      revenueHalalas: revenue,
      expenseHalalas: expense,
      netHalalas: revenue - expense,
    },
    journal: {
      postedDebitHalalas: num(journal?.posted_debit),
      postedCreditHalalas: num(journal?.posted_credit),
      postedCount: num(journal?.posted_count),
      draftCount: num(journal?.draft_count),
    },
  }
}

/* ---------------------------------------------------- net income by year */

/** Net income per calendar year of `entry_date`, from the posted ledger with
 *  the year-end close left out. Retained earnings itself is not derived here;
 *  the route's doc comment says why. */
export async function netIncomeByYear(tx: Tx, range: DateRange) {
  const yearRows = await repo.netIncomeYears(tx, range)

  const years = yearRows.map((row) => {
    const revenue = num(row.revenue)
    const expense = num(row.expense)
    return {
      year: num(row.year),
      revenueHalalas: revenue,
      expenseHalalas: expense,
      netIncomeHalalas: revenue - expense,
      entryCount: num(row.entry_count),
    }
  })

  return {
    range,
    years,
    /* Said out loud so a client cannot read the absence of a column as
     * "it is zero".
     *
     * Two of the three became true in finance F2-08: `3100 Retained Earnings`
     * is an account the year-end close posts to, and `year_end_closes`
     * records every closed fiscal year. Neither is reported *here* —
     * `GET /accounting/year-end-closes` is the register, and the balance
     * comes with it — because the years below are grouped by the calendar
     * year of `entry_date` while a close belongs to a fiscal year, and
     * with `finance.fiscalYearStartMonth` set (D-001) those are not the
     * same buckets. A screen reads both endpoints rather than this one
     * pretending the buckets line up.
     *
     * Dividends are still nowhere in the schema, so that one stays
     * false — and stays a `false` rather than a zero. */
    retainedEarningsTracked: true,
    dividendsTracked: false,
    periodClosesTracked: true,
  }
}
