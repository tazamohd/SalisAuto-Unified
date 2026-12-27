import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { formatSar } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type CustomerValueRow } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import {
  NotTrackedNote,
  PeriodNote,
  PeriodPicker,
  ReportState,
  usePeriodChoice,
} from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { FirstVisitConversion } from '@/screens/bi/FirstVisitConversion'
import { useCustomerValue } from '@/screens/bi/useBiReports'

/** Customer LTV Analysis (BLK-013 wave 2, pack AA), from
 *  `GET /crm/reports/customer-value`.
 *
 *  What each customer has actually been invoiced — recorded spend, not a
 *  forecast. A forward-looking lifetime value needs retention and margin
 *  assumptions nothing in this system records, so the screen calls the figure
 *  what it is ("value to date") and says why no projection is shown.
 *
 *  Derived on the server over every customer: invoices raised (less drafts and
 *  cancellations) and their value, what was paid, job cards opened, the first
 *  and last invoice date, the repeat customers (two or more invoices in the
 *  period), and the top decile — the highest-spending tenth, a ranking over
 *  the real figures. "Lapsing" needs a threshold only the organization can set
 *  (D-017); until it does, nobody is labelled at risk. */
export function CustomerLtvAnalysis() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useCustomerValue(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="TrendingUp"
      title="Customer LTV Analysis"
      subtitle="What each customer has been invoiced, from the records"
      badge={<DataModeBadge screen="Customer-LTV-Analysis" apiConfigured={biReports !== null} />}
      actions={
        biReports ? <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} /> : null
      }
    />
  )

  if (biReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="TrendingUp"
          title="Customer LTV Analysis"
          collection="GET /crm/reports/customer-value"
          detail="Customer value is summed by the server over every invoice. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const c = data?.counted
  const stats: Stat[] = c
    ? [
        {
          label: 'Customers Invoiced',
          value: c.customers,
          caption: 'In the period',
          highlight: true,
        },
        {
          label: 'Invoiced Value',
          value: formatSar(fromHalalas(c.invoicedHalalas)),
          caption: 'All customers, less drafts and cancellations',
          tone: 'info',
        },
        {
          label: 'Top Decile Value',
          value: formatSar(fromHalalas(c.topDecileInvoicedHalalas)),
          caption: 'Highest-spending tenth of customers',
        },
        {
          label: 'Repeat Customers',
          value: c.repeatCustomers,
          caption: 'Two or more invoices in the period',
        },
      ]
    : []

  const columns: Column<CustomerValueRow>[] = [
    { header: 'Customer', cell: (r) => <span className="font-medium text-heading">{r.name}</span> },
    { header: 'Invoices', cell: (r) => r.invoiceCount, className: 'text-end' },
    { header: 'Visits', cell: (r) => r.jobCards, className: 'text-end' },
    { header: 'Total Spend', cell: (r) => <HalalasCell value={r.invoicedHalalas} strong />, className: 'text-end' },
    { header: 'Paid', cell: (r) => <HalalasCell value={r.paidHalalas} />, className: 'text-end' },
    { header: 'Last Visit', cell: (r) => r.lastInvoiceEverOn ?? '—', code: true },
    {
      header: 'Lapsing',
      cell: (r) =>
        r.lapsing === null ? '—' : r.lapsing ? <span className="font-semibold text-salis-orange">{t('Yes')}</span> : t('No'),
    },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading customer value..."
      />
      {data && c ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /crm/reports/customer-value" />
          <StatRow stats={stats} />
          <NotTrackedNote title="Value to date, not a forecast">
            {t('Lifetime value here is what each customer has been invoiced. A projected lifetime value needs retention and margin assumptions this system does not record, so none is modelled.')}
          </NotTrackedNote>
          {data.lapse.configured ? (
            <p className="m-0 text-[12.5px] text-muted">
              {t('Lapsing: no invoice since')}{' '}
              <span dir="ltr" className="font-mono text-body">{data.lapse.cutoff}</span>{' '}
              <span className="font-semibold text-salis-orange" dir="ltr">({c.lapsing})</span>
            </p>
          ) : (
            <NotTrackedNote title="Lapsing customers are not identified">
              {t('How long without an invoice makes a customer lapsing is the organization’s decision, and it has not been set, so no customer is labelled at risk.')}{' '}
              <span dir="ltr" translate="no" className="font-mono">({data.lapse.decision})</span>
            </NotTrackedNote>
          )}
          <DataTable
            caption="Customers by value"
            columns={columns}
            rows={data.rows}
            rowKey={(r) => r.customerId ?? r.name}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {t('No invoice was raised in this period.')}
              </p>
            }
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.name} trailing={<HalalasCell value={r.invoicedHalalas} strong />} />
                <MobileCardRow label={t('Invoices')} value={String(r.invoiceCount)} />
                <MobileCardRow label={t('Last Visit')} value={r.lastInvoiceEverOn ?? '—'} />
              </>
            )}
          />
          {c.customers > data.rows.length ? (
            <p className="m-0 text-[12.5px] text-muted">
              {t('The highest-value customers are listed; the totals above cover every customer.')}
            </p>
          ) : null}
        </>
      ) : null}
      {/* First-visit conversion reads job cards, not invoices, so it stands on
          its own: it is shown even when the customer-value report has nothing
          to say. */}
      <FirstVisitConversion query={query} />
    </div>
  )
}
