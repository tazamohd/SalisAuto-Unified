// Design: project/workshop-flow/RevenueReport.dc.html
// Design (phone): project/workshop-flow/RevenueReport.Mobile.dc.html
import { useMemo, useState } from 'react'
import { Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { PageHeader } from '@/components/ui/PageHeader'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { BillingPhoneFrame } from '@/screens/finance/billing-phone-parts'
import { Input } from '@/components/ui/Input'
import { Money, formatSar } from '@/components/ui/Money'
import { BarList } from '@/components/ui/Charts'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { Select } from '@/components/ui/Select'
import { isLive } from '@/data/repository'
import { InvoiceStatusBadge } from '@/screens/finance/Invoices'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import {
  AggregateGapNotice,
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
  ServerTotalsNote,
} from '../ReportControls'
import { AGGREGATE_GAP, downloadCsv, inDateRange, rowDateIso, toCsv } from '../reporting'
import { useInvoicesSummary } from '../useFinanceReports'

/* ═══════════════════════════════════════════ SalesReports — revenue ═══════ */

type Invoice = RowOf<'invoices'>

const SALES_STATUSES = ['all', 'draft', 'unpaid', 'partial', 'paid', 'overdue', 'cancelled'] as const

export function SalesReports() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: invoices = [], isLoading, error, refetch } = useCollection('invoices')

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<(typeof SALES_STATUSES)[number]>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return invoices
      .filter((invoice) => (status === 'all' ? true : invoice.status === status))
      .filter((invoice) =>
        needle ? [invoice.id, invoice.cust].some((v) => String(v).toLowerCase().includes(needle)) : true,
      )
      .filter((invoice) => inDateRange(rowDateIso(invoice as unknown as Record<string, unknown>, 'issuedAt'), from, to))
  }, [invoices, query, status, from, to])

  /* Each bar is one invoice's server-computed total — never a sum. */
  const largest = useMemo(
    () =>
      [...rows]
        .map((invoice) => ({ label: String(invoice.id), value: fromHalalas(invoiceMoney(invoice).totalHalalas) }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8),
    [rows],
  )

  const exportRows = () => {
    const csv = toCsv(
      ['Invoice', 'Customer', 'Due', 'Status', 'Total (SAR)', 'Paid (SAR)', 'Balance (SAR)'],
      rows.map((invoice) => {
        const money = invoiceMoney(invoice)
        return [
          invoice.id,
          invoice.cust,
          invoice.due,
          invoice.status,
          fromHalalas(money.totalHalalas).toFixed(2),
          money.fromServer ? fromHalalas(money.paidHalalas).toFixed(2) : '',
          money.fromServer ? fromHalalas(money.balanceHalalas).toFixed(2) : '',
        ]
      }),
    )
    downloadCsv('sales-report.csv', csv)
  }

  const columns: Column<Invoice>[] = [
    { header: 'Invoice', cell: (i) => i.id, code: true },
    { header: 'Customer', cell: (i) => i.cust },
    { header: 'Due', cell: (i) => i.due },
    { header: 'Status', cell: (i) => <InvoiceStatusBadge status={i.status} /> },
    {
      header: 'Total',
      cell: (i) => <Money sar={fromHalalas(invoiceMoney(i).totalHalalas)} className="font-semibold" />,
    },
    { header: 'Paid', cell: (i) => <MoneyCell invoice={i} field="paidHalalas" /> },
    { header: 'Balance', cell: (i) => <MoneyCell invoice={i} field="balanceHalalas" tone /> },
  ]

  const salesToolbar = (
    <div className={isMobile ? 'flex flex-col gap-3' : 'flex flex-wrap items-end gap-3'}>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Invoice or customer')}
          aria-label={t('Search invoices')}
          inputSize="sm"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">{t('Status')}</span>
        <Select
          value={status}
          onChange={(event) => setStatus(event.target.value as (typeof SALES_STATUSES)[number])}
          aria-label={t('Filter by status')}
          size="md"
        >
          {SALES_STATUSES.map((value) => (
            <option key={value} value={value}>
              {value === 'all' ? t('All statuses') : t(value[0].toUpperCase() + value.slice(1))}
            </option>
          ))}
        </Select>
      </label>
      <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />
    </div>
  )

  if (isMobile) {
    return (
      /* `/sales-reports` is in `OWNS_MOBILE_CHROME` (RevenueReport.Mobile). */
      <BillingPhoneFrame backTo="/reports" title="Sales Reports">
        {isLive ? (
          <SalesSummaryPanel from={from} to={to} status={status === 'all' ? undefined : status} />
        ) : (
          <AggregateGapNotice endpoint={AGGREGATE_GAP.sales} />
        )}
        <Section title={t('Invoices')} toolbar={salesToolbar}>
          {error ? (
            <ErrorState description={error.message} onRetry={() => void refetch()} />
          ) : (
            <DataTable
              caption="Invoices in this sales report"
              columns={columns}
              rows={rows}
              rowKey={(i) => String(i.id)}
              loading={isLoading}
              mobileCard={(i) => (
                <>
                  <MobileCardHeader title={String(i.id)} code trailing={<InvoiceStatusBadge status={i.status} />} />
                  <MobileCardRow>{i.cust}</MobileCardRow>
                  <MobileCardRow label={t('Total')}>
                    <Money sar={fromHalalas(invoiceMoney(i).totalHalalas)} className="font-semibold text-heading" />
                  </MobileCardRow>
                  <MobileCardRow label={t('Balance')}>
                    <MoneyCell invoice={i} field="balanceHalalas" tone />
                  </MobileCardRow>
                </>
              )}
              empty={
                <EmptyState
                  icon="TrendingUp"
                  title={t('No invoices in range')}
                  description={t('No invoices match these filters.')}
                />
              }
            />
          )}
          <ServerScopeNote />
        </Section>
      </BillingPhoneFrame>
    )
  }

  return (
    <>
      <PageHeader
        title="Sales Reports"
        titleEn="Sales reports"
        subtitle="Revenue, VAT and receivable by invoice"
        breadcrumb={[{ label: 'Reports', to: '/reports' }, { label: 'Sales Reports' }]}
        secondaryActions={<ExportPrintActions onExport={exportRows} exportDisabled={rows.length === 0} />}
      />

      {isLive ? (
        <SalesSummaryPanel from={from} to={to} status={status === 'all' ? undefined : status} />
      ) : (
        <AggregateGapNotice endpoint={AGGREGATE_GAP.sales} />
      )}

      <Section
        title={t('Invoices')}
        subtitle={t('Every figure is the amount the server computed for that invoice')}
        toolbar={salesToolbar}
      >
        {error ? (
          <ErrorState description={error.message} onRetry={() => void refetch()} />
        ) : (
          <DataTable
            caption="Invoices in this sales report"
            columns={columns}
            rows={rows}
            rowKey={(i) => String(i.id)}
            loading={isLoading}
            mobileCard={(i) => (
              <>
                <MobileCardHeader title={String(i.id)} code trailing={<InvoiceStatusBadge status={i.status} />} />
                <MobileCardRow>{i.cust}</MobileCardRow>
                <MobileCardRow label={t('Total')}>
                  <Money sar={fromHalalas(invoiceMoney(i).totalHalalas)} className="font-semibold text-heading" />
                </MobileCardRow>
                <MobileCardRow label={t('Balance')}>
                  <MoneyCell invoice={i} field="balanceHalalas" tone />
                </MobileCardRow>
              </>
            )}
            empty={
              <EmptyState
                icon="TrendingUp"
                title={t('No invoices in range')}
                description={t('No invoices match these filters.')}
              />
            }
          />
        )}
        <ServerScopeNote />
      </Section>

      {largest.length > 0 ? (
        <Section title={t('Largest invoices')} subtitle={t('By the server’s total for each — not a period sum')}>
          <BarList rows={largest} />
        </Section>
      ) : null}
    </>
  )
}

