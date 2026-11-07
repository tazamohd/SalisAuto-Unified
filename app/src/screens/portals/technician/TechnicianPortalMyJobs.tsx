import { useNavigate } from 'react-router'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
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
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useCollection('jobs')
  const jobs = (data ?? []) as readonly JobRow[]

  const active = jobs.filter((j) => ACTIVE_STAGES.has(j.stage ?? ''))

  const open = (job: Job) => navigate(`/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`)

  const columns: Column<Job>[] = [
    { header: t('Job Card'), cell: (j) => j.id, code: true },
    { header: t('Vehicle'), cell: (j) => j.veh },
    { header: t('Customer'), cell: (j) => j.cust },
    {
      header: t('Service'),
      cell: (j) => <ServiceBadge value={j.svc} label={t((j.svc ?? '').replace(/_/g, ' '))} />,
    },
    { header: t('Priority'), cell: (j) => <PriorityBadge value={j.pr} label={t(j.pr)} /> },
    {
      header: t('Status'),
      cell: (j) => <StatusBadge value={j.st} label={t((j.st ?? '').replace(/_/g, ' '))} />,
    },
    { header: t('Progress'), cell: (j) => `${progressOf(j)}%` },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Clipboard" title={t('My Jobs')} subtitle={t('Assigned work orders and status')} />

      {!isError && !isLoading && jobs.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <KpiCard label={t('Active Jobs')} value={String(active.length)} icon="Wrench" bg={TONES.blue.bg} fg={TONES.blue.fg} />
          <KpiCard label={t('Assigned Jobs')} value={String(jobs.length)} icon="Clipboard" bg={TONES.blue.bg} fg={TONES.blue.fg} />
        </div>
      )}

      {isError ? (
        <ErrorState title={t("Couldn't load this")} description={error?.message} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Loading label={t('Loading job cards...')} inline />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon="Clipboard"
          title={t('No jobs assigned')}
          description={t('Work assigned to you shows up here as soon as an advisor hands it to your bay.')}
        />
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
                trailing={<StatusBadge value={j.st} label={t((j.st ?? '').replace(/_/g, ' '))} />}
              />
              <MobileCardRow label={t('Vehicle')}>{j.veh}</MobileCardRow>
              <MobileCardRow label={t('Customer')}>{j.cust}</MobileCardRow>
              <MobileCardRow label={t('Priority')}><PriorityBadge value={j.pr} label={t(j.pr)} /></MobileCardRow>
              <MobileCardRow label={t('Progress')} value={`${progressOf(j)}%`} />
            </>
          )}
        />
      )}
    </div>
  )
}
