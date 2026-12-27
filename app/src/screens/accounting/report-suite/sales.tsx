// Design: project/workshop-flow/RevenueReport.dc.html (and .Mobile)
import { useMemo, useState } from 'react'
import { FeatureHeader, Section } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { BarList } from '@/components/ui/Charts'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { Select } from '@/components/ui/Select'
import { isLive } from '@/data/repository'
import { InvoiceOverdueChip } from '@/screens/finance/InvoiceOverdueChip'
import { InvoiceStatusBadge } from '@/screens/finance/Invoices'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import {
  DateRangeFilter,
  ExportPrintActions,
  ServerScopeNote,
  ServerTotalsNote,
} from '../ReportControls'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { issuedInRange } from '../reporting'
import { downloadCsv, num, toCsv } from '@/lib/csv'
import { useInvoicesSummary } from '../useFinanceReports'
import { RevenueBoardView } from './revenue-board'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

/* ═══════════════════════════════════════════ SalesReports — revenue ═══════ */

type Invoice = RowOf<'invoices'>

const SALES_STATUSES = ['all', 'draft', 'unpaid', 'partial', 'paid', 'overdue', 'cancelled'] as const

export function SalesReports() {
  const { t } = usePreferences()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Revenue analysis') })
  const isMobile = useIsMobile()
  const { data: invoices = [], isLoading, error, refetch } = useCollection('invoices')

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<(typeof SALES_STATUSES)[number]>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const timeZone = useWorkshopTimeZone()
  const today = workshopToday(timeZone)

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return invoices
      .filter((invoice) => (status === 'all' ? true : invoice.status === status))
      .filter((invoice) =>
        needle ? [invoice.id, invoice.cust].some((v) => String(v).toLowerCase().includes(needle)) : true,
      )
      .filter((invoice) => issuedInRange(invoice as unknown as Record<string, unknown>, from, to, timeZone))
  }, [invoices, query, status, from, to, timeZone])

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
          num(fromHalalas(money.totalHalalas).toFixed(2)),
          money.fromServer ? num(fromHalalas(money.paidHalalas).toFixed(2)) : '',
          money.fromServer ? num(fromHalalas(money.balanceHalalas).toFixed(2)) : '',
        ]
      }),
    )
    downloadCsv('sales-report.csv', csv)
  }

  const statusOf = (i: Invoice) => (
    <span className="inline-flex flex-wrap items-center gap-1">
      <InvoiceStatusBadge status={i.status} />
      <InvoiceOverdueChip invoice={i} today={today} />
    </span>
  )

  const columns: Column<Invoice>[] = [
    { header: 'Invoice', cell: (i) => i.id, code: true },
    { header: 'Customer', cell: (i) => i.cust },
    { header: 'Due', cell: (i) => i.due },
    { header: 'Status', cell: (i) => statusOf(i) },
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
      <>
        <MobilePageHeader icon="TrendingUp" title={t('Revenue analysis')} />
        {isLive ? (
          <SalesSummaryPanel from={from} to={to} status={status === 'all' ? undefined : status} />
        ) : (
          <NotAvailable
            title="Period totals"
            reason="Period totals are summed on the workshop's server, which this build is not connected to."
          />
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
                  <MobileCardHeader title={String(i.id)} code trailing={statusOf(i)} />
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
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="TrendingUp"
        title={t('Revenue analysis')}
        subtitle={t('Revenue, VAT and receivable by invoice')}
        actions={<ExportPrintActions onExport={exportRows} exportDisabled={rows.length === 0} module="execreports" />}
      />

      {isLive ? (
        <SalesSummaryPanel from={from} to={to} status={status === 'all' ? undefined : status} />
      ) : (
        <NotAvailable
            title="Period totals"
            reason="Period totals are summed on the workshop's server, which this build is not connected to."
          />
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
                <MobileCardHeader title={String(i.id)} code trailing={statusOf(i)} />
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

  return (
    <>
      <ServerTotalsNote endpoint="GET /invoices/summary" />
      <RevenueBoardView summary={query.data} />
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