/** The period totals, live only. On a build with an API this replaces the gap
 *  notice with the figures `GET /invoices/summary` computed for the selected
 *  range — invoiced, paid, outstanding and output VAT, each an integer-halala
 *  sum the server produced. The client renders them; it never adds up the rows.
 *  `financeReports` is null on the fixtures, so this never mounts there. */
function SalesSummaryPanel({
  from,
  to,
  status,
}: {
  from: string
  to: string
  status?: string
}) {
  const { t } = usePreferences()
  const query = useInvoicesSummary({ from: from || undefined, to: to || undefined, status })

  if (query.isLoading) {
    return (
      <Section title={t('Period totals')}>
        <Loading label={t('Summing the period…')} />
      </Section>
    )
  }
  if (query.error || !query.data) {
    return (
      <Section title={t('Period totals')}>
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Section>
    )
  }

  const s = query.data
  const stats: Stat[] = [
    {
      label: 'Invoiced',
      value: formatSar(fromHalalas(s.invoicedHalalas)),
      caption: `${s.count} ${t('invoices in range')}`,
      highlight: true,
    },
    { label: 'Paid', value: formatSar(fromHalalas(s.paidHalalas)), caption: 'Received', tone: 'info' },
    {
      label: 'Outstanding',
      value: formatSar(fromHalalas(s.outstandingHalalas)),
      caption: 'Still receivable',
      tone: 'warning',
    },
    { label: 'Output VAT', value: formatSar(fromHalalas(s.vatHalalas)), caption: 'On the period' },
  ]

  return (
    <>
      <ServerTotalsNote endpoint="GET /invoices/summary" />
      <StatRow stats={stats} />
      {s.byStatus.length ? (
        <Section title={t('Invoiced by status')} subtitle={t('The server’s total for each state')}>
          <BarList
            rows={s.byStatus.map((row) => ({
              //  `BarList` translates the whole label it is given, and an
              //  interpolated string is never a dictionary key, so the status is
              //  translated here or an Arabic reader gets the server's English
              //  token. The table's own status goes through `InvoiceStatusBadge`,
              //  which translates the same word, so the two now read alike.
              label: `${t(row.status)} (${row.count})`,
              value: fromHalalas(row.invoicedHalalas),
            }))}
          />
        </Section>
      ) : null}
    </>
  )
}

function MoneyCell({
  invoice,
  field,
  tone,
}: {
  invoice: Invoice
  field: 'paidHalalas' | 'balanceHalalas'
  tone?: boolean
}) {
  const money = invoiceMoney(invoice)
  if (!money.fromServer) return <span className="text-muted">—</span>
  const halalas = money[field]
  return (
    <Money
      sar={fromHalalas(halalas)}
      className={tone ? (halalas > 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue') : ''}
    />
  )
}
