import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type BiBranch, type BiOverview } from '@/data/repository'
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
import { useBiOverview } from './useBiReports'

/** Business Intelligence (BLK-013 wave 2, pack AA) — the whole business for a
 *  period in one read, from `GET /bi/reports/overview`.
 *
 *  Revenue and expense are the posted ledger's (the same figures the Profit and
 *  Loss Account shows for the same dates); invoiced value is the invoices
 *  raised, less drafts and cancellations; workshop intake is job cards opened;
 *  customers and appointments are counted from their own records. Profit by
 *  branch is the ledger split by the branch each journal line was posted in.
 *
 *  Not claimed: jobs *completed* in a period. A job card records its current
 *  status, not when it reached it, so the only dated workshop figure is when a
 *  job was opened. */
/** True when nothing dated in the period moved: no ledger posting, no invoice,
 *  no job card, no new customer, no appointment. Every period figure must be
 *  zero, so a non-zero one is never hidden behind the empty state. The
 *  customers on record are not a period figure and stay on screen. */
function periodIsQuiet(data: BiOverview): boolean {
  const { ledger, invoices } = data
  return (
    ledger.revenueHalalas === 0 &&
    ledger.expenseHalalas === 0 &&
    ledger.netIncomeHalalas === 0 &&
    invoices.count === 0 &&
    invoices.invoicedHalalas === 0 &&
    invoices.paidHalalas === 0 &&
    invoices.outstandingHalalas === 0 &&
    !invoices.creditNoteHalalas &&
    !invoices.debitNoteHalalas &&
    !invoices.receivedHalalas &&
    !invoices.refundedHalalas &&
    data.jobs.opened === 0 &&
    data.customers.addedInPeriod === 0 &&
    data.appointments.scheduledInPeriod === 0 &&
    data.monthly.length === 0 &&
    data.byBranch.every((b) => b.revenueHalalas === 0 && b.expenseHalalas === 0 && b.netIncomeHalalas === 0)
  )
}

export function BusinessIntelligence() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useBiOverview(query)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="BarChart3"
      title="Business Intelligence"
      subtitle="The business for a period, from the ledger and the records"
      badge={<DataModeBadge screen="Business-Intelligence" apiConfigured={biReports !== null} />}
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
          icon="BarChart3"
          title="Business Intelligence"
          collection="GET /bi/reports/overview"
          detail="Every figure on this screen is aggregated by the server. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const stats: Stat[] = data
    ? [
        { label: 'Revenue', value: formatSar(fromHalalas(data.ledger.revenueHalalas)), caption: 'Posted to the ledger', highlight: true },
        {
          label: 'Net Income',
          value: formatSar(fromHalalas(data.ledger.netIncomeHalalas)),
          caption: 'Revenue less expense',
          tone: data.ledger.netIncomeHalalas < 0 ? 'warning' : 'info',
        },
        { label: 'Invoiced', value: formatSar(fromHalalas(data.invoices.invoicedHalalas)), caption: 'Raised, less drafts and cancellations' },
        {
          label: 'Outstanding',
          value: formatSar(fromHalalas(data.invoices.outstandingHalalas)),
          caption: 'Invoiced less paid and credited',
          tone: data.invoices.outstandingHalalas > 0 ? 'warning' : undefined,
        },
      ]
    : []

  const { netInvoicedHalalas, creditNoteHalalas, debitNoteHalalas, collectedHalalas } = data?.invoices ?? {}
  const moved: Stat[] =
    netInvoicedHalalas !== undefined &&
    creditNoteHalalas !== undefined &&
    debitNoteHalalas !== undefined
      ? [
          { label: 'Net invoiced', value: formatSar(fromHalalas(netInvoicedHalalas)), caption: 'Invoices and debit notes, less credit notes' },
          { label: 'Credit notes', value: formatSar(fromHalalas(creditNoteHalalas)), caption: 'Issued in the period' },
          { label: 'Debit notes', value: formatSar(fromHalalas(debitNoteHalalas)), caption: 'Issued in the period' },
          ...(collectedHalalas != null
            ? [{ label: 'Collected', value: formatSar(fromHalalas(collectedHalalas)), caption: 'Paid in the period, less refunds' }]
            : []),
        ]
      : []

  const activity: Stat[] = data
    ? [
        { label: 'Job Cards Opened', value: data.jobs.opened, caption: 'In period' },
        { label: 'Customers', value: data.customers.total, caption: 'On record' },
        { label: 'New Customers', value: data.customers.addedInPeriod, caption: 'Added in period', tone: 'info' },
        { label: 'Appointments', value: data.appointments.scheduledInPeriod, caption: 'Scheduled in period' },
      ]
    : []

  const branchColumns: Column<BiBranch>[] = [
    { header: 'Branch', cell: (b) => <span className="font-medium text-heading">{b.branchName ?? t('No branch')}</span> },
    { header: 'Revenue', cell: (b) => <HalalasCell value={b.revenueHalalas} />, className: 'text-end' },
    { header: 'Expense', cell: (b) => <HalalasCell value={b.expenseHalalas} />, className: 'text-end' },
    { header: 'Net Income', cell: (b) => <HalalasCell value={b.netIncomeHalalas} strong />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading business intelligence..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /bi/reports/overview" />
          {periodIsQuiet(data) ? (
            <>
              <Card className="p-6">
                <EmptyState
                  icon="BarChart3"
                  title="No activity in this period"
                  description="No ledger posting, invoice, job card, new customer or appointment falls in this period. Choose another period above."
                />
              </Card>
              <StatRow stats={activity} />
            </>
          ) : (
            <>
              <StatRow stats={stats} />
              {moved.length ? <StatRow stats={moved} /> : null}
              <StatRow stats={activity} />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Section title="Job cards by status" subtitle="Opened in the period">
                  <DataTable
                    caption="Job cards by status"
                    columns={[
                      { header: 'Status', cell: (r: { status: string; count: number }) => t(r.status.replace(/_/g, ' ')) },
                      { header: 'Job Cards', cell: (r: { status: string; count: number }) => r.count, className: 'text-end' },
                    ]}
                    rows={data.jobs.byStatus}
                    rowKey={(r) => r.status}
                    mobileCard={(r) => <MobileCardHeader title={t(r.status.replace(/_/g, ' '))} trailing={String(r.count)} />}
                  />
                </Section>
                <Section title="Profit by branch" subtitle="Ledger lines by the branch they were posted in">
                  <DataTable
                    caption="Profit by branch"
                    columns={branchColumns}
                    rows={data.byBranch}
                    rowKey={(b) => b.branchId ?? 'none'}
                    mobileCard={(b) => (
                      <MobileCardHeader title={b.branchName ?? t('No branch')} trailing={<HalalasCell value={b.netIncomeHalalas} strong />} />
                    )}
                  />
                </Section>
              </div>
            </>
          )}
          {!data.completionDatesTracked ? (
            <NotTrackedNote title="Why there is no jobs-completed figure">
              {t('A job card records its current status but not when it was completed, so the workshop figure for a period is the job cards opened in it.')}
            </NotTrackedNote>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
