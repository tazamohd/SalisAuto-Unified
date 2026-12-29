import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ListPage, ListToolbar } from '@/components/shell/ListPage'
import { useCommand, type Command } from '@/components/shell/commands'
import { compareValues, DataTable, type Column, type SortState, type SortValue } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { PipelineStrip } from '@/components/ui/PipelineStrip'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MonoId } from '@/components/ui/MonoId'
import { Money } from '@/components/ui/Money'
import { PlateTag } from '@/components/ui/PlateTag'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { downloadCsv, toCsv } from '@/lib/csv'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ErrorState } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection, useWholeCollection } from '@/data/useCollection'
import { jobTotalsApi, type JobTotal } from '@/data/repository'
import { JobCardForm } from './JobCardForm'
import { isUnlinked, UnlinkedMark } from './UnlinkedVehicle'
import { BOARD_STATUSES, isJobStage, jobStatusFor, RAIL_STAGES, railIndexForJob, railLabelFor, type JobRow } from './stages'

/** The list's row. `JobRow` is `RowOf<'jobs'>` plus the fields the live
 *  server serves and the generated fixture row does not — `assignedTechId`
 *  among them, which is what the Technician column reads. Shared with the
 *  stage screens rather than redeclared here. */
type Job = JobRow

/** A card still on the workshop's books: not yet handed back, not cancelled. */
const OPEN_STATUSES: ReadonlySet<string> = new Set(['pending', 'in_progress', 'completed'])

const PAGE_SIZE = 25

type Period = 'any' | 'week'

/** The board opens a row on the ported Job Card screen. */
const jobCardRoute = (id: string) => `/job-card-detail?id=${encodeURIComponent(id)}`

/** What each sortable column orders by. The table is handed one page, so the
 *  screen sorts the whole list before cutting the page out of it. */
const SORT_VALUES: Readonly<Record<string, (job: Job) => SortValue>> = {
  id: (job) => job.id,
  cust: (job) => job.cust,
  svc: (job) => job.svc,
  pr: (job) => PRIORITY_ORDER.indexOf(job.pr),
  st: (job) => BOARD_STATUSES.findIndex((entry) => entry.id === jobStatusFor(job).key),
}

/** Low to urgent, so sorting by priority follows urgency and not the alphabet. */
const PRIORITY_ORDER: readonly string[] = ['low', 'medium', 'high', 'urgent']

/** Job card registry — the workshop's work queue (JobCards.dc.html).
 *
 *  "New Job Card" is gated on `jobcards:c`: a technician or QC inspector can
 *  view the list but can't open one, so the button is hidden rather than
 *  shown-and-rejected. The server re-checks the same grant on `POST /jobs`;
 *  hiding the button is what the user sees, not what stops them (§36).
 *
 *  BOARD-006 · the plate comes with the card (`plate`, from its linked
 *  vehicle) and can be searched. The phone does not: it is contact data, so
 *  it is read from the customer register for the page on screen, by a role
 *  that may read it there. A card with no linked record shows neither.
 *
 *  The list opens newest first, and a column header sorts every card the
 *  filters leave, not the page on screen.
 *
 *  FIX-009 · the Total column. A job's money lives on its documents, so the
 *  total is the server's answer to `GET /job-totals` for the page on screen:
 *  the live invoices net of credit, else the latest approved estimate, else
 *  none (`entities/job-total.ts`). The column is drawn only for a role that
 *  may read invoices, or estimates with their prices (not technician or QC),
 *  and only against the live API — a total
 *  from fixtures would be a figure no document carries. A job with no total
 *  says "Not quoted" (or "Not invoiced" to a role that reads invoices only),
 *  never a zero. The export stays without totals: it covers every filtered
 *  card, and totals are read a page at a time.
 *
 *  FIX-006 · one stage filter. The design draws a single strip of stages with
 *  counts; a merge had left two strips competing above the list, the stage
 *  pipeline and a row of board-status tabs, whose counts disagreed (the
 *  pipeline counted every card whatever else was chosen). The pipeline strip
 *  is the stage filter, in the URL as `?stage=`; board status is a field
 *  filter beside the technician, in the URL as `?status=`. Every count on
 *  the strip reads the list with every other filter applied, so a stage's
 *  number is the number of rows choosing it shows.
 *
 *  D2 · the six tiles are the workshop floor's own stages — the same six
 *  `GET /reports/workshop` counts for the dashboard (`jobs.byStage`). A card
 *  past the floor (`invoiced`/`closed`, or a delivered/cancelled row without
 *  a recorded stage) sits on no tile, so the strip and the dashboard cannot
 *  disagree about Delivery by counting a handed-back car. */
