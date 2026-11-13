import { useNavigate } from 'react-router'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { useCollection } from '@/data/useCollection'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'

type Job = JobRow

/** Stages a technician is working in. A job that is booked, awaiting delivery
 *  or closed is assigned to them but not "active". */
const ACTIVE_STAGES = new Set(['inspection', 'estimate', 'repair', 'qc'])

/** Position on the six-stage workshop rail, as a percentage — the job's own
 *  stage, not an estimate. */
const progressOf = (job: Job) => Math.round(((railIndexFor(job.stage) + 1) / WORKSHOP_STAGES.length) * 100)

/** My Jobs — a technician's own work queue, `TechnicianPortal.MyJobs.dc.html`.
 *
 *  `useCollection('jobs')` needs no client-side filter to "my" jobs: the
 *  server's row-level security narrows a `technician`-scoped principal
 *  (`ROLE_META.technician.scope === 'own'`) to the job cards whose
 *  `assigned_tech_id` is theirs before the row ever reaches this screen
 *  (`0002_own_scope_tech.sql`). What the design invented — bay, estimated
 *  hours, a plate column — has no backing column on the presented row
 *  (`registry.ts`'s `present()` for `jobs` carries id/customer/vehicle/
 *  service/priority/status/stage only), so this shows exactly those fields,
 *  the same set `workshop/JobCards.tsx` shows the front desk. Opening a row
 *  goes to `TechnicianPortal.JobDetail`, which is where the real stage
 *  actions — start repair, mark complete, hand to QC — already live.
 *
 *  This is the technician's one job list. `/technician-app-jobs` (the same
 *  columns minus Customer) and `/technician-mobile` (active-job count, assigned
 *  count and a per-job stage progress bar) were retired into it and redirect
 *  here; the counts and the Progress column are what the mobile dashboard
 *  offered that this list lacked. Its "Time Clock: Not connected" tile is not
 *  carried over — the time clock is its own screen. */
export function TechnicianPortalMyJobs() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useCollection('jobs')
  const jobs = (data ?? []) as readonly JobRow[]

  const active = jobs.filter((j) => ACTIVE_STAGES.has(j.stage ?? ''))

  const open = (job: Job) => navigate(`/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`)

  const status = (j: Job) => <StatusChip tone={toneOf(j.st)}>{t((j.st ?? '').replace(/_/g, ' '))}</StatusChip>

  // Headers are English sources: the table translates them and adds the
  // English sub-line under the Arabic (master §5).
  const columns: Column<Job>[] = [
    { header: 'Job Card', kind: 'id', cell: (j) => j.id },
    { header: 'Vehicle', cell: (j) => <span className="font-semibold text-heading">{j.veh}</span> },
    { header: 'Customer', cell: (j) => j.cust },
    {
      header: 'Service',
      cell: (j) => <ServiceBadge value={j.svc} label={t((j.svc ?? '').replace(/_/g, ' '))} />,
    },
    { header: 'Priority', cell: (j) => <PriorityBadge value={j.pr} label={t(j.pr)} /> },
    { header: 'Status', cell: status },
    { header: 'Progress', cell: (j) => <Progress pct={progressOf(j)} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My Jobs" titleEn="My jobs" subtitle="Assigned work orders and status" compact={isMobile} />

      {!isError && !isLoading && jobs.length > 0 && (
        <KpiGrid label="Key figures" className="grid-cols-2 sm:grid-cols-2 xl:grid-cols-2">
          <KpiCard label={t('Active Jobs')} labelEn="Active Jobs" value={String(active.length)} icon="Wrench" />
          <KpiCard label={t('Assigned Jobs')} labelEn="Assigned Jobs" value={String(jobs.length)} icon="Clipboard" />
        </KpiGrid>
      )}

      {isError ? (
        <Card>
          <ErrorState title={t("Couldn't load this")} description={error?.message} onRetry={() => void refetch()} />
        </Card>
      ) : isLoading ? (
        <Card>
          <Loading label={t('Loading job cards...')} />
        </Card>
      ) : jobs.length === 0 ? (
        <Card>
          <EmptyState
            icon="Clipboard"
            title={t('No jobs assigned')}
            description={t('Work assigned to you shows up here as soon as an advisor hands it to your bay.')}
          />
        </Card>
      ) : (
        <DataTable
          caption="Technician assigned work orders"
          columns={columns}
          rows={jobs}
          rowKey={(j) => j.id}
          onRowClick={open}
          mobileCard={(j) => (
            <>
              <MobileCardHeader
                title={j.id}
                code
                trailing={status(j)}
              />
              <MobileCardRow label={t('Vehicle')}>{j.veh}</MobileCardRow>
              <MobileCardRow label={t('Customer')}>{j.cust}</MobileCardRow>
              <MobileCardRow label={t('Priority')}><PriorityBadge value={j.pr} label={t(j.pr)} /></MobileCardRow>
              <MobileCardRow label={t('Progress')}>
                <Progress pct={progressOf(j)} />
              </MobileCardRow>
            </>
          )}
        />
      )}
    </div>
  )
}

/** Position on the six-stage rail as a short bar and its figure. */
function Progress({ pct }: { pct: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="block h-1.5 w-16 overflow-hidden rounded-full bg-chip">
        <span className="block h-full rounded-full bg-salis-blue" style={{ width: `${pct}%` }} />
      </span>
      <span dir="ltr" className="font-mono text-xs font-semibold text-heading">{`${pct}%`}</span>
    </span>
  )
}
