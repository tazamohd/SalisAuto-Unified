// Design: project/workshop-flow/Receivables.dc.html
import { useMemo, useState } from 'react'
import { INVOICE_PAYABLE_STATUSES, type AgingBucket, type AgingPartnerRow } from '@contract'
import { isInvoiceOverdue } from '@contract/rules/overdue'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { formatSar, Money } from '@/components/ui/Money'
import { Card } from '@/components/ui/Card'
import { KpiCard } from '@/components/ui/KpiCard'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { StatusChip } from '@/components/ui/StatusChip'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  MobileCardHeader,
  MobileCardRow,
  MobileFilterDrawer,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { useAging, useInvoicesSummary } from './useFinanceReports'
import { BUCKET_LABEL, isOverdue } from './AgingPanel'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

/** Accounts Receivable — outstanding customer invoices, read live from
 *  `invoices`, laid out as the workshop-flow board `Receivables{,.Mobile}.dc.html`.
 *
 *  The board is four ageing tiles that filter an accounts list, then the
 *  accounts. Here:
 *  - the four tiles (0–30, 31–60, 61–90, 90+) are the server's ageing report
 *    (`GET /accounting/reports/aging`), which buckets every open invoice in SQL
 *    as of the server's own calendar date. The «0–30» tile prints the server's
 *    not-yet-due and 1–30-days-overdue balances as one tile; nothing is summed
 *    from invoice rows in the browser.
 *  - the accounts list is the report's per-customer split: each customer's
 *    open balance (the server's) and the age of their oldest money.
 *  - the board's credit limit, credit terms, last reminder, «Hold credit» and
 *    «Statement» have nothing behind them (the schema has no credit terms or
 *    hold, and there is no statement document), so they are said to be not
 *    available yet — not drawn as zeros or invented figures.
 *
 *  Below, the invoice-level list stays, read from the whole register and not
 *  its first page, holding only invoices that can still be paid
 *  (`INVOICE_PAYABLE_STATUSES`) — the statuses «Open invoices» counts, so a
 *  draft, a cancelled or a credited invoice is in neither. The
 *  API names its fields differently from the design-bundle fixture
 *  (`customerName`/`dueDate`/`code` vs. `cust`/`due`/`id`), so each row reads
 *  whichever shape is present. The per-row amount is
 *  `invoiceMoney(row).balanceHalalas` — the server's own total-minus-paid.
 *  Whether a row is overdue is the contract's one rule (`isInvoiceOverdue`),
 *  and "Days overdue" is that row's own arithmetic, both against today in the
 *  workshop's calendar — never the browser's. The KPI row shows the real
 *  `outstandingHalalas` total, and «Open invoices» is the server's count over
 *  the statuses still collectable (`INVOICE_PAYABLE_STATUSES`), not the rows
 *  this page loaded. `GET /invoices/summary` has no current/overdue split, so
 *  none is invented. The board's «Suggestion only» card has no source and is
 *  a `NotAvailable` region. */

type InvoiceRow = RowOf<'invoices'> & {
  customerName?: string
  dueDate?: string
  code?: string
  status?: string
}

/** Where one open invoice stands against its due date, and its label — an
 *  English source string for `t()`, so the chip never translates a value. */
type AgeStatus = 'current' | 'overdue'
const AGE_STATUS_LABEL: Record<AgeStatus, string> = { current: 'Current', overdue: 'Overdue' }

function customerNameOf(row: InvoiceRow): string {
  return row.customerName ?? row.cust ?? ''
}

function dueDateOf(row: InvoiceRow): string {
  return row.dueDate ?? row.due ?? ''
}

function invoiceCodeOf(row: InvoiceRow): string {
  return row.code ?? row.id ?? ''
}

/** Whole calendar days from the due date to `today`, both `YYYY-MM-DD`. Zero
 *  when nothing has passed or there is no due date to count from. */
function daysOverdue(dueDate: string, today: string): number {
  const days = (Date.parse(today) - Date.parse(dueDate)) / 86_400_000
  return days > 0 ? Math.floor(days) : 0
}

/** The board's four ageing columns over the server's five buckets. */
export const BOARD_BUCKETS: { id: string; label: string; from: readonly AgingBucket[] }[] = [
  { id: 'b1', label: '0–30 days', from: ['current', 'd1_30'] },
  { id: 'b2', label: '31–60 days', from: ['d31_60'] },
  { id: 'b3', label: '61–90 days', from: ['d61_90'] },
  { id: 'b4', label: 'Over 90 days', from: ['d90_plus'] },
]

const bucketBalance = (
  buckets: readonly { bucket: AgingBucket; balanceHalalas: number }[],
  from: readonly AgingBucket[],
) => buckets.filter((b) => from.includes(b.bucket)).reduce((sum, b) => sum + b.balanceHalalas, 0)

