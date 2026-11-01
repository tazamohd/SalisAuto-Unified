import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileFilterPills,
  MobileTabBar,
  MobileTopHeader,
  type MobileFilterPill,
} from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
// `EmptyState` is also exported by DataTable, which the desktop branch uses;
// the States one is the primitive States.dc.html specifies, so the mobile
// branch takes that and the alias keeps both legible in one file.
import { EmptyState as StateEmpty, ErrorState, Loading } from '@/components/ui/States'
import { useCollection, type RowOf } from '@/data/useCollection'
import { JobCardForm } from './JobCardForm'

type Job = RowOf<'jobs'>

/** The bottom bar on the workshop flow's root screens, as the mobile boards
 *  draw it: three destinations and "More", which opens the shell's drawer.
 *  Routes are real ones — `/workshop-check-in` is where the board's "استلام"
 *  goes. */
const WORKSHOP_TABS = [
  { to: '/dashboard', icon: 'LayoutGrid', label: 'Home' },
  { to: '/job-cards', icon: 'ClipboardList', label: 'Cards' },
  { to: '/workshop-check-in', icon: 'Plus', label: 'Check in' },
] as const

/** Job card registry — the workshop's work queue.
 *
 *  "New Job Card" is gated on `jobcards:c`: a technician or QC inspector can
 *  view the list but can't open one, so the button is hidden rather than
 *  shown-and-rejected. The server re-checks the same grant on `POST /jobs`;
 *  hiding the button is what the user sees, not what stops them (§36). */
