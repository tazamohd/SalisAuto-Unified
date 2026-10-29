import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Badge, PriorityBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { ErrorState, Loading } from '@/components/ui/States'
import { workshopFloorApi, type BlockedWorkItem } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { BLOCKED_WORK_KEY } from './BlockedWork'
import { ageLabel } from './floor-time'
import { AbsentNote, KpiGrid, OpsPage, when, type OpsKpi } from './OpsKit'

/** Floor board — every car still on the workshop floor, one column per step of
 *  the six-step rail (check-in → delivery).
 *
 *  The column is the job card's own `stage`, placed by `railIndexFor`, so the
 *  board and the job card's stepper never disagree. Invoiced and closed cards
 *  have left the floor and are not shown; nor are delivered or cancelled ones.
 *  A row with no stage (a fixture) sits in Check-In, which is where a card that
 *  has not recorded a stage honestly is.
 *
 *  "Waiting on customer" and "Waiting on parts" are not guessed from the card:
 *  they are the server's blocked-work list (CC-10), the same rows the
 *  Blocked Work screen shows, matched to the card by id. With no API there is
 *  no such list, and the two tiles say so instead of showing a zero.
 *
 *  Moving a card is not done here. A stage changes only through
 *  `POST /jobs/:id/transition` on the job card, where the gates run. */

const OFF_FLOOR_STATUSES = new Set(['delivered', 'cancelled'])
const OFF_FLOOR_STAGES = new Set(['invoiced', 'closed'])
const DELIVERY_INDEX = WORKSHOP_STAGES.length - 1

const STAGE_ICON = ['LogIn', 'Search', 'FileText', 'Wrench', 'ShieldCheck', 'Car'] as const

const REASON_LABEL: Record<BlockedWorkItem['reason'], string> = {
  parts: 'Waiting on parts',
  approval: 'Waiting on customer',
}

interface TechnicianRow {
  _id?: string
  name?: string
}