export function JobCards() {
  const { t, language } = usePreferences()
  const { can, fieldHidden } = useSession()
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
  /* The names behind the filter. A role with no grant on technicians reads the
   * name on the card itself, so the refused request is never made. */
  const technicians = useCollection(
    'technicians',
    { pageSize: MAX_PAGE_SIZE },
    { enabled: can('technicians', 'v') },
  )
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  const [techFilter, setTechFilter] = useState('')
  const [period, setPeriod] = useState<Period>('any')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<SortState | null>(null)
  const toast = useToast()

  useMobileAppBar({ title: t('Job Cards') })

  const statusParam = params.get('status') ?? 'all'
  const status = BOARD_STATUSES.some((entry) => entry.id === statusParam) ? statusParam : 'all'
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
      { id: 'service', label: 'Service Type', icon: 'Wrench', options: unique((j) => j.svc), optionLabel: (value) => value.replace(/_/g, ' ') },
    ]
  }, [rows])

  /** Every filter but the stage, so the stage strip counts what the list
   *  would show for each stage. */
  const narrowed = useMemo(() => {
    let result = rows
    if (status !== 'all') result = result.filter((job) => jobStatusFor(job).key === status)
    const needle = query.trim().toLowerCase()
    if (needle) {
      const plateNeedle = plateKey(needle)
      result = result.filter((job) =>
        [job.id, job.cust, job.veh, job.plate].some((field) => (field ?? '').toLowerCase().includes(needle)) ||
        /* A plate is typed with or without its space, in either digits. */
        (job.plate && plateNeedle ? plateKey(job.plate).includes(plateNeedle) : false)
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
  }, [rows, query, activeFilters, techFilter, period, status])

  const stageIndex = stageFilter ? RAIL_STAGES.findIndex((stage) => stage.id === stageFilter) : -1
  const filtered = useMemo(() => {
    const kept = stageIndex < 0 ? [...narrowed] : narrowed.filter((job) => railIndexForJob(job) === stageIndex)
    const value = sort ? SORT_VALUES[sort.key] : undefined
    const newestFirst = (a: Job, b: Job) => (b._createdAt ?? '').localeCompare(a._createdAt ?? '')
    if (!sort || !value) return kept.sort(newestFirst)
    const factor = sort.direction === 'ascending' ? 1 : -1
    return kept.sort((a, b) => factor * compareValues(value(a), value(b), language) || newestFirst(a, b))
  }, [narrowed, stageIndex, sort, language])
  /* One count per stage, over the same narrowed list the rows come from. */
  const pipelineStages = RAIL_STAGES.map((stage, index) => ({
    ...stage,
    count: narrowed.filter((job) => railIndexForJob(job) === index).length,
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

  /* FIX-009 · the page's totals, read only by a role that may see the money
   * on the documents they come from: invoices, or estimates whose prices are
   * not hidden from it (technician's are). The server applies the same rule. */
  const mayReadMoney = can('invoices', 'v') || (can('estimates', 'v') && !fieldHidden('Estimate prices'))
  const totalsApi = mayReadMoney ? jobTotalsApi : null
  const showTotals = totalsApi !== null
  const pageIds = pageRows.map((job) => job._id).filter((id): id is string => Boolean(id))
  const jobTotals = useQuery({
    queryKey: ['job-totals', pageIds],
    queryFn: () => (totalsApi ? totalsApi.totals(pageIds) : Promise.reject(new Error('No totals API'))),
    enabled: showTotals && pageIds.length > 0,
    /* A total moves when an estimate is approved or an invoice issued or
     * credited, and those happen on other screens through their own APIs,
     * not through a collection mutation that could invalidate this key. So the
     * totals are never served from cache: coming back to the list, or to the
     * window, always asks the server again. */
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
  const totalOf = useMemo(() => {
    const byJob = new Map<string, JobTotal>()
    for (const entry of jobTotals.data?.totals ?? []) byJob.set(entry.jobCardId, entry)
    return byJob
  }, [jobTotals.data])

  /* The phones of the customers on the page, from the register that guards
   * them: the read is refused without `customers:v`, and the server drops the
   * phone for a role the contact rule hides it from. */
  const mayReadPhones = can('customers', 'v') && !fieldHidden('Customer contact details')
  const customerIds = [...new Set(pageRows.map((job) => job.customerId).filter((id): id is string => Boolean(id)))].sort()
  const customers = useCollection(
    'customers',
    { filter: { id: customerIds.join(',') }, pageSize: PAGE_SIZE },
    { enabled: mayReadPhones && customerIds.length > 0 },
  )
  const phoneOf = new Map<string, string>()
  if (mayReadPhones) {
    for (const customer of (customers.data ?? []) as readonly { _id?: string; phone?: string | null }[]) {
      if (customer._id && customer.phone) phoneOf.set(customer._id, customer.phone)
    }
  }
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
    const header = ['Job Card', 'Opened on', 'Customer', 'Vehicle', 'Plate', 'Service', 'Priority', 'Status', 'Technician']
    const lines = list.map((job) => [
      job.id,
      job._createdAt ?? '',
      job.cust,
      job.veh,
      job.plate ?? '',
      t((job.svc ?? '').replace(/_/g, ' ')),
      t(job.pr),
      t(jobStatusFor(job).label),
      techName(job.assignedTechId) ?? '',
    ])
    const saved = downloadCsv(
      `job-cards-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(header.map((label) => t(label)), lines),
    )
    if (!saved) toast.show({ title: t('Export failed'), error: true })
  }

  const opened = (job: Job) => (job._createdAt ? formatDate(job._createdAt, language) : '—')

  /* The board's columns that the record can fill: the card (with the day it
   * was opened under its code, as the board stacks them), customer, vehicle,
   * service, status and technician, and — for a role that may read what a
   * job costs — the board's Total, from the job's documents (FIX-009). */
  const columns: Column<Job>[] = [
    {
      header: 'Job Card',
      cell: (job) => (
        <span className="flex flex-col items-start">
          <MonoId id={job.id} to={jobCardRoute(job.id)} />
          <span className="whitespace-nowrap text-xs text-muted">{opened(job)}</span>
        </span>
      ),
      sortKey: 'id',
    },
    {
      header: 'Customer',
      cell: (job) => {
        const phone = job.customerId ? phoneOf.get(job.customerId) : undefined
        return (
          <span className="flex flex-col items-start">
            <span className="font-semibold text-heading">{job.cust}</span>
            {phone ? (
              <span dir="ltr" className="whitespace-nowrap text-xs text-muted">
                {phone}
              </span>
            ) : null}
          </span>
        )
      },
      sortKey: 'cust',
    },
    {
      header: 'Vehicle',
      cell: (job) => (
        <span className="flex flex-col items-start gap-1">
          <span>{job.veh}</span>
          {job.plate ? <PlateTag plate={job.plate} /> : null}
          <UnlinkedMark job={job} />
        </span>
      ),
    },
    {
      header: 'Service',
      cell: (job) => <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />,
      sortKey: 'svc',
    },
    {
      /* Priority stands in its own column, as the board's header row draws
       *  it — folded into Service it could not be sorted, and a queue's
       *  urgency is exactly what a counter wants to order by. */
      header: 'Priority',
      cell: (job) => <PriorityBadge value={job.pr} label={t(job.pr)} />,
      sortKey: 'pr',
    },
    {
      header: 'Status',
      cell: (job) => (
        <span className="flex flex-col items-start gap-1">
          <StatusChip tone={toneOf(jobStatusFor(job).key)}>{t(jobStatusFor(job).label)}</StatusChip>
          {stageNote(job)}
        </span>
      ),
      sortKey: 'st',
    },
    {
      header: 'Technician',
      cell: (job) => techName(job.assignedTechId) ?? <span className="text-muted">{t('Unassigned')}</span>,
    },
    ...(showTotals
      ? [
          {
            header: 'Total',
            align: 'end',
            cell: (job: Job) => totalCell(job),
          } satisfies Column<Job>,
        ]
      : []),
  ]

  /** Where the work is, under the chip: "In Progress" covers four stages, and
   *  the other statuses already name theirs. */
  function stageNote(job: Job) {
    if (jobStatusFor(job).key !== 'in_progress' || !isJobStage(job.stage)) return null
    return <span className="whitespace-nowrap text-xs text-muted">{t(railLabelFor(job.stage))}</span>
  }

  /** One job's total, or why there is none. */
  function totalCell(job: Job) {
    if (jobTotals.isError) return <span className="text-muted">{t('Total unavailable')}</span>
    if (!jobTotals.data) return <span className="text-muted">{t('Loading')}</span>
    const entry = job._id ? totalOf.get(job._id) : undefined
    if (!entry) {
      return <span className="text-muted">{jobTotals.data.estimatesVisible ? t('Not quoted') : t('Not invoiced')}</span>
    }
    const source =
      entry.source === 'estimate'
        ? t('Approved estimate')
        : entry.documentCount > 1
          ? t('Several invoices')
          : t('Invoiced')
    return (
      <span className="flex flex-col items-end">
        <Money halalas={entry.totalHalalas} className="font-semibold text-heading" />
        <span className="whitespace-nowrap text-xs text-muted">{source}</span>
      </span>
    )
  }

  /* On a phone the search and one Filters button stay in reach and the rest
   * open under them, so the first card is on the first screen. The button
   * counts what is chosen, so a closed filter is never a hidden one. */
  const chosen =
    activeFilters.length +
    (isMobile ? [techFilter !== '', status !== 'all', period !== 'any'].filter(Boolean).length : 0)
  const filtersButton = (
    <Button
      variant="secondary"
      onClick={() => setShowFilters(!showFilters)}
      aria-expanded={showFilters}
      aria-label={isMobile ? (chosen > 0 ? `${t('Filters')} (${chosen})` : t('Filters')) : undefined}
    >
      <Icon name="SlidersHorizontal" size={16} />
      {isMobile ? null : t('Filters')}
      {chosen > 0 ? ` (${chosen})` : null}
    </Button>
  )

  const toolbar = (
    <ListToolbar className={isMobile ? 'px-4 py-3' : undefined}>
      {/* On a phone the search keeps its own line, so opening the filters
       *  cannot squeeze it. */}
      <div className={isMobile ? 'flex w-full items-center gap-3' : 'contents'}>
        <Search
          value={query}
          onChange={(next) => {
            setQuery(next)
            setPage(1)
          }}
          label="Search job cards"
          placeholder={t('Job number, plate or customer')}
          className={isMobile ? 'min-w-0 flex-1' : 'min-w-[220px] flex-1'}
        />
        {isMobile ? filtersButton : null}
      </div>
      {!isMobile || showFilters ? (
        <>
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
            aria-label={t('Status')}
            value={status}
            onChange={(event) => pickStatus(event.target.value)}
            className="w-auto min-w-[140px]"
          >
            <option value="all">{t('All statuses')}</option>
            {BOARD_STATUSES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {t(entry.label)}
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
        </>
      ) : null}
      {isMobile ? null : filtersButton}
      {/* With no rows left, the empty state carries this button instead. */}
      {filtering && filtered.length > 0 ? (
        <Button variant="ghost" onClick={clearFilters}>
          {t('Clear filters')}
        </Button>
      ) : null}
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
            {showFilters ? (
              <AdvancedFilters
                groups={filterGroups}
                active={activeFilters}
                onSelect={(groupId, value) => {
                  setActiveFilters((prev) => [...prev, { groupId, value }])
                  setPage(1)
                }}
                onRemove={(groupId, value) => {
                  setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))
                  setPage(1)
                }}
                onClear={() => {
                  setActiveFilters([])
                  setPage(1)
                }}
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
            sort={sort}
            onSortChange={(next) => {
              setSort(next)
              setPage(1)
            }}
            onRowClick={(job) => navigate(jobCardRoute(job.id))}
            /* The pager is always drawn, as the board's footer is, so its
             * "of n" is the list's own count even on one page. */
            pagination={{ page: current, pageSize: PAGE_SIZE, total: filtered.length, onPageChange: setPage }}
            mobileCard={(job) => (
              <>
                <MobileCardHeader
                  /* With a link inside, the card is no button: its code is
                   * then the way in for a keyboard. */
                  leading={isUnlinked(job) ? <MonoId id={job.id} to={jobCardRoute(job.id)} /> : undefined}
                  title={job.id}
                  code
                  trailing={<StatusChip tone={toneOf(jobStatusFor(job).key)}>{t(jobStatusFor(job).label)}</StatusChip>}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 font-semibold text-heading">{job.cust}</span>
                  {job.plate ? <PlateTag plate={job.plate} className="flex-shrink-0" /> : null}
                </div>
                <MobileCardRow>{job.veh}</MobileCardRow>
                <UnlinkedMark job={job} />
                <div className="flex flex-wrap items-center gap-2">
                  <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />
                  <PriorityBadge value={job.pr} label={t(job.pr)} />
                  {techName(job.assignedTechId) ? (
                    <span className="text-xs text-muted">{techName(job.assignedTechId)}</span>
                  ) : null}
                </div>
                {showTotals ? (
                  <MobileCardRow>
                    {totalCell(job)}
                  </MobileCardRow>
                ) : null}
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

/** How plates are compared, as the server keys them: no spaces or separators,
 *  one case, Arabic digits read as Latin ones. */
function plateKey(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s\-_.·]/g, '')
    .toUpperCase()
}

/** Sunday 00:00 local — the first day of the Saudi working week. */
function startOfWeek(now: Date): Date {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start
}
