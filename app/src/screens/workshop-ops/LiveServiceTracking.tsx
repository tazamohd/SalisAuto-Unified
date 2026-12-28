import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { workshopReports, type RepositoryError, type WorkshopReport } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isDone } from '@/screens/portals/portal-data'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { WORKSHOP_REPORT_KEY } from '@/screens/dashboard/role-counts'
import { AbsentNote, KpiGrid, OpsPage, ServerTotalsNote, when } from './OpsKit'

/** Live Service Tracking (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  "Live" here means the job card's own stage — the stage machine the workshop
 *  already runs (`POST /jobs/:id/transition`) — read from the real `jobs`
 *  collection, the same approach the client portal's live-tracking screen and
 *  the customer app use. The whole-workshop stage counts come from the
 *  existing server aggregate `GET /reports/workshop` (§A10), not from the page
 *  of jobs this screen holds.
 *
 *  Honestly absent: GPS or telematics (there is no tracking device source),
 *  a completion estimate (no job records one), and who is watching (nothing
 *  counts viewers). Each is named rather than shown as zero. */
const FLOOR = ['checkin', 'inspection', 'estimate', 'repair', 'qc'] as const

function countOf(report: WorkshopReport | undefined, stages: readonly string[]): number {
  return (report?.jobs.byStage ?? []).filter((row) => stages.includes(row.stage)).reduce((sum, row) => sum + row.count, 0)
}

export function LiveServiceTracking() {
  const { t, language } = usePreferences()
  /* The largest page the API serves; the lanes are that page, while the tiles
   * above are the server's counts over every job. */
  const jobs = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  const report = useQuery<WorkshopReport, RepositoryError>({
    queryKey: WORKSHOP_REPORT_KEY,
    queryFn: () => workshopReports!.workshop(),
    enabled: workshopReports !== null,
  })

  const active = ((jobs.data ?? []) as readonly JobRow[]).filter((job) => !isDone(job) && job.st !== 'cancelled')
  const lanes = WORKSHOP_STAGES.slice(0, 5).map((label, index) => ({
    label,
    jobs: active.filter((job) => railIndexFor(job.stage) === index),
  }))

  const data = report.data
  const kpis = data
    ? [
        { label: t('On the Floor'), value: String(countOf(data, FLOOR)), icon: 'Wrench' },
        { label: t('In Repair'), value: String(countOf(data, ['repair'])), icon: 'Hammer' },
        { label: t('In QC'), value: String(countOf(data, ['qc'])), icon: 'ShieldCheck' },
        { label: t('Ready for Delivery'), value: String(countOf(data, ['delivery'])), icon: 'CarFront' },
      ]
    : []

  const progress = (job: JobRow) => Math.round(((railIndexFor(job.stage) + 1) / WORKSHOP_STAGES.length) * 100)

  return (
    <OpsPage icon="Radio" title={t('Live Service Tracking')} subtitle={t('Each job’s progress through the workshop stages')}>
      {workshopReports === null ? <ServerTotalsNote endpoint="reports/workshop" /> : null}
      {report.isError ? <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} /> : null}
      <KpiGrid kpis={kpis} />
      <AbsentNote>
        {t('Progress is the job card’s stage. There is no GPS or telematics source, no job records a completion estimate, and customer viewers are not counted.')}
      </AbsentNote>

      {jobs.isError ? (
        <Card className="p-6">
          <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
        </Card>
      ) : jobs.isLoading ? (
        <Loading />
      ) : active.length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="Radio" title={t('No jobs in progress')} description={t('A job appears here from check-in until it is delivered.')} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {lanes.map((lane) => (
            <Card key={lane.label} className="flex flex-col gap-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-[13px] font-semibold text-heading">{t(lane.label)}</p>
                <span className="font-mono text-xs text-muted" dir="ltr">{lane.jobs.length}</span>
              </div>
              {lane.jobs.length === 0 ? (
                <p className="m-0 text-[12px] text-muted">{t('None')}</p>
              ) : (
                lane.jobs.map((job) => (
                  <div key={job._id ?? job.id} className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Icon name="Car" size={13} className="flex-shrink-0 text-salis-blue" />
                      <span className="truncate text-[12.5px] font-medium text-heading">{job.veh}</span>
                    </div>
                    <p className="m-0 text-[11.5px] text-muted">
                      <span dir="ltr" className="font-mono">{job.id}</span> · {job.cust}
                    </p>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-tint-blue"
                      role="progressbar"
                      aria-valuenow={progress(job)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${t('Progress')}: ${job.id}`}
                    >
                      <div className="h-full rounded-full bg-salis-blue" style={{ width: `${progress(job)}%` }} />
                    </div>
                    <p className="m-0 text-[11px] text-muted">{`${t('Last moved')}: ${when(job._updatedAt, language)}`}</p>
                  </div>
                ))
              )}
            </Card>
          ))}
        </div>
      )}
    </OpsPage>
  )
}
