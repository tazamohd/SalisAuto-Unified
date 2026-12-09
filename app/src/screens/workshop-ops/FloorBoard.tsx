import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { PriorityBadge } from '@/components/ui/Badge'
import { StatusChip } from '@/components/ui/StatusChip'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { MonoId } from '@/components/ui/MonoId'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { workshopFloorApi, type BlockedWorkItem } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import type { JobRow } from '@/screens/workshop/stages'
import { BLOCKED_WORK_KEY } from './BlockedWork'
import { useFloorJobs } from './floor-jobs'
import { ageLabel } from './floor-time'
import { AbsentNote, when, type OpsKpi } from './OpsKit'

/** Floor board — every car still on the workshop floor, one column per step of
 *  the six-step rail (check-in → delivery).
 *
 *  Each column is the server's own `stage=<stage>` list (`useFloorJobs`), so
 *  a busy floor is not cut off at page 1, and its count is the server's total.
 *  Invoiced and closed cards have left the floor and are not shown; nor are
 *  delivered or cancelled ones. A card opens its job card, whose stepper
 *  agrees with the column it came from.
 *
 *  "Waiting on customer" and "Waiting on parts" are not guessed from the card:
 *  they are the server's blocked-work list (CC-10), the same rows the
 *  Blocked Work screen shows, matched to the card by id. With no API there is
 *  no such list, and the two tiles say so instead of showing a zero.
 *
 *  Moving a card is not done here. A stage changes only through
 *  `POST /jobs/:id/transition` on the job card, where the gates run. */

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
  useMobileAppBar({ title: t('Floor Board') })
  const [creating, setCreating] = useState(false)

  /* Deferred so typing does not send six requests per keystroke. */
  const search = useDeferredValue(query)
  const jobs = useFloorJobs(search)
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const blocked = useQuery({
    queryKey: BLOCKED_WORK_KEY,
    queryFn: () => workshopFloorApi!.blockedWork(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 60_000,
  })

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

  const columns = WORKSHOP_STAGES.map((stage, index) => ({
    stage,
    icon: STAGE_ICON[index],
    ...jobs.columns[index],
  }))
  const count = (total: number, lowerBound: boolean) => `${total}${lowerBound ? '+' : ''}`

  const action = can('jobcards', 'c') ? (
    <Button size="md" onClick={() => setCreating(true)} aria-label={t('Check in a vehicle')}>
      <Icon name="Plus" size={18} />
      {isMobile ? null : t('Check in a vehicle')}
    </Button>
  ) : null

  const page = (children: ReactNode) => (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Floor Board"
        titleEn="Technicians & bays"
        subtitle="Every car on the floor, by stage"
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Floor Board' }]}
        primaryAction={action ?? undefined}
      />
      {children}
      <JobCardForm open={creating} onClose={() => setCreating(false)} />
    </div>
  )

  if (jobs.isLoading) return page(<Card><Loading label={t('Loading job cards...')} /></Card>)
  if (jobs.error) {
    return page(
      <Card>
        <ErrorState title={t("Couldn't load this")} description={jobs.error.message} onRetry={jobs.refetch} />
      </Card>,
    )
  }

  const blockedRows = blocked.data?.rows ?? []
  const jobsWaiting = (reason: BlockedWorkItem['reason']) =>
    String(new Set(blockedRows.filter((row) => row.reason === reason).map((row) => row.jobCardId)).size)
  const blockedUnknown = workshopFloorApi === null || blocked.isError
  const blockedValue = (reason: BlockedWorkItem['reason']) =>
    blockedUnknown ? '—' : blocked.isLoading ? '…' : jobsWaiting(reason)

  const floorTotal = columns.reduce((sum, column) => sum + column.total, 0)

  const kpis: OpsKpi[] = [
    {
      label: t('On the floor'),
      value: count(floorTotal, columns.some((column) => column.totalIsLowerBound)),
      icon: 'Car',
    },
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
      value: count(columns[DELIVERY_INDEX].total, columns[DELIVERY_INDEX].totalIsLowerBound),
      icon: 'CheckCircle',
    },
  ]

  return page(
    <>
      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} icon={kpi.icon} tone={kpi.attention ? 'attention' : 'default'} />
        ))}
      </KpiGrid>
      {workshopFloorApi === null ? (
        <AbsentNote>{t('Waiting on customer and waiting on parts are recorded on the workshop server; this build is not connected to it.')}</AbsentNote>
      ) : null}
      <Search
        label="Search by job, customer or vehicle"
        placeholder={t('Search by job, customer or vehicle')}
        value={query}
        onChange={setQuery}
        className="w-full sm:w-80"
      />
      {blocked.isError ? (
        <Card>
          <ErrorState
            title={t('Could not read the blocked work')}
            description={blocked.error?.message}
            onRetry={() => void blocked.refetch()}
          />
        </Card>
      ) : null}
      {floorTotal === 0 ? (
        <Card>
          <EmptyState
            icon="Car"
            title={query.trim() ? t('No card matches your search') : t('No cars on the floor')}
            description={
              query.trim()
                ? t('Try a job number, a customer name or a plate.')
                : t('Cars appear here from check-in until they are delivered.')
            }
          />
        </Card>
      ) : (
      <div className="overflow-x-auto pb-2">
        <div className="flex flex-col gap-3 sm:grid sm:min-w-[960px] sm:grid-cols-6">
          {columns.map((column) => (
            <section
              key={column.stage}
              aria-label={t(column.stage)}
              className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-inset p-3"
            >
              <div className="flex items-center gap-2 px-1">
                <Icon name={column.icon} size={16} className="text-blue-ink" />
                <h2 className="m-0 flex-1 truncate text-sm font-bold text-heading">{t(column.stage)}</h2>
                <StatusChip tone="progress">
                  <span dir="ltr" className="font-mono">{count(column.total, column.totalIsLowerBound)}</span>
                </StatusChip>
              </div>
              {column.rows.map((job) => (
                <FloorCard
                  key={job.id}
                  job={job}
                  block={blockFor(job)}
                  technician={techName(job.assignedTechId)}
                  language={language}
                />
              ))}
              {column.total > column.rows.length ? (
                <p className="m-0 px-1 text-xs text-muted">
                  {t('More cards than fit here. Search to narrow the board.')}
                </p>
              ) : null}
            </section>
          ))}
        </div>
      </div>
      )}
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
      to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-xs no-underline transition-colors duration-200 hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue motion-reduce:transition-none"
    >
      <div className="flex items-center justify-between gap-2">
        <MonoId id={job.id} className="text-link" />
        {block ? (
          <StatusChip tone="attention">
            {t(REASON_LABEL[block.reason])} · {ageLabel(block.ageMinutes, t)}
          </StatusChip>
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
