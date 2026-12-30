import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  hrReports,
  type RepositoryError,
  type TechnicianLeaderboard,
  type TechnicianLeaderboardRow,
} from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, ReportState } from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { HalalasCell } from '@/screens/accounting/StatementViews'

/** Technician Performance (BLK-013 wave 2, pack AA).
 *
 *  Reads the same server aggregate as Technician Leaderboards —
 *  `GET /reports/technician-leaderboard`, gated on `hr:v` — rather than
 *  re-deriving it: jobs assigned and completed per technician from `job_cards`,
 *  the invoiced value of their completed jobs, and the customer rating of those
 *  jobs. Where the leaderboard ranks, this screen reads each technician's own
 *  ratios: the share of assigned jobs completed, and the average invoiced value
 *  per invoice on completed work. Each ratio is the one division of two server
 *  integers, done here at display; a technician with nothing to divide shows a
 *  dash.
 *
 *  Not shown: efficiency or utilisation. They need estimated against actual
 *  labour hours per job, and no job records either, so there is nothing to
 *  divide — the endpoint's own docstring says the same. */
function ratio(part: number, whole: number): string {
  if (whole === 0) return '—'
  return `${Math.round((part / whole) * 1000) / 10}%`
}

/** What the reader sees in place of the table when there is nothing to
 *  measure. The rows are the roster (one per technician, zeros included), so
 *  no rows means no technician is on it; technicians with no job card naming
 *  them would be a table of zeros that reads like measured idleness, which it
 *  is not. */
function emptyPanel(data: TechnicianLeaderboard) {
  if (data.rows.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="Activity"
          title="No technicians on the roster"
          description="Performance is measured per technician. Add technicians to see their assigned and completed job cards here."
        />
      </Card>
    )
  }
  if (data.counted.assignedJobCards === 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="ClipboardList"
          title="No job cards assigned to a technician yet"
          description="Figures appear here once job cards are assigned to technicians."
        />
      </Card>
    )
  }
  return null
}

export function TechnicianPerformance() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const report = useQuery<TechnicianLeaderboard, RepositoryError>({
    queryKey: ['reports', 'technician-leaderboard'],
    queryFn: () => hrReports!.technicianLeaderboard(),
    enabled: hrReports !== null,
    retry: false,
  })
  const data = report.data

  const header = isMobile ? (
    <MobilePageHeader icon="Activity" title={t('Performance')} subtitle={t('Technician Performance')} />
  ) : (
    <FeatureHeader icon="Activity" title="Performance" subtitle="Technician Performance" />
  )

  if (hrReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Activity"
          title="Technician Performance"
          collection="GET /reports/technician-leaderboard"
          detail="Technician performance is aggregated by the server from job cards, invoices and customer feedback. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const counted = data?.counted
  const stats: Stat[] = counted
    ? [
        {
          label: 'Completion Rate',
          value: ratio(counted.completedJobCards, counted.assignedJobCards),
          caption: 'Completed over assigned job cards',
          highlight: true,
        },
        { label: 'Technicians', value: counted.technicians, caption: 'On the roster' },
        { label: 'Assigned Job Cards', value: counted.assignedJobCards, caption: 'With a technician', tone: 'info' },
        { label: 'Rated Job Cards', value: counted.ratedJobCards, caption: 'With customer feedback' },
      ]
    : []

  const columns: Column<TechnicianLeaderboardRow>[] = [
    {
      header: 'Technician',
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-medium text-heading">{r.name}</span>
          {r.specialty ? <span className="text-[12px] text-muted">{r.specialty}</span> : null}
        </span>
      ),
    },
    { header: 'Assigned', cell: (r) => r.jobsAssigned, className: 'text-end' },
    { header: 'Completed', cell: (r) => r.jobsCompleted, className: 'text-end' },
    {
      header: 'Completion Rate',
      cell: (r) => <span dir="ltr" className="font-mono">{ratio(r.jobsCompleted, r.jobsAssigned)}</span>,
      className: 'text-end',
    },
    { header: 'Invoiced', cell: (r) => <HalalasCell value={r.invoicedHalalas} />, className: 'text-end' },
    {
      header: 'Per Invoice',
      cell: (r) =>
        r.invoiceCount === 0 ? '—' : <HalalasCell value={Math.round(r.invoicedHalalas / r.invoiceCount)} />,
      className: 'text-end',
    },
    {
      header: 'Rating',
      cell: (r) => (
        <span dir="ltr" className="font-mono">
          {r.avgRatingTenths === null ? '—' : `${(r.avgRatingTenths / 10).toFixed(1)} (${r.ratedJobs})`}
        </span>
      ),
      className: 'text-end',
    },
  ]

  return (
    <div
      className={
        'flex animate-fade-up flex-col motion-reduce:animate-none ' + (isMobile ? 'gap-4' : 'gap-6')
      }
    >
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading technician performance..."
      />
      {data ? (
        <>
          <ServerTotalsNote endpoint="GET /reports/technician-leaderboard" />
          {isMobile ? (
            /* StatRow is one card per figure on a phone, which is four
             * screens of scroll before the roster. The same four figures read
             * two to a row, and the roster starts on the first screen. */
            <Card className="p-4">
              <dl className="m-0 grid grid-cols-2 gap-3" aria-label={t('Key figures')}>
                {stats.map((stat) => (
                  <div key={stat.label} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-[12px] text-muted">{t(stat.label)}</dt>
                    <dd className="m-0 font-display text-xl font-bold leading-7 text-heading" dir="ltr">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : (
            <StatRow stats={stats} />
          )}
          {emptyPanel(data) ?? (
            <DataTable
              caption="Technician performance"
              columns={columns}
              rows={data.rows}
              rowKey={(r) => r.technicianId}
              mobileCard={(r) => (
                <>
                  <MobileCardHeader title={r.name} trailing={ratio(r.jobsCompleted, r.jobsAssigned)} />
                  <MobileCardRow label={t('Completed')} value={`${r.jobsCompleted} / ${r.jobsAssigned}`} />
                  <MobileCardRow label={t('Invoiced')} value={formatSar(fromHalalas(r.invoicedHalalas))} />
                  <MobileCardRow
                    label={t('Rating')}
                    value={r.avgRatingTenths === null ? '—' : (r.avgRatingTenths / 10).toFixed(1)}
                  />
                </>
              )}
            />
          )}
          <p className="m-0 text-[12.5px] text-muted">
            {t('Completed means a job card in one of these statuses:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">{data.completedStatuses.join(', ')}</span>
            {'. '}
            {t('Invoiced is the value of invoices raised against completed jobs, not the technician’s earnings.')}
          </p>
          <NotTrackedNote title="Why there is no efficiency figure">
            {t('Efficiency needs the estimated and the actual labour hours of each job, and no job card records either, so none is shown.')}
          </NotTrackedNote>
        </>
      ) : null}
    </div>
  )
}