export function JobCards() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  /** The mobile board's filter rail. `all` on desktop, where the rail is not
   *  rendered, so it composes with the desktop filters without affecting
   *  them. */
  const [statusPill, setStatusPill] = useState('all')
  const openNav = useMobileNav()

  /** One pill per status actually present, with its count, plus All.
   *
   *  Derived from the rows rather than from the board's five hardcoded
   *  statuses: the board draws "بانتظار العميل · 4" and friends as fixture
   *  values, and a pill for a status no job has would filter to an empty list
   *  and read as a bug. */
  const statusPills = useMemo<MobileFilterPill[]>(() => {
    const counts = new Map<string, number>()
    for (const job of jobs) {
      // A row can reach here with no status — every other read on this screen
      // writes `(job.st ?? '')` for that reason. A pill for a missing status
      // would filter to nothing and read as a bug, so those rows are counted
      // under All and given no pill of their own.
      if (!job.st) continue
      counts.set(job.st, (counts.get(job.st) ?? 0) + 1)
    }
    return [
      { id: 'all', label: 'All', count: jobs.length },
      ...[...counts].map(([status, count]) => ({
        id: status,
        label: status.replace(/_/g, ' '),
        count,
      })),
    ]
  }, [jobs])

  const filterGroups = useMemo<FilterGroup[]>(() => {
    const unique = (fn: (job: Job) => string) => [...new Set(jobs.map(fn))].filter(Boolean)
    return [
      { id: 'status', label: 'Status', icon: 'Activity', options: unique((j) => j.st) },
      { id: 'priority', label: 'Priority', icon: 'Flag', options: unique((j) => j.pr) },
      { id: 'service', label: 'Service Type', icon: 'Wrench', options: unique((j) => j.svc) },
    ]
  }, [jobs])

  const filtered = useMemo(() => {
    let result = jobs
    if (statusPill !== 'all') result = result.filter((job) => job.st === statusPill)
    const needle = query.trim().toLowerCase()
    if (needle) {
      result = result.filter((job) =>
        [job.id, job.cust, job.veh].some((field) => field.toLowerCase().includes(needle))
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
          const field = groupId === 'status' ? job.st : groupId === 'priority' ? job.pr : job.svc
          if (!values.includes(field)) return false
        }
        return true
      })
    }
    return result
  }, [jobs, query, activeFilters, statusPill])

  /** Whether the user narrowed the list themselves. Decides between "nothing
   *  matches, clear the filters" and "there is nothing here yet, go and make
   *  one" — the two empty states the board distinguishes, and the reason an
   *  empty list is not one message. */
  const hasNarrowed = query.trim() !== '' || statusPill !== 'all' || activeFilters.length > 0
  const clearNarrowing = () => {
    setQuery('')
    setStatusPill('all')
    setActiveFilters([])
  }

  const columns: Column<Job>[] = [
    { header: 'Job Card', cell: (job) => job.id, code: true },
    { header: 'Customer', cell: (job) => job.cust },
    { header: 'Vehicle', cell: (job) => job.veh },
    {
      header: 'Service',
      cell: (job) => <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />,
    },
    { header: 'Priority', cell: (job) => <PriorityBadge value={job.pr} label={t(job.pr)} /> },
    {
      header: 'Status',
      cell: (job) => <StatusBadge value={job.st} label={t((job.st ?? '').replace(/_/g, ' '))} />,
    },
  ]

  if (isMobile) {
    /* `JobCards.Mobile.dc.html`. The screen owns the whole column here —
     * `/job-cards` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
     * `MobileHeader` and stops scrolling `main`. These four are its flex
     * children: navy header, filter rail, the one scrolling region, tab bar.
     *
     * Two things the board draws that are deliberately absent, because the
     * data does not exist and inventing it is worse than omitting it:
     *
     *  - the **plate** beside the customer, and the **total** beside the
     *    service. `RowOf<'jobs'>` is `{id, cust, veh, svc, st, pr}` — there is
     *    no plate and no money on a job row. Showing a plausible-looking plate
     *    would be fabricated data on a workshop's work queue.
     *  - the header's "· 27 open" count. "Open" is not a status the data has
     *    (`pending`, `in_progress`, `completed`, `delivered`), so the number
     *    would encode a definition nobody has agreed. The counts the board
     *    also puts on the filter pills are real and are rendered there. */
    return (
      <>
        <MobileTopHeader
          title="Job cards"
          action={
            can('jobcards', 'c') ? (
              <button
                type="button"
                onClick={() => setCreating(true)}
                /* The board labels this "جديدة · New", which reads fine beside
                   the title and not at all on its own: a screen reader would
                   announce "New", new what. The visible label stays as drawn
                   and the accessible name says the noun. */
                aria-label={t('New Job Card')}
                className="inline-flex h-11 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-none bg-salis-orange px-3.5 font-action text-sm font-semibold text-on-orange"
              >
                <Icon name="Plus" size={18} />
                {t('New')}
              </button>
            ) : null
          }
          search={{
            value: query,
            onChange: setQuery,
            placeholder: 'Card number, plate or customer',
          }}
        />

        <MobileFilterPills
          pills={statusPills}
          active={statusPill}
          onPick={setStatusPill}
          label="Filter by status"
        />

        {/* The only scrolling region on the screen. `min-h-0` so it actually
            shrinks inside the column rather than pushing the tab bar off. */}
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 pb-4 pt-3 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {isError ? (
            <ErrorState
              title={t("Couldn't load this")}
              description={error?.message}
              onRetry={() => void refetch()}
            />
          ) : isLoading ? (
            <Loading label={t('Loading job cards...')} />
          ) : filtered.length === 0 ? (
            <StateEmpty
              // Announced only when the user narrowed the list themselves:
              // that is the change a screen-reader user cannot see. An
              // untouched empty queue is the page's starting state.
              announce={hasNarrowed}
              icon={hasNarrowed ? 'SearchX' : 'ClipboardList'}
              title={hasNarrowed ? 'No matching job cards' : 'No job cards yet'}
              description={
                hasNarrowed
                  ? 'Try a different customer, vehicle or job number.'
                  : 'Check a vehicle in to open the first job card.'
              }
              action={
                hasNarrowed ? (
                  <Button variant="outline" size="md" onClick={clearNarrowing}>
                    {t('Clear filters')}
                  </Button>
                ) : null
              }
            />
          ) : (
            filtered.map((job) => (
              <MobileCard key={job.id} onClick={() => navigate(`/job-detail?id=${job.id}`)}>
                <MobileCardHeader
                  title={job.id}
                  code
                  trailing={
                    <StatusBadge value={job.st} label={t((job.st ?? '').replace(/_/g, ' '))} />
                  }
                />
                <p className="m-0 text-[15px] font-semibold text-heading">{job.cust}</p>
                <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
                  <span className="truncate">{job.veh}</span>
                  <span aria-hidden>·</span>
                  <span className="truncate">{t((job.svc ?? '').replace(/_/g, ' '))}</span>
                </p>
              </MobileCard>
            ))
          )}
        </div>

        <MobileTabBar items={WORKSHOP_TABS} onOpenNav={openNav} />
        <JobCardForm open={creating} onClose={() => setCreating(false)} />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Job Cards')}
        search={{ value: query, onChange: setQuery, placeholder: t('Search job cards...') }}
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
              <Icon name="SlidersHorizontal" size={16} />
              {t('Filters')}
              {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
            </Button>
            {can('jobcards', 'c') ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={16} />
                {t('New Job Card')}
              </Button>
            ) : null}
          </>
        }
      />

      {showFilters ? (
        <AdvancedFilters
          groups={filterGroups}
          active={activeFilters}
          onSelect={(groupId, value) => setActiveFilters((prev) => [...prev, { groupId, value }])}
          onRemove={(groupId, value) => setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))}
          onClear={() => setActiveFilters([])}
        />
      ) : null}

      {isError ? (
        <ErrorState
          title={t("Couldn't load this")}
          description={error?.message}
          onRetry={() => void refetch()}
        />
      ) : null}

      <JobCardForm open={creating} onClose={() => setCreating(false)} />

      <DataTable
        caption="Job cards"
        columns={columns}
        rows={filtered}
        rowKey={(job) => job.id}
        loading={isLoading}
        onRowClick={(job) => navigate(`/job-detail?id=${job.id}`)}
        mobileCard={(job) => (
          <>
            <MobileCardHeader
              title={job.id}
              code
              trailing={<StatusBadge value={job.st} label={t((job.st ?? '').replace(/_/g, ' '))} />}
            />
            <MobileCardRow>{job.cust}</MobileCardRow>
            <MobileCardRow>{job.veh}</MobileCardRow>
            <div className="flex items-center gap-2">
              <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />
              <PriorityBadge value={job.pr} label={t(job.pr)} />
            </div>
          </>
        )}
        empty={
          query ? (
            <EmptyState
              icon="SearchX"
              title={t('No matching job cards')}
              description={t('Try a different customer, vehicle or job number.')}
            />
          ) : (
            <EmptyState
              icon="ClipboardList"
              title={t('No job cards yet')}
              description={t('Check a vehicle in to open the first job card.')}
            />
          )
        }
      />
    </>
  )
}
