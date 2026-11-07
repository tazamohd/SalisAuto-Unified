import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DataTable, type Column } from '@/components/ui/DataTable'
import {
  MobileCard,
  MobileCardHeader,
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
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
// The States primitives both compositions use. `EmptyState` is aliased because
// DataTable re-exports one of its own under that name; the States one is what
// `States.dc.html` specifies and it is the only one this screen renders, in
// both branches, so the two empties cannot drift apart.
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

/** Rows per page on the desktop board, which draws a paginated table with a
 *  "showing N of M" footer. The figure is this screen's, not the data layer's:
 *  `MAX_PAGE_SIZE` is the collection's 200-row ceiling, and the whole scoped
 *  set is already in memory here because the filter pills count across it. */
const PAGE_SIZE = 10

/** Where a row opens, for both compositions.
 *
 *  `/job-card-detail` is `JobCardDetail`, which the workshop-flow boards link
 *  a row to (`JobCards.dc.html` → `JobCardDetail.dc.html`) and which is ported
 *  against them. Both compositions sent rows to `/job-detail` before: that is
 *  `JobDetail`, a screen from the older flat bundle with no workshop-flow
 *  board and not one of the port's 72, so the designed detail screen was
 *  unreachable from the list designed to open it.
 *
 *  `JobDetail` is untouched and still answers at its own route. Two screens
 *  rendering one job card is a real duplication and its own cleanup — this
 *  only fixes which one the board's row points at. */
const JOB_CARD_ROUTE = (id: string) => `/job-card-detail?id=${encodeURIComponent(id)}`

/** Job card registry — the workshop's work queue.
 *
 *  "New Job Card" is gated on `jobcards:c`: a technician or QC inspector can
 *  view the list but can't open one, so the button is hidden rather than
 *  shown-and-rejected. The server re-checks the same grant on `POST /jobs`;
 *  hiding the button is what the user sees, not what stops them (§36). */
export function JobCards() {
  const { t, language } = usePreferences()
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
  /** Desktop only — the mobile board scrolls one list and draws no pager. */
  const [page, setPage] = useState(1)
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
    setPage(1)
  }

  /* Narrowing the list sends the desktop pager back to page 1. Without this a
   * reader on page 3 who then searches lands on page 3 of a shorter result and
   * sees an empty table, which reads as "no matches" for a query that matched.
   * Clamping alone would show page 1 while the state still said 3, so widening
   * again would jump back; resetting is what the reader means. */
  const narrowTo = <TValue,>(apply: (value: TValue) => void) => (value: TValue) => {
    apply(value)
    setPage(1)
  }
  const onQueryChange = narrowTo(setQuery)
  const onStatusPick = narrowTo(setStatusPill)

  /* Clamped as well as reset, because `filtered` can shrink without anyone
   * narrowing it — a refetch that returns fewer rows — and a `page` past the
   * end would render an empty table with a pager that disagreed with it. */
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  /** The desktop board's columns — the ones the data can fill.
   *
   *  `JobCards.dc.html` defines seven, and four of its fields have nothing
   *  behind them: the **technician** and **total** columns, and the **phone**
   *  and **plate** sub-lines inside the customer and vehicle cells. The row is
   *  `{id, cust, veh, svc, st, pr}` plus `EntityMeta` and nothing more — a
   *  plate or a total on a workshop's work queue would be invented, which is
   *  worse than a column the board draws and the screen does not. They are
   *  recorded as owed in `project-control/design-port/WAVE-0.md`.
   *
   *  **Priority is here and not on the board.** The board spent that slot on
   *  technician and total; `pr` is real, the screen already showed it, and
   *  dropping a working column to match a board whose extra columns cannot be
   *  filled would lose data to gain nothing.
   *
   *  The date under the job number is `_createdAt`, labelled as what it is.
   *  The board's own fixtures run *backwards* against progress — `Ready` on 23
   *  Oct, `Checked in` on 24 Oct — so it is when the card was opened, not a
   *  promised delivery date, and it says "Opened" so neither reading is left
   *  to the reader. `EntityMeta` makes it optional and the demo fixtures carry
   *  no meta (the mock repository stamps it on create only), so the line is
   *  conditional rather than a formatted `undefined`. */
  const columns: Column<Job>[] = [
    {
      header: 'Job Card',
      cell: (job) => (
        <>
          <span dir="ltr" className="block font-mono text-id">
            {job.id}
          </span>
          {job._createdAt ? (
            <span className="block text-caption text-muted">
              {t('Opened')} {formatDate(job._createdAt, language)}
            </span>
          ) : null}
        </>
      ),
    },
    { header: 'Customer', cell: (job) => <span className="font-semibold">{job.cust}</span> },
    { header: 'Vehicle', cell: (job) => job.veh },
    {
      header: 'Service',
      cell: (job) => <ServiceBadge value={job.svc} label={t((job.svc ?? '').replace(/_/g, ' '))} />,
    },
    {
      header: 'Status',
      cell: (job) => <StatusBadge value={job.st} label={t((job.st ?? '').replace(/_/g, ' '))} />,
    },
    { header: 'Priority', cell: (job) => <PriorityBadge value={job.pr} label={t(job.pr)} /> },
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
              <MobileCard key={job.id} onClick={() => navigate(JOB_CARD_ROUTE(job.id))}>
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

  /* `JobCards.dc.html`. The board's body is a 1240px column of four stacked
   * blocks: the breadcrumb, the title row, the status rail, and one card
   * holding the toolbar, the table and the pager.
   *
   * Two of the board's header-strip parts are the shell's, not the screen's.
   * `AppShell` renders `Topbar` above every desktop route and it already
   * carries the 44px notifications button the board draws; page padding and
   * the backdrop are the shell's too. So this branch adds the breadcrumb the
   * shell has no equivalent for and lets the shell own the rest, rather than
   * drawing a second header inside a padded one.
   *
   * No subtitle. The board's reads "Job cards · 27 open, 142 this month" —
   * both figures are fixtures and "open" is not one of the four statuses the
   * data has, so the number would encode a definition nobody agreed. The real
   * counts are on the filter pills, which is where the mobile half put them.
   *
   * No Export button. The board draws one; `GET /jobs/export` exists on the
   * server and is gated on `jobcards:x`, but the app's `Collection` interface
   * has no `export` method to call it with, so the button would be a control
   * that does nothing. Owed in WAVE-0 with the other four.
   *
   * No row selection and no bulk bar — the owner descoped them, because
   * nothing in `server/src/` creates an assignment offer. Select-all goes with
   * them; it exists only to feed that bar. */
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">
          {t('Dashboard')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Job cards')}
        </span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Job Cards')}</h1>
        {can('jobcards', 'c') ? (
          <Button size="md" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={18} />
            {t('New Job Card')}
          </Button>
        ) : null}
      </div>

      {/* The board wraps this rail instead of scrolling it — there is room at
          1240px for pills the phone has to scroll. Same `statusPills`, derived
          from the statuses actually present, so the counts are real. */}
      <div role="tablist" aria-label={t('Filter by status')} className="flex flex-wrap gap-2">
        {statusPills.map((pill) => {
          const selected = pill.id === statusPill
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onStatusPick(pill.id)}
              className={cn(
                'inline-flex h-btn cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4',
                'font-action text-label',
                selected
                  ? 'border-salis-navy bg-salis-navy text-on-navy'
                  : 'border-border bg-card text-body hover:border-salis-blue'
              )}
            >
              {t(pill.label)}
              {pill.count === undefined ? null : (
                <span
                  dir="ltr"
                  className={cn(
                    'rounded-full px-2 font-mono text-caption',
                    // `bg-salis-bright`, not `bg-salis-blue-bright`: the config
                    // nests the token as `colors.salis.bright`, so the latter
                    // matches no key and Tailwind emits nothing at all for it —
                    // silently, the same way P3's variant shipped dead. Verified
                    // by grepping dist/assets/*.css for both names.
                    selected ? 'bg-salis-bright text-salis-navy' : 'bg-chip text-body'
                  )}
                >
                  {pill.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Not on the board, which draws a "Technician" and a "This week" picker
          instead — one needs technician data the row does not carry and the
          other a date filter. This is the filtering the screen really has, so
          it keeps its existing panel rather than losing it to two controls
          that could not be wired. */}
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
        rows={paged}
        rowKey={(job) => job.id}
        loading={isLoading}
        onRowClick={(job) => navigate(JOB_CARD_ROUTE(job.id))}
        pagination={{
          page: currentPage,
          pageSize: PAGE_SIZE,
          total: filtered.length,
          onPageChange: setPage,
        }}
        toolbar={
          <div className="flex flex-wrap items-center gap-3">
            <span className="relative flex h-input flex-1 basis-80 items-center">
              <Icon
                name="Search"
                size={18}
                className="pointer-events-none absolute text-muted start-3"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder={t('Search job cards...')}
                aria-label={t('Search job cards...')}
                className="h-input w-full min-w-0 rounded-lg border border-border bg-inset px-3 ps-10 text-label font-normal text-heading outline-none transition-colors focus:border-salis-blue"
              />
            </span>
            <Button
              variant="outline"
              size="md"
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
            >
              <Icon name="SlidersHorizontal" size={16} />
              {t('Filters')}
              {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
            </Button>
          </div>
        }
        empty={
          <StateEmpty
            // Announced only when the reader narrowed the list themselves —
            // the same rule as the mobile branch, and the same two states the
            // board distinguishes.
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
        }
      />
    </div>
  )
}
