// Design: project/workshop-flow/TechnicianProfile.dc.html
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { TechnicianKpis } from '@/components/workforce/TechnicianKpis'
import { technicianKpiApi } from '@/data/repository/apis-technician-kpis'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useRecord, type RowOf } from '@/data/useCollection'
import { jobStatusFor, railLabelFor, type JobRow } from '@/screens/workshop/stages'
import { TechnicianCertificates } from './TechnicianCertificates'

type Tech = RowOf<'technicians'> & { _id?: string }

const PROFILE_CRUMBS = [{ label: 'Technicians & bays', to: '/service-bay-dashboard' }] as const

const FINISHED = new Set(['completed', 'delivered'])

/** One technician's profile (TechnicianProfile.dc.html): who they are, their
 *  figures, the job cards assigned to them and their skills.
 *
 *  Opened from the technician list as `?tech=<id or name>` and fetched by that
 *  reference (`useRecord`), never found in page 1 of the list (DEF-002).
 *
 *  Clocked, billed and scheduled hours and utilisation come from the KPI
 *  series, for roles with `hr:v` on a live server. Certificates are HR's
 *  records (`TechnicianCertificates`). The design also draws a time log and
 *  comebacks; neither is served per technician here, so they are a
 *  `NotAvailable` region rather than drawn from constants, as is the board's
 *  suggestion card. The jobs are the job
 *  cards whose `assignedTechId` is this technician, read with a
 *  server-side filter. */
