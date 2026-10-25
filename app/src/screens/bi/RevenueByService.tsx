import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Section } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type PeriodQuery, type RevenueByServiceCategory } from '@/data/repository'
import { formatBps } from '@/screens/accounting/PeriodControls'
import { Figure } from '@/screens/accounting/ReportControls'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { useRevenueByService } from './useBiReports'

/** The name the server gives the lines no single category claims. It is the
 *  server's word, so the screen checks for it rather than inventing its own
 *  bucket, and labels that row in the reader's own language. */
const UNCATEGORISED = 'uncategorised'

/** Revenue by service type — the paid invoice lines, grouped by the canned job
 *  category their description belongs to (`GET /bi/reports/revenue-by-service`).
 *
 *  The report's point is that the categories **are** the invoices: every line
 *  of every paid invoice lands in exactly one row, and the reconciliation the
 *  server sends says so in numbers rather than in a claim. The screen shows
 *  both sides of that identity — the categories' own total and the invoices'
 *  own subtotals — so a reader can check the arithmetic instead of trusting
 *  it.
 *
 *  A line no package describes, or one two packages in different categories
 *  both describe, is uncategorised: the server names that bucket, and the
 *  screen shows it in the reader's own language — a real amount in its own
 *  row, never dropped and never folded into a neighbouring category. */
export function RevenueByService({ query }: { query: PeriodQuery }) {
  const { t } = usePreferences()
  const report = useRevenueByService(query)
  const data = report.data

  if (report.isError) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="TrendingUp"
          title="Revenue by service type is unavailable"
          description={t('The server did not return this report. Try again, or check that the API is reachable.')}
        />
      </Card>
    )
  }

  if (!data) {
    return (
      <Card className="p-6">
        <p className="m-0 text-[13px] text-muted">{t('Loading revenue by service type...')}</p>
      </Card>
    )
  }

  const rec = data.reconciliation
  const columns: Column<RevenueByServiceCategory>[] = [
    {
      header: 'Service Category',
      cell: (row) => (
        <span className="font-medium text-heading">
          {row.category === UNCATEGORISED ? t('Uncategorised') : row.category}
        </span>
      ),
    },
    { header: 'Lines', cell: (row) => row.lines, className: 'text-end' },
    { header: 'Invoices', cell: (row) => row.invoices, className: 'text-end' },
    { header: 'Net', cell: (row) => <HalalasCell value={row.netHalalas} strong />, className: 'text-end' },
    { header: 'Paid', cell: (row) => <HalalasCell value={row.paidHalalas} />, className: 'text-end' },
    {
      header: 'Share Of Net',
      cell: (row) => (
        <span dir="ltr" className="font-mono">
          {formatBps(row.shareOfNetBps)}
        </span>
      ),
      className: 'text-end',
    },
  ]

  return (
    <Section
      title="Revenue by service type"
      subtitle="The paid invoice lines, grouped by the package category their description belongs to"
    >
      <DataTable
        caption="Revenue by service type"
        columns={columns}
        rows={data.byCategory}
        rowKey={(row) => row.category}
        empty={
          <p className="m-0 p-4 text-center text-[13px] text-muted">
            {t('No paid invoice line was raised in this period.')}
          </p>
        }
        mobileCard={(row) => (
          <>
            <MobileCardHeader
              title={row.category === UNCATEGORISED ? t('Uncategorised') : row.category}
              trailing={<HalalasCell value={row.netHalalas} strong />}
            />
            <MobileCardRow label={t('Paid')} value={<HalalasCell value={row.paidHalalas} />} />
            <MobileCardRow label={t('Share Of Net')} value={formatBps(row.shareOfNetBps)} />
          </>
        )}
      />
      <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="Calculator" size={16} />
        </span>
        <div className="min-w-0 text-[13px]">
          <p className="font-semibold text-heading">{t('The categories are the invoices')}</p>
          <p className="mt-0.5 text-muted">
            {t('The categories below add up to the same money the invoices themselves carry:')}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Figure label="Categories, net" halalas={rec.categoryNetHalalas} />
            <Figure label="Invoices, subtotal" halalas={rec.invoiceSubtotalHalalas} />
            <Figure label="Categories, paid" halalas={rec.categoryPaidHalalas} />
            <Figure label="Invoices, paid" halalas={rec.invoicePaidHalalas} />
          </div>
          <p className="mt-2 mb-0 text-muted">
            {t('Invoices in this period:')}{' '}
            <span dir="ltr" className="font-mono text-body">
              {rec.invoices}
            </span>
            {t('— invoice lines:')}{' '}
            <span dir="ltr" className="font-mono text-body">
              {rec.lines}
            </span>
            {rec.netRoundingHalalas !== 0 ? (
              <>
                {'. '}
                {t('The difference is each category’s own rounding:')}{' '}
                <span dir="ltr" className="font-mono text-body">
                  {rec.netRoundingHalalas}
                </span>
              </>
            ) : null}
          </p>
        </div>
      </div>
    </Section>
  )
}