const OLDEST_FIRST: readonly AgingBucket[] = ['d90_plus', 'd61_90', 'd31_60', 'd1_30', 'current']

/** The oldest bucket carrying money for this account, in the server's own
 *  bucket vocabulary. */
function oldestBucket(row: AgingPartnerRow): AgingBucket | null {
  return OLDEST_FIRST.find((id) => row.buckets.some((b) => b.bucket === id && b.balanceHalalas > 0)) ?? null
}

export function AccountsReceivable() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Receivables') })
  const { data: invoices = [], isLoading, isError, error, refetch } = useWholeCollection('invoices')
  const summary = useInvoicesSummary({})
  const aging = useAging({ side: 'receivable' })
  const [filter, setFilter] = useState<'all' | 'current' | 'overdue'>('all')
  const [bucket, setBucket] = useState('')

  const today = workshopToday(useWorkshopTimeZone())

  const rows = useMemo(
    () =>
      (invoices as readonly InvoiceRow[])
        .filter((r) => (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(r.status))
        .map((r) => {
          const late = isInvoiceOverdue({ dueDate: dueDateOf(r), status: r.status, today })
          return {
            customer: customerNameOf(r),
            invoice: invoiceCodeOf(r),
            amountHalalas: invoiceMoney(r).balanceHalalas,
            dueDate: dueDateOf(r),
            daysOverdue: late ? daysOverdue(dueDateOf(r), today) : 0,
            status: (late ? 'overdue' : 'current') as AgeStatus,
          }
        }),
    [invoices, today],
  )

  const filtered = filter === 'all' ? rows : rows.filter((r) => r.status === filter)

  const s = summary.data
  const openCount = s
    ? s.byStatus
        .filter((row) => (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(row.status))
        .reduce((sum, row) => sum + row.count, 0)
    : null
  const kpis = [
    { label: t('Total Outstanding'), value: s ? formatSar(fromHalalas(s.outstandingHalalas)) : '—', icon: 'DollarSign', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Total Invoiced'), value: s ? formatSar(fromHalalas(s.invoicedHalalas)) : '—', icon: 'FileText', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('Collected'), value: s ? formatSar(fromHalalas(s.paidHalalas)) : '—', icon: 'CheckCircle', bg: 'var(--tint-navy)', fg: 'var(--text-heading)' },
    { label: t('Open Invoices'), value: openCount === null ? '—' : String(openCount), icon: 'Clock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  ]

  const columns: Column<(typeof rows)[number]>[] = [
    { header: 'Customer', cell: (r) => <span className="font-medium text-heading">{r.customer}</span> },
    { header: 'Invoice', cell: (r) => r.invoice, code: true },
    { header: 'Amount', cell: (r) => <span dir="ltr" className="font-mono font-medium text-heading">{formatSar(fromHalalas(r.amountHalalas))}</span>, className: 'text-end' },
    /* Through the shared formatter: the fixture carries a pre-formatted
     * English date and the server an ISO one, and either read as English on
     * an Arabic page. A missing date stays the em dash rather than becoming
     * a date that is not there. */
    { header: 'Due Date', cell: (r) => <span dir="ltr" className="font-mono text-muted">{r.dueDate ? formatDate(r.dueDate, language) : '—'}</span> },
    { header: 'Days Overdue', cell: (r) => <span dir="ltr" className="font-mono text-heading">{r.daysOverdue || '—'}</span>, className: 'text-end' },
    { header: 'Status', cell: (r) => (
      <StatusChip tone={r.status === 'overdue' ? 'attention' : 'progress'}>{t(AGE_STATUS_LABEL[r.status])}</StatusChip>
    ) },
  ]

  /* The three status chips. Beside the invoice heading on desktop; on a
   * phone they are the body of the header's filter drawer, so the heading
   * row does not wrap into two lines above the cards. */
  const statusFilter = (
    <ChipGroup label={t('Status')}>
      {(['all', 'current', 'overdue'] as const).map((f) => (
        <Chip
          key={f}
          label={t(f === 'all' ? 'All' : f === 'current' ? 'Current' : 'Overdue')}
          selected={filter === f}
          onToggle={() => setFilter(f)}
        />
      ))}
    </ChipGroup>
  )

  if (isLoading) return <Loading label={t('Loading receivables…')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="DollarSign"
            title="Receivables"
            subtitle={t('Customer credit accounts and aging')}
            actions={<MobileFilterDrawer label="Filters">{statusFilter}</MobileFilterDrawer>}
          />
          <MobileTotals label="Totals" items={kpis.map((k) => ({ label: k.label, value: k.value }))} />
        </>
      ) : (
        <>
          <PageHeader
            title="Receivables"
            titleEn="Receivables"
            subtitle="Customer credit accounts and aging"
            breadcrumb={[{ label: 'Invoices', to: '/invoices' }, { label: 'Receivables' }]}
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} mono />
            ))}
          </div>
        </>
      )}

      <AgingBuckets
        data={aging.data}
        isLoading={aging.isLoading}
        error={aging.error}
        onRetry={() => void aging.refetch()}
        selected={bucket}
        onSelect={setBucket}
      />

      <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />

      <CustomerAccounts partners={aging.data?.partners ?? []} loaded={Boolean(aging.data)} selected={bucket} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-heading">{t('Outstanding Invoices')}</h2>
        {isMobile ? null : statusFilter}
      </div>

      <DataTable
        caption="Outstanding receivable invoices"
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.invoice}
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              title={r.customer}
              trailing={
                <StatusChip tone={r.status === 'overdue' ? 'attention' : 'progress'}>{t(AGE_STATUS_LABEL[r.status])}</StatusChip>
              }
            />
            <MobileCardRow label={t('Invoice')}><span dir="ltr" className="font-mono">{r.invoice}</span></MobileCardRow>
            <MobileCardRow label={t('Amount')}><span dir="ltr" className="font-semibold">{formatSar(fromHalalas(r.amountHalalas))}</span></MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="FileText" title={t('No outstanding invoices')} />}
      />
    </div>
  )
}