export function TechnicianProfile({
  techRef,
  onEdit,
}: {
  techRef: string
  /** Present when the role may edit technicians. */
  onEdit?: (tech: Tech) => void
}) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { can } = useSession()
  const kpiApi = can('hr', 'v') ? technicianKpiApi : null
  const record = useRecord('technicians', techRef, { naturalKey: (row) => row.name })
  const tech = record.data as Tech | undefined
  const techId = tech?._id
  const jobs = useCollection(
    'jobs',
    { filter: { assignedTechId: techId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(techId) },
  )


  const frame = (children: ReactNode, actions?: ReactNode, subtitle?: ReactNode) => (
    <BoardPage
      crumbs={PROFILE_CRUMBS}
      title={tech?.name ?? 'Technician'}
      recordTitle={Boolean(tech)}
      subtitle={subtitle}
      backTo="/technician-management"
      actions={actions}
    >
      {children}
    </BoardPage>
  )

  const back = (
    <Link to="/technician-management" className="text-sm font-semibold text-link">
      {t('Back to Technicians')}
    </Link>
  )

  if (record.isLoading) {
    return frame(
      <Card>
        <Loading label="Loading technician..." />
      </Card>,
    )
  }
  if (record.isError) {
    return frame(
      <Card>
        <ErrorState description={record.error?.message} onRetry={() => record.refetch()} />
      </Card>,
    )
  }
  if (!tech) {
    return frame(
      <Card>
        <EmptyState
          icon="UserX"
          title={t('Technician not found')}
          description={t('It may have been deleted, or the link is out of date.')}
          action={back}
        />
      </Card>,
    )
  }

  const rows = (jobs.data ?? []) as readonly JobRow[]
  const finished = rows.filter((job) => FINISHED.has(job.st)).length
  const open = rows.length - finished

  const columns: Column<JobRow>[] = [
    { header: 'Job Card', kind: 'id', cell: (job) => job.id, to: (job) => `/job-detail?id=${encodeURIComponent(job.id)}` },
    { header: 'Vehicle', cell: (job) => <span className="font-semibold text-heading">{job.veh}</span> },
    { header: 'Customer', cell: (job) => job.cust },
    { header: 'Stage', cell: (job) => t(railLabelFor(job.stage)) },
    {
      header: 'Status',
      cell: (job) => <JobStatusChip job={job} />,
    },
  ]

  const actions = (
    <>
      <Button variant="secondary" onClick={() => navigate('/staff-scheduling')}>
        <Icon name="CalendarClock" size={18} />
        {t('Shift rota')}
      </Button>
      {/* The board's «مهامه · His jobs» link. "My jobs" is the signed-in
          technician's own list, so it would show the wrong person's work;
          this technician's job cards are the section below. */}
      <Button
        variant="secondary"
        onClick={() => {
          const heading = document.getElementById('tech-jobs')
          heading?.scrollIntoView({ block: 'start' })
          heading?.focus()
        }}
      >
        <Icon name="Wrench" size={18} />
        {t('Their jobs')}
      </Button>
      <Button variant="secondary" onClick={() => navigate('/technician-schedule')}>
        <Icon name="CalendarClock" size={18} />
        {t('Technician Schedule')}
      </Button>
      {onEdit ? (
        <Button onClick={() => onEdit(tech)}>
          <Icon name="Pencil" size={18} />
          {t('Edit Technician')}
        </Button>
      ) : null}
    </>
  )

  return frame(
    <>
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={tech.name} size={isMobile ? 48 : 64} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] text-muted">
            {rtl ? <span lang="en">Technician · </span> : null}
            {tech.specialty ? t(tech.specialty) : t('Technician')}
          </span>
        </div>
      </div>
      {isMobile ? <div className="flex flex-wrap gap-2">{actions}</div> : null}

      {kpiApi && techId ? (
        <TechnicianKpis
          queryKey={['technician-kpis', techId]}
          load={(bucket) => kpiApi.series(techId, bucket)}
        />
      ) : (
        <NotAvailable
          title="Hours and utilisation"
          reason="Technician hours need a live server and HR view access."
        />
      )}

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard label={t('Active Jobs')} labelEn="Active Jobs" value={String(tech.jobs ?? 0)} />
        <KpiCard label={t('Rating')} labelEn="Rating" value={tech.rating ? tech.rating : '—'} />
        <KpiCard
          label={t('Open job cards')}
          labelEn="Open job cards"
          value={jobs.isLoading ? '…' : jobs.isError ? '—' : String(open)}
        />
        <KpiCard
          label={t('Completed')}
          labelEn="Completed"
          value={jobs.isLoading ? '…' : jobs.isError ? '—' : String(finished)}
        />
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-6">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-3" aria-labelledby="tech-jobs">
          <h2 id="tech-jobs" tabIndex={-1} className="m-0 font-display text-base font-bold leading-6 text-heading desktop:text-xl desktop:leading-7">
            {t('Assigned job cards')}
            {rtl ? <span lang="en" className="font-ui text-sm font-normal text-muted"> · Assigned job cards</span> : null}
          </h2>
          {jobs.isError ? (
            <Card>
              <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
            </Card>
          ) : (
            <DataTable
              caption="Assigned job cards"
              columns={columns}
              rows={rows}
              rowKey={(job) => job.id}
              loading={jobs.isLoading}
              emptyState={{ title: 'No jobs assigned', description: 'Job cards assigned to this technician appear here.' }}
              mobileCard={(job) => (
                <>
                  <MobileCardHeader
                    title={job.id}
                    code
                    trailing={<JobStatusChip job={job} />}
                  />
                  <MobileCardRow>{job.veh}</MobileCardRow>
                  <MobileCardRow label={t('Stage')}>{t(railLabelFor(job.stage))}</MobileCardRow>
                </>
              )}
              onRowClick={(job) => navigate(`/job-detail?id=${encodeURIComponent(job.id)}`)}
            />
          )}
        </section>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4" aria-label={t('Skills')}>
          <Card padded className="flex flex-col gap-3">
            <h2 className="m-0 text-base font-bold text-heading">
              {t('Skills')}
              {rtl ? <span lang="en" className="text-sm font-normal text-muted"> · Skills</span> : null}
            </h2>
            {tech.specialty ? (
              <div className="flex flex-wrap gap-2">
                <StatusChip tone="progress">{t(tech.specialty)}</StatusChip>
              </div>
            ) : (
              <p className="m-0 text-sm text-muted">{t('No specialty recorded')}</p>
            )}
          </Card>
          <NotAvailable
            title="Today's time log and comebacks"
            reason="The time log and comebacks are not shown on this profile yet."
          />
          <TechnicianCertificates technicianId={techId ?? ''} />
          {/* The board's "Suggestion only" card: nothing produces suggestions. */}
          <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />
        </aside>
      </div>
    </>,
    isMobile ? undefined : actions,
  )
}

/** A job card's board status, by the one rule the dashboard and the queue
 *  use (`jobStatusFor`), so the label is a dictionary key and never a raw
 *  status code. */
function JobStatusChip({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const status = jobStatusFor(job)
  return <StatusChip tone={toneOf(status.key)}>{t(status.label)}</StatusChip>
}
