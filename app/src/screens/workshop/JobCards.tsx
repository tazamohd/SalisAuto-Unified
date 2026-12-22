import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ListPage, ListToolbar } from '@/components/shell/ListPage'
import { useCommand, type Command } from '@/components/shell/commands'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { Tabs, TabList, Tab } from '@/components/ui/Tabs'
import { Bilingual } from '@/components/ui/Bilingual'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { PipelineStrip } from '@/components/ui/PipelineStrip'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MonoId } from '@/components/ui/MonoId'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ErrorState } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection, useWholeCollection } from '@/data/useCollection'
import { JobCardForm } from './JobCardForm'
import { jobStatusFor, RAIL_STAGES, railIndexForJob, type JobRow } from './stages'

/** The list's row. `JobRow` is `RowOf<'jobs'>` plus the fields the live
 *  server serves and the generated fixture row does not — `assignedTechId`
 *  among them, which is what the Technician column reads. Shared with the
 *  stage screens rather than redeclared here. */
type Job = JobRow

/** The status tabs, in the order a card moves through them. `all` first. */
const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
] as const

/** A card still on the workshop's books: not yet handed back, not cancelled. */
const OPEN_STATUSES: ReadonlySet<string> = new Set(['pending', 'in_progress', 'completed'])

const PAGE_SIZE = 25

type Period = 'any' | 'week'

/** Job card registry — the workshop's work queue (JobCards.dc.html).
 *
 *  "New Job Card" is gated on `jobcards:c`: a technician or QC inspector can
 *  view the list but can't open one, so the button is hidden rather than
 *  shown-and-rejected. The server re-checks the same grant on `POST /jobs`;
 *  hiding the button is what the user sees, not what stops them (§36).
 *
 *  The design's list also draws a plate and an invoice total per row; the
 *  `jobs` list row carries neither (the plate lives on the vehicle, the total
 *  on the estimate and invoice), so those columns are not drawn rather than
 *  filled with a dash on every row. Opened date and technician are drawn
 *  from the row's own `_createdAt` and `assignedTechId`.
 *
 *  The status tab lives in the URL (`?status=`), so the dashboard's pipeline
 *  tiles open the list on their own tab and a reload keeps it. */