export function FloorBoard() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const jobs = useCollection('jobs')
  const technicians = useCollection('technicians')
  const blocked = useQuery({
    queryKey: BLOCKED_WORK_KEY,
    queryFn: () => workshopFloorApi!.blockedWork(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 60_000,
  })

  const onFloor = useMemo(() => {
    const rows = (jobs.data ?? []) as readonly JobRow[]
    return rows.filter(
      (job) => !OFF_FLOOR_STATUSES.has(job.st) && !(job.stage && OFF_FLOOR_STAGES.has(job.stage)),
    )
  }, [jobs.data])

  /** The blocked-work row for a card, by its id or its code. The list is oldest
   *  first, so the first match is the longest wait. */
  const blockFor = useMemo(() => {
    const byKey = new Map<string, BlockedWorkItem>()
    for (const row of blocked.data?.rows ?? []) {
      for (const key of [row.jobCardId, row.jobCode]) {
        if (!byKey.has(key)) byKey.set(key, row)
      }
    }
    return (job: JobRow) => (job._id ? byKey.get(job._id) : undefined) ?? byKey.get(job.id)
  }, [blocked.data])

  const techName = useMemo(() => {
    const names = new Map<string, string>()
    for (const tech of (technicians.data ?? []) as readonly TechnicianRow[]) {
      if (tech._id && tech.name) names.set(tech._id, tech.name)
    }
    return (id: string | null | undefined) => (id ? names.get(id) : undefined)
  }, [technicians.data])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return onFloor
    return onFloor.filter((job) =>
      [job.id, job.cust, job.veh].some((field) => (field ?? '').toLowerCase().includes(needle)),
    )
  }, [onFloor, query])

  const columns = useMemo(
    () =>
      WORKSHOP_STAGES.map((stage, index) => ({
        stage,
        icon: STAGE_ICON[index],
        jobs: visible.filter((job) => railIndexFor(job.stage) === index),
      })),
    [visible],
  )

  const action = can('jobcards', 'c') ? (
    <Button size="md" onClick={() => setCreating(true)} aria-label={t('Check in a vehicle')}>
      <Icon name="Plus" size={16} />
      {isMobile ? null : t('Check in a vehicle')}
    </Button>
  ) : null

  const page = (children: ReactNode) => (
    <OpsPage icon="ClipboardList" title={t('Floor Board')} subtitle={t('Every car on the floor, by stage')} action={action}>
      {children}
      <JobCardForm open={creating} onClose={() => setCreating(false)} />
    </OpsPage>
  )

  if (jobs.isLoading) return page(<Card className="p-6"><Loading label={t('Loading job cards...')} /></Card>)
  if (jobs.isError) {
    return page(
      <Card className="p-6">
        <ErrorState title={t("Couldn't load this")} description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      </Card>,
    )
  }

  const blockedRows = blocked.data?.rows ?? []
  const jobsWaiting = (reason: BlockedWorkItem['reason']) =>
    String(new Set(blockedRows.filter((row) => row.reason === reason).map((row) => row.jobCardId)).size)
  const blockedUnknown = workshopFloorApi === null || blocked.isError
  const blockedValue = (reason: BlockedWorkItem['reason']) =>
    blockedUnknown ? '—' : blocked.isLoading ? '…' : jobsWaiting(reason)

  const kpis: OpsKpi[] = [
    { label: t('On the floor'), value: String(onFloor.length), icon: 'Car' },
    {
      label: t('Waiting on customer'),
      value: blockedValue('approval'),
      icon: 'FileCheck',
      attention: blockedRows.some((row) => row.reason === 'approval'),
    },
    {
      label: t('Waiting on parts'),
      value: blockedValue('parts'),
      icon: 'Package',
      attention: blockedRows.some((row) => row.reason === 'parts'),
    },
    {
      label: t('Ready for delivery'),
      value: String(onFloor.filter((job) => railIndexFor(job.stage) === DELIVERY_INDEX).length),
      icon: 'CheckCircle',
    },
  ]

  return page(
    <>
      <KpiGrid kpis={kpis} />
      {workshopFloorApi === null ? (
        <AbsentNote>{t('Waiting on customer and waiting on parts are read from the live API; this build has none.')}</AbsentNote>
      ) : null}
      <Input
        type="search"
        aria-label={t('Search by job, customer or vehicle')}
        placeholder={t('Search by job, customer or vehicle')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        inputSize="sm"
        className="w-full sm:w-80"
      />
      {blocked.isError ? (
        <Card className="p-4">
          <ErrorState
            title={t('Could not read the blocked work')}
            description={blocked.error?.message}
            onRetry={() => void blocked.refetch()}
          />
        </Card>
      ) : null}
      <div className="overflow-x-auto pb-2">
        <div className="flex flex-col gap-3 sm:grid sm:min-w-[960px] sm:grid-cols-6">
          {columns.map((column) => (
            <section
              key={column.stage}
              aria-label={t(column.stage)}
              className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-inset p-3"
            >
              <div className="flex items-center gap-2 px-1">
                <Icon name={column.icon} size={15} className="text-salis-blue" />
                <h2 className="m-0 flex-1 truncate text-sm font-bold text-heading">{t(column.stage)}</h2>
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{column.jobs.length}</Badge>
              </div>
              {column.jobs.map((job) => (
                <FloorCard
                  key={job.id}
                  job={job}
                  block={blockFor(job)}
                  technician={techName(job.assignedTechId)}
                  language={language}
                />
              ))}
            </section>
          ))}
        </div>
      </div>
    </>,
  )
}

function FloorCard({
  job,
  block,
  technician,
  language,
}: {
  job: JobRow
  block: BlockedWorkItem | undefined
  technician: string | undefined
  language: string
}) {
  const { t } = usePreferences()
  const eta = job.etaPaused ? t('Paused') : job.etaAt ? `${t('Expected done')} ${when(job.etaAt, language)}` : null
  return (
    <Link
      to={`/job-detail?id=${encodeURIComponent(job.id)}`}
      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-[12.5px] no-underline transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
    >
      <div className="flex items-center justify-between gap-2">
        <span dir="ltr" className="font-mono text-xs font-semibold text-salis-blue">{job.id}</span>
        {block ? (
          <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
            {t(REASON_LABEL[block.reason])} · {ageLabel(block.ageMinutes, t)}
          </Badge>
        ) : (
          <PriorityBadge value={job.pr} label={t(job.pr)} />
        )}
      </div>
      <p className="m-0 text-sm font-semibold text-heading">{job.veh}</p>
      <p className="m-0 text-muted">{job.cust}</p>
      <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-muted">
        <span className="inline-flex items-center gap-1">
          <Icon name="User" size={13} />
          {technician ?? t('Unassigned')}
        </span>
        {eta ? (
          <span className="inline-flex items-center gap-1">
            <Icon name="Clock" size={13} />
            {eta}
          </span>
        ) : null}
      </div>
    </Link>
  )
}
