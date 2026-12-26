import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Card } from '@/components/ui/Card'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection } from '@/data/useCollection'
import type { JobRow } from '@/screens/workshop/stages'
import { assignedFigure, useTechnicianJobSummary } from './technician-job-summary'

type Job = JobRow

const FINISHED_STAGES = new Set(['delivery', 'invoiced', 'closed'])

/** Technician dashboard — `TechnicianPortal.Dashboard.dc.html`, over the
 *  technician's own row-level-security-scoped job cards.
 *
 *  The design's KPI strip invented two figures no collection backs — hours
 *  logged today, parts pending — so they are absent here rather than shown as
 *  round numbers nobody computed.
 *
 *  **"Assigned" is the server's figure** (4.3.1): the job cards assigned to
 *  this technician that are still open, counted in SQL over every row the
 *  technician may see — not over the page of rows the browser is holding, and
 *  not by a rule the browser keeps to itself. "Completed" stays what it is:
 *  the cards this board's own rows show as finished. */
export function TechnicianPortalDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useCollection('jobs')
  const jobs = (data ?? []) as readonly JobRow[]

  const open = (job: Job) => navigate(`/technician-portal/job-detail?id=${encodeURIComponent(job.id)}`)

  const summary = useTechnicianJobSummary()
  const completedCount = useMemo(
    () => jobs.filter((j) => FINISHED_STAGES.has(j.stage ?? '')).length,
    [jobs],
  )

  const status = (j: Job) => <StatusChip tone={toneOf(j.st)}>{t((j.st ?? '').replace(/_/g, ' '))}</StatusChip>

  const columns: Column<Job>[] = [
    { header: 'Job Card', kind: 'id', cell: (j) => j.id },
    { header: 'Vehicle', cell: (j) => <span className="font-semibold text-heading">{j.veh}</span> },
    {
      header: 'Service',
      cell: (j) => <ServiceBadge value={j.svc} label={t((j.svc ?? '').replace(/_/g, ' '))} />,
    },
    { header: 'Priority', cell: (j) => <PriorityBadge value={j.pr} label={t(j.pr)} /> },
    { header: 'Status', cell: status },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Technician Dashboard" titleEn="My day" subtitle="Today's work overview" compact={isMobile} />

      <KpiGrid label="Key figures" className="grid-cols-2 sm:grid-cols-2 xl:grid-cols-2">
        <KpiCard label={t('Assigned Jobs')} labelEn="Assigned Jobs" value={assignedFigure(summary)} icon="Clipboard" />
        <KpiCard label={t('Completed')} labelEn="Completed" value={String(completedCount)} icon="CheckCircle" />
      </KpiGrid>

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
          caption="Technician assigned jobs"
          columns={columns}
          rows={jobs}
          rowKey={(j) => j.id}
          onRowClick={open}
          mobileCard={(j) => (
            <>
              <MobileCardHeader
                title={j.svc ? t((j.svc).replace(/_/g, ' ')) : j.id}
                trailing={status(j)}
              />
              <MobileCardRow label={t('Vehicle')}>{j.veh}</MobileCardRow>
              <MobileCardRow label={t('Job Card')}>
                <span dir="ltr" className="font-mono font-semibold">{j.id}</span>
              </MobileCardRow>
              <MobileCardRow label={t('Priority')}><PriorityBadge value={j.pr} label={t(j.pr)} /></MobileCardRow>
            </>
          )}
        />
      )}
    </div>
  )
}