export function JobCards() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const requestedStage = params.get('stage')
  const stageFilter = RAIL_STAGES.find((stage) => stage.id === requestedStage)?.id
  /* The whole register, not its first page.
   *
   *  This screen paginates, exports and counts: the pager says how many cards
   *  there are, the export is a file of the cards the garage actually has, and
   *  the header says how many are still open. All three used to be computed
   *  over one page of the API — 200 rows — so a garage with more job cards
   *  than that exported a file that was missing the rest, counted the open
   *  cards of one page as the workshop's open cards, and offered a pager
   *  whose total was a page size. `useWholeCollection` reads the pages until
   *  one comes back short, so the numbers are the workshop's. */
  const { data: jobs = [], isLoading, isError, error, refetch } = useWholeCollection('jobs')
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  const [techFilter, setTechFilter] = useState('')
  const [period, setPeriod] = useState<Period>('any')
  const [page, setPage] = useState(1)

  useMobileAppBar({ title: t('Job Cards') })

  const statusParam = params.get('status') ?? 'all'
  const status = STATUS_TABS.some((tab) => tab.id === statusParam) ? statusParam : 'all'
  const rows = jobs as readonly Job[]

  /* The technician's name, read off the card where the card carries it. The
   * roster is a module of its own and a role that may read the cards need not
   * hold it — the accountant bills them and holds no roster grant — so a card
   * with a technician on it was being listed to such a role as unassigned. The
   * roster read stays as the fallback for the offline fixture. */
  const techName = useMemo(() => {
    const names = new Map<string, string>()
    for (const job of rows) {
      if (job.assignedTechId && job.assignedTechName) {
        names.set(job.assignedTechId, job.assignedTechName)
      }
    }
    for (const tech of (technicians.data ?? []) as readonly { _id?: string; name?: string }[]) {
      if (tech._id && tech.name) names.set(tech._id, tech.name)
    }
    return (id: string | null | undefined) => (id ? names.get(id) : undefined)
  }, [rows, technicians.data])

  /** Technicians who hold at least one card in the list, for the filter. */
  const techOptions = useMemo(() => {
    const ids = [...new Set(rows.map((job) => job.assignedTechId).filter((id): id is string => Boolean(id)))]
    return ids
      .map((id) => ({ id, name: techName(id) ?? id }))
      .sort((a, b) => a.name.localeCompare(b.name, language))
  }, [rows, techName, language])

  const commands = useMemo<Command[]>(
    () => can('jobcards', 'c')
      ? [{ id: 'jobs:add', label: 'New Job Card', icon: 'Plus', group: 'create', shortcut: 'N', run: () => setCreating(true) }]
      : [],
    [can],
  )
  useCommand(commands)

  const filterGroups = useMemo<FilterGroup[]>(() => {
    const unique = (fn: (job: Job) => string) => [...new Set(rows.map(fn))].filter(Boolean)
    return [
      { id: 'priority', label: 'Priority', icon: 'Flag', options: unique((j) => j.pr) },
      { id: 'service', label: 'Service Type', icon: 'Wrench', options: unique((j) => j.svc) },
    ]
  }, [rows])

  /** Everything but the status tab, so each tab's count reads the same
   *  search and filters the list does. */
  const narrowed = useMemo(() => {
    let result = rows
    if (stageFilter) {
      const railIndex = RAIL_STAGES.findIndex((stage) => stage.id === stageFilter)
      result = result.filter((job) => railIndexForJob(job) === railIndex)
    }
    const needle = query.trim().toLowerCase()
    if (needle) {
      result = result.filter((job) =>
        [job.id, job.cust, job.veh].some((field) => (field ?? '').toLowerCase().includes(needle))
      )
    }
    if (activeFilters.length > 0) {
      const groups = new Map<string, string[]>()
      for (const f of activeFilters) {
        const arr = groups.get(f.groupId) ?? []
        arr.push(f.value)
        groups.set(f.groupId, arr)
      }
      result = result.filter((job) => {
        for (const [groupId, values] of groups) {
          const field = groupId === 'priority' ? job.pr : job.svc
          if (!values.includes(field)) return false
        }
        return true
      })
    }
    if (techFilter) result = result.filter((job) => job.assignedTechId === techFilter)
    if (period === 'week') {
      const since = startOfWeek(new Date()).getTime()
      result = result.filter((job) => job._createdAt !== undefined && Date.parse(job._createdAt) >= since)
    }
    return result
  }, [rows, query, activeFilters, techFilter, period, stageFilter])

  const counts = useMemo(() => {
    const byStatus = new Map<string, number>()
    for (const job of narrowed) {
      const { key } = jobStatusFor(job)
      byStatus.set(key, (byStatus.get(key) ?? 0) + 1)
    }
    return byStatus
  }, [narrowed])

  const filtered = useMemo(
    () => (status === 'all' ? narrowed : narrowed.filter((job) => jobStatusFor(job).key === status)),
    [narrowed, status]
  )
  /* The pipeline strip counts every card on the rail, whatever the tab, so
   * it reads the same stage vocabulary the dashboard and the card use. */
  const pipelineStages = RAIL_STAGES.map((stage, index) => ({
    ...stage,
    count: rows.filter((job) => railIndexForJob(job) === index).length,
    icon: ['LogIn', 'ClipboardCheck', 'FileText', 'Wrench', 'ShieldCheck', 'Car'][index] ?? 'Circle',
  }))
  const selectStage = (id: string) => {
    const next = new URLSearchParams(params)
    if (stageFilter === id) next.delete('stage')
    else next.set('stage', id)
    setParams(next, { replace: true })
    setPage(1)
  }
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const openCount = rows.filter((job) => OPEN_STATUSES.has(jobStatusFor(job).key)).length
  const filtering = Boolean(query.trim() || activeFilters.length || techFilter || period !== 'any' || status !== 'all' || stageFilter)

  function pickStatus(next: string) {
    const nextParams = new URLSearchParams(params)
    if (next === 'all') nextParams.delete('status')
    else nextParams.set('status', next)
    setParams(nextParams, { replace: true })
    setPage(1)
  }

  function clearFilters() {
    setQuery('')
    setActiveFilters([])
    setTechFilter('')
    setPeriod('any')
    const next = new URLSearchParams(params)
    next.delete('status')
    next.delete('stage')
    setParams(next, { replace: true })
    setPage(1)
  }

  function exportRows(list: readonly Job[]) {
    const header = ['Job Card', 'Opened on', 'Customer', 'Vehicle', 'Service', 'Priority', 'Status', 'Technician']
    const lines = list.map((job) =>
      [
        job.id,
        job._createdAt ?? '',
        job.cust,
        job.veh,
        job.svc,
        job.pr,
        jobStatusFor(job).key,
        techName(job.assignedTechId) ?? '',
      ]
        .map(csvCell)
        .join(',')
    )
    downloadCsv(`job-cards-${new Date().toISOString().slice(0, 10)}.csv`, [header.join(','), ...lines])
  }

  const opened = (job: Job) => (job._createdAt ? formatDate(job._createdAt, language) : '—')

  /* The board's columns that the record can fill: the card (with the day it
   * was opened under its code, as the board stacks them), customer, vehicle,
   * service, status and technician. The board's Total has no field on a job
   * row and is not drawn; priority, which the board does not give a column,
   * rides in the service cell so the list still shows it. */
  const columns: Column<Job>[] = [
    {
      header: 'Job Card',
      cell: (job) => (
        <span className="flex flex-col items-start">
          <MonoId id={job.id} to={`/job-card-detail?id=${job.id}`} />
          <span className="whitespace-nowrap text-xs text-muted">{opened(job)}</span>
        </span>
      ),
      sortKey: 'id',
      sortValue: (job) => job.id,
    },
    {
      header: 'Customer',
      cell: (job) => <span className="font-semibold text-heading">{job.cust}</span>,
      sortKey: 'cust',
      sortValue: (job) => job.cust,
    },
    { header: 'Vehicle', cell: (job) => job.veh },
    {
      header: 'Service',
      cell: (job) => <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />,
      sortValue: (job) => job.svc,
    },
    {
      /* Priority stands in its own column, as the board's header row draws
       *  it — folded into Service it could not be sorted, and a queue's
       *  urgency is exactly what a counter wants to order by. */
      header: 'Priority',
      cell: (job) => <PriorityBadge value={job.pr} label={t(job.pr)} />,
      sortValue: (job) => job.pr,
    },
    {
      header: 'Status',
      cell: (job) => <StatusChip tone={toneOf(jobStatusFor(job).key)}>{t(jobStatusFor(job).label)}</StatusChip>,
      sortKey: 'st',
      sortValue: (job) => jobStatusFor(job).label,
    },
    {
      header: 'Technician',
      cell: (job) => techName(job.assignedTechId) ?? <span className="text-muted">{t('Unassigned')}</span>,
    },
  ]

  const tabs = STATUS_TABS.map((tab) => ({
    ...tab,
    count: tab.id === 'all' ? narrowed.length : (counts.get(tab.id) ?? 0),
  }))

  /* A tablist at every width, as both boards draw it: picking a status
   * narrows the list in place rather than navigating. The phone's is the
   * scrolling pill row. */
  const statusFilter = (
    <Tabs value={status} onChange={pickStatus} variant={isMobile ? 'pill' : 'underline'}>
      <TabList label="Filter by status">
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id}>
            <span className="inline-flex items-center gap-2">
              <Bilingual en={tab.label} inline className="whitespace-nowrap" />
              <span dir="ltr" className="rounded-full bg-chip px-2 font-mono text-xs font-semibold text-body">
                {tab.count}
              </span>
            </span>
          </Tab>
        ))}
      </TabList>
    </Tabs>
  )

  const toolbar = (
    <ListToolbar className={isMobile ? 'px-4 py-3' : undefined}>
      <Search
        value={query}
        onChange={(next) => {
          setQuery(next)
          setPage(1)
        }}
        label="Search job cards"
        placeholder={t('Search job cards...')}
        className="min-w-[220px] flex-1"
      />
      <Select
        aria-label={t('Technician')}
        value={techFilter}
        onChange={(event) => {
          setTechFilter(event.target.value)
          setPage(1)
        }}
        className="w-auto min-w-[160px]"
      >
        <option value="">{t('All technicians')}</option>
        {techOptions.map((tech) => (
          <option key={tech.id} value={tech.id}>
            {tech.name}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t('Opened on')}
        value={period}
        onChange={(event) => {
          setPeriod(event.target.value as Period)
          setPage(1)
        }}
        className="w-auto min-w-[140px]"
      >
        <option value="any">{t('Any time')}</option>
        <option value="week">{t('This week')}</option>
      </Select>
      <Button
        variant="secondary"
        onClick={() => setShowFilters(!showFilters)}
        aria-expanded={showFilters}
        aria-label={isMobile ? t('Filters') : undefined}
      >
        <Icon name="SlidersHorizontal" size={16} />
        {isMobile ? null : t('Filters')}
        {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
      </Button>
    </ListToolbar>
  )

  const primary = can('jobcards', 'c') ? (
    <Button onClick={() => setCreating(true)} aria-label={isMobile ? t('New Job Card') : undefined}>
      <Icon name="Plus" size={18} />
      {isMobile ? <span className="sr-only">{t('New Job Card')}</span> : t('New Job Card')}
    </Button>
  ) : undefined

  const subtitle = `${openCount} ${t('open cards')}`

  return (
    <>
      <ListPage
        header={{
          title: 'Job Cards',
          titleEn: 'Job cards',
          subtitle,
          breadcrumb: isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Job Cards' }],
          compact: isMobile,
          // Export needs the export letter on job cards (audit RP3, RD5).
          secondaryActions: isMobile || !can('jobcards', 'x') ? undefined : (
            <Button variant="secondary" onClick={() => exportRows(filtered)} disabled={filtered.length === 0}>
              <Icon name="Download" size={18} />
              {t('Export')}
            </Button>
          ),
          primaryAction: primary,
        }}
        filters={
          <div className="flex flex-col gap-3">
            <PipelineStrip stages={pipelineStages} active={stageFilter} onSelect={selectStage} label="Job pipeline" />
            {statusFilter}
            {showFilters ? (
              <AdvancedFilters
                groups={filterGroups}
                active={activeFilters}
                onSelect={(groupId, value) => setActiveFilters((prev) => [...prev, { groupId, value }])}
                onRemove={(groupId, value) =>
                  setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))
                }
                onClear={() => setActiveFilters([])}
              />
            ) : null}
          </div>
        }
      >
        {isError ? (
          <Card>
            <ErrorState description={error?.message} onRetry={() => void refetch()} />
          </Card>
        ) : (
          <DataTable
            caption="Job cards"
            columns={columns}
            rows={pageRows}
            rowKey={(job) => job.id}
            loading={isLoading}
            toolbar={toolbar}
            minWidth={960}
            onRowClick={(job) => navigate(`/job-card-detail?id=${job.id}`)}
            /* The pager is always drawn, as the board's footer is, so its
             * "of n" is the list's own count even on one page. */
            pagination={{ page: current, pageSize: PAGE_SIZE, total: filtered.length, onPageChange: setPage }}
            mobileCard={(job) => (
              <>
                <MobileCardHeader
                  title={job.id}
                  code
                  trailing={<StatusChip tone={toneOf(jobStatusFor(job).key)}>{t(jobStatusFor(job).label)}</StatusChip>}
                />
                <MobileCardRow>{job.cust}</MobileCardRow>
                <MobileCardRow>{job.veh}</MobileCardRow>
                <div className="flex flex-wrap items-center gap-2">
                  <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />
                  <PriorityBadge value={job.pr} label={t(job.pr)} />
                  {techName(job.assignedTechId) ? (
                    <span className="text-xs text-muted">{techName(job.assignedTechId)}</span>
                  ) : null}
                </div>
              </>
            )}
            emptyState={
              filtering
                ? {
                    title: 'No matching job cards',
                    description: 'Try a different customer, vehicle or job number.',
                    onClearFilters: clearFilters,
                  }
                : {
                    title: 'No job cards yet',
                    description: 'Check a vehicle in to open the first job card.',
                  }
            }
          />
        )}
      </ListPage>
      <JobCardForm open={creating} onClose={() => setCreating(false)} />
    </>
  )
}

/** Sunday 00:00 local — the first day of the Saudi working week. */
function startOfWeek(now: Date): Date {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start
}

/** One CSV field, quoted when it holds a comma, quote or line break. */
function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Save the lines as a UTF-8 CSV with a BOM, so Excel opens Arabic names
 *  in the right encoding. */
function downloadCsv(filename: string, lines: readonly string[]) {
  const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