type AgingData = NonNullable<ReturnType<typeof useAging>['data']>

/** The four ageing tiles. Each figure is the server's; picking one filters the
 *  accounts list to the customers carrying money in it. Overdue tiles take the
 *  orange tint, never colour alone: the tile carries its age in words. */
function AgingBuckets({
  data,
  isLoading,
  error,
  onRetry,
  selected,
  onSelect,
}: {
  data: AgingData | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  selected: string
  onSelect: (id: string) => void
}) {
  const { t } = usePreferences()
  if (isLoading) return <Loading label={t('Loading the aging report…')} inline />
  if (error) return <ErrorState description={error.message} onRetry={onRetry} />
  if (!data) {
    return (
      <NotAvailable
        title="Ageing is not available yet"
        reason="The ageing buckets are read from the live server, and this build is not connected to it."
      />
    )
  }
  return (
    <section aria-label={t('Receivables ageing')} className="flex flex-col gap-2">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-4">
        {BOARD_BUCKETS.map((b) => {
          const halalas = bucketBalance(data.buckets, b.from)
          const warn = b.id !== 'b1' && b.from.some((id) => isOverdue(id)) && halalas > 0
          const on = selected === b.id
          return (
            <li key={b.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(on ? '' : b.id)}
                className={cn(
                  'flex w-full flex-col gap-1 rounded-xl border p-3.5 text-start',
                  on ? 'border-2 border-salis-blue' : 'border-border',
                  warn ? 'bg-[var(--tint-orange)] text-salis-orange-ink' : 'bg-surface text-heading',
                )}
              >
                <span className="text-xs font-semibold">{t(b.label)}</span>
                <Money halalas={halalas} className="text-base font-bold" />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="m-0 text-[11px] text-muted">
        {t('These are invoices outstanding, not the receivables ledger balance, which also carries receipts not yet matched to an invoice.')}
      </p>
    </section>
  )
}

/** The board's accounts list on what the server holds: each customer's open
 *  balance and the age of their oldest money. Credit limits, credit terms, the
 *  last reminder, «Hold credit» and «Statement» have no backing in the API and
 *  are said so once, rather than as a column of dashes. */
function CustomerAccounts({
  partners,
  loaded,
  selected,
}: {
  partners: readonly AgingPartnerRow[]
  loaded: boolean
  selected: string
}) {
  const { t } = usePreferences()
  const from = BOARD_BUCKETS.find((b) => b.id === selected)?.from
  const rows = from ? partners.filter((p) => bucketBalance(p.buckets, from) > 0) : partners
  return (
    <section aria-label={t('Customer accounts')} className="flex flex-col gap-3">
      <h2 className="text-base font-bold text-heading">{t('Customer accounts')}</h2>
      <NotAvailable
        title="Credit limits, credit terms, Hold credit and Statement are not available yet"
        reason="The workshop's server keeps no credit terms or limit per customer and no statement document, so they are not drawn."
      />
      {!loaded ? null : rows.length === 0 ? (
        <EmptyState icon="Users" title={t('No accounts in this bucket')} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((row) => {
            const oldest = oldestBucket(row)
            return (
              <li key={row.partnerId ?? row.partnerName}>
                <Card className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3.5">
                  <span className="min-w-0 font-medium text-heading">{row.partnerName}</span>
                  <span className="flex flex-wrap items-center gap-3 text-sm">
                    {oldest ? <span className="text-muted">{t(BUCKET_LABEL[oldest])}</span> : null}
                    <Money
                      halalas={from ? bucketBalance(row.buckets, from) : row.totalHalalas}
                      className="font-semibold text-heading"
                    />
                  </span>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
