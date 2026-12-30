// Design: project/workshop-flow/TechnicianProfile.dc.html
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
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
import { technicianSkillsApi } from '@/data/repository/apis-technician-skills'
import { TechnicianCertificates } from './TechnicianCertificates'
import { TechnicianSkillsModal } from './TechnicianSkillsModal'
import {
  BoardSuggestion,
  DailyHours,
  IdentityLine,
  PresenceChip,
  SectionTitle,
  SkillChips,
  TimeLog,
  useProfileCaption,
  WeekTiles,
  type WeekId,
} from './technician-profile-parts'

type Tech = RowOf<'technicians'> & { _id?: string; _version?: number }

const PROFILE_CRUMBS = [{ label: 'Technicians & bays', to: '/service-bay-dashboard' }] as const

const FINISHED = new Set(['completed', 'delivered'])

/** One technician's profile (TechnicianProfile.dc.html): who they are, their
 *  figures, the job cards assigned to them and their skills.
 *
 *  Opened from the technician list as `?tech=<id or name>` and fetched by that
 *  reference (`useRecord`), never found in page 1 of the list (DEF-002).
 *
 *  Everything about their time — what they are doing now, the week by day,
 *  comebacks, today's log and the suggestion — is one read
 *  (`technician-kpis/:id/board`), for roles with `hr:v` on a live server.
 *  Certificates are HR's records (`TechnicianCertificates`). Skills are
 *  read with the technician and changed by a role that may edit technicians;
 *  the efficiency target is the workshop's, from Settings, and is drawn only
 *  when one is set. The jobs are the job cards whose `assignedTechId` is this technician, read with a
 *  server-side filter by roles that may see job cards. */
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
  const seesJobs = can('jobcards', 'v')
  const jobs = useCollection(
    'jobs',
    /* The demo rows carry no record id, so their cards are found by name. */
    { filter: techId ? { assignedTechId: techId } : { assignedTechName: tech?.name ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(tech) && seesJobs },
  )
  const boardRead = useQuery({
    queryKey: ['technician-kpis', techId, 'board'],
    queryFn: () => kpiApi!.board(techId!),
    enabled: kpiApi !== null && Boolean(techId),
    refetchInterval: 60_000,
  })
  const board = boardRead.data
  const caption = useProfileCaption(board, tech?.specialty)
  const [weekId, setWeekId] = useState<WeekId>('week')
  const [editingSkills, setEditingSkills] = useState(false)

  const frame = (children: ReactNode, actions?: ReactNode, actionBar?: ReactNode) => (
    <BoardPage
      crumbs={PROFILE_CRUMBS}
      title={tech?.name ?? 'Technician'}
      recordTitle={Boolean(tech)}
      mobileSubtitle={caption}
      backTo="/technician-management"
      actions={actions}
      actionBar={actionBar}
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

  const editsSkills = technicianSkillsApi !== null && can('technicians', 'e') && Boolean(techId) && tech._version !== undefined
  const rows = (jobs.data ?? []) as readonly JobRow[]
  const finished = rows.filter((job) => FINISHED.has(job.st)).length
  const open = rows.filter((job) => !FINISHED.has(job.st) && job.st !== 'cancelled').length

  const columns: Column<JobRow>[] = [
    { header: 'Job Card', kind: 'id', cell: (job) => job.id, to: (job) => `/job-card-detail?id=${encodeURIComponent(job.id)}` },
    { header: 'Vehicle', cell: (job) => <span className="font-semibold text-heading">{job.veh}</span> },
    { header: 'Customer', cell: (job) => job.cust },
    { header: 'Stage', cell: (job) => t(railLabelFor(job.stage)) },
    {
      header: 'Status',
      cell: (job) => <JobStatusChip job={job} />,
    },
  ]

  /* The board's «مهامه · His jobs» link, which its phone frame keeps at the
     bottom edge. "My jobs" is the signed-in technician's own list, so it would
     show the wrong person's work; this technician's job cards are the section
     below. */
  const theirJobs = seesJobs ? (
    <Button
      variant="secondary"
      size={isMobile ? 'lg' : undefined}
      className={isMobile ? 'w-full border-salis-blue text-link' : undefined}
      onClick={() => {
        const heading = document.getElementById('tech-jobs')
        heading?.scrollIntoView({ block: 'start' })
        heading?.focus()
      }}
    >
      <Icon name="Wrench" size={18} />
      {t('Their jobs')}
    </Button>
  ) : null

  const jobFigure = (count: number) => (!seesJobs || jobs.isError ? '—' : jobs.isLoading ? '…' : String(count))

  const actions = (
    <>
      <Button variant="secondary" onClick={() => navigate('/staff-scheduling')}>
        <Icon name="CalendarClock" size={18} />
        {t('Shift rota')}
      </Button>
      {isMobile ? null : theirJobs}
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
      <Card padded className="flex flex-wrap items-center gap-3">
        <Avatar name={tech.name} size={isMobile ? 48 : 64} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          {board ? <PresenceChip presence={board.presence} /> : null}
          {board ? (
            <IdentityLine board={board} name={tech.name} specialty={tech.specialty} />
          ) : (
            <span className="text-sm text-muted">{tech.specialty ? t(tech.specialty) : t('Technician')}</span>
          )}
        </div>
      </Card>
      {isMobile ? <div className="flex flex-wrap gap-2">{actions}</div> : null}

      {kpiApi === null ? (
        <NotAvailable
          title="Hours and utilisation"
          reason="Technician hours need a live server and HR view access."
        />
      ) : boardRead.isError ? (
        <Card>
          <ErrorState title={t('Hours could not be loaded')} onRetry={() => void boardRead.refetch()} />
        </Card>
      ) : !board ? (
        <Card>
          <Loading label="Loading hours..." />
        </Card>
      ) : null}

      {board ? <WeekTiles board={board} weekId={weekId} /> : null}

      {/* The phone reads the board's one column: hours, log, then skills. */}
      <div className="flex flex-wrap items-start gap-4 desktop:gap-6">
        {board ? (
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
            <DailyHours board={board} weekId={weekId} onWeek={setWeekId} />
            <TimeLog board={board} />
          </div>
        ) : null}
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4" aria-label={t('Skills and certificates')}>
          <Card padded className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle label="Skills and certificates" />
              {editsSkills ? (
                <Button variant="outline" onClick={() => setEditingSkills(true)}>
                  <Icon name="Pencil" size={16} />
                  {t('Edit skills')}
                </Button>
              ) : null}
            </div>
            <SkillChips skills={tech.skills ?? []} specialty={tech.specialty} />
            <TechnicianCertificates technicianId={techId ?? ''} />
          </Card>
          {board ? (
            <BoardSuggestion board={board} />
          ) : kpiApi === null ? (
            <NotAvailable title="Suggestions" reason="Suggestions need a live server and HR view access." />
          ) : null}
        </aside>
      </div>

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard label={t('Active Jobs')} labelEn="Active Jobs" value={String(tech.jobs ?? '—')} />
        <KpiCard label={t('Rating')} labelEn="Rating" value={tech.rating ? tech.rating : '—'} />
        <KpiCard label={t('Open job cards')} labelEn="Open job cards" value={jobFigure(open)} />
        <KpiCard
          label={t('Completed')}
          labelEn="Completed"
          value={board ? String(board.comebacks.completedJobs) : jobFigure(finished)}
        />
      </KpiGrid>

      {seesJobs ? (
        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="tech-jobs">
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
              onRowClick={(job) => navigate(`/job-card-detail?id=${encodeURIComponent(job.id)}`)}
            />
          )}
        </section>
      ) : null}

      {kpiApi && techId ? (
        <TechnicianKpis
          weeksOnly
          queryKey={['technician-kpis', techId]}
          load={(bucket) => kpiApi.series(techId, bucket)}
        />
      ) : null}
      {editingSkills && techId ? (
        <TechnicianSkillsModal
          technician={{ id: techId, name: tech.name, version: tech._version!, skills: tech.skills ?? [] }}
          onClose={() => setEditingSkills(false)}
        />
      ) : null}
    </>,
    isMobile ? undefined : actions,
    isMobile ? theirJobs : undefined,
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
