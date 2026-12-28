import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Pagination } from '@/components/ui/Pagination'
import { Search } from '@/components/ui/Search'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePagedCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { FleetContractBadge } from './badges'
import { fleetHref } from './fleet-account'
import { NoMatches, useRegistryPage } from './registry-shared'

/** What a page that writes to one record offers when its link names none
 *  (API-043): the records to pick from. Picking one puts it in the link, so
 *  the page never acts on a record nobody chose. */
function RecordChooser({
  title,
  all,
  searchLabel,
  query,
  onQuery,
  read,
  rows,
  empty,
  footer,
}: {
  title: string
  all: { to: string; label: string }
  searchLabel: string
  query: string
  onQuery: (value: string) => void
  read: { isLoading: boolean; error?: string; failed: boolean; retry: () => void }
  rows: readonly { key: string; to: string; label: ReactNode; trailing?: ReactNode }[]
  empty: { icon: string; title: string; description: string }
  footer?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 font-display text-sm font-bold text-heading">{t(title)}</h2>
        <Link
          to={all.to}
          className="inline-flex min-h-11 items-center font-action text-[13px] font-medium text-link no-underline hover:underline"
        >
          {t(all.label)}
        </Link>
      </div>
      <Search value={query} onChange={onQuery} label={searchLabel} />
      {read.isLoading ? (
        <Loading inline label={t('Loading...')} />
      ) : read.failed ? (
        <ErrorState description={read.error} onRetry={read.retry} />
      ) : rows.length === 0 ? (
        <NoMatches query={query.trim()} {...empty} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => (
            <li key={row.key} className="border-0 border-t border-solid border-border first:border-t-0">
              <Link
                to={row.to}
                className="flex min-h-11 flex-wrap items-center gap-3 px-1 py-2 text-[13px] text-body no-underline hover:bg-inset"
              >
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-3 break-words">{row.label}</span>
                {row.trailing}
                <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={15} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {read.isLoading || read.failed ? null : footer}
    </Card>
  )
}

/** The fleet accounts, searched and paged on the server like their register. */
export function FleetChooser() {
  const fleets = useRegistryPage('fleets')
  return (
    <RecordChooser
      title="Choose a fleet account"
      all={{ to: '/fleet-management', label: 'Fleet Management' }}
      searchLabel="Search fleet accounts"
      query={fleets.query}
      onQuery={fleets.setQuery}
      read={{
        isLoading: fleets.isLoading,
        failed: fleets.isError,
        error: fleets.error?.message,
        retry: () => void fleets.refetch(),
      }}
      rows={fleets.rows.map((fleet) => ({
        key: fleetHref('account', fleet),
        to: fleetHref('account', fleet),
        label: <span className="font-semibold text-link">{fleet.name}</span>,
        trailing: <FleetContractBadge value={fleet.contract} />,
      }))}
      empty={{
        icon: 'Truck',
        title: 'No fleet accounts yet',
        description: 'Fleet accounts group vehicles under one contract.',
      }}
      footer={fleets.pagination ? <Pagination {...fleets.pagination} /> : null}
    />
  )
}

/** The finished job cards, newest first. The server filters on one status at a
 *  time, so completed and delivered cards are two reads. An older card than
 *  the latest of each is found by searching, which the server does too. */
export function FinishedJobChooser() {
  const { t } = usePreferences()
  const [query, setQuery] = useState('')
  const q = query.trim()
  const finished = (status: string) => ({
    filter: { status },
    sort: 'createdAt:desc',
    pageSize: 25,
    ...(q ? { q } : {}),
  })
  const completed = usePagedCollection('jobs', finished('completed'), { keepPrevious: true })
  const delivered = usePagedCollection('jobs', finished('delivered'), { keepPrevious: true })
  const reads = [completed, delivered]
  const rows = reads
    .flatMap((read) => read.data?.rows ?? [])
    .sort((a, b) => (b._createdAt ?? '').localeCompare(a._createdAt ?? ''))
  const more = reads.some((read) => (read.data?.page.total ?? 0) > (read.data?.rows.length ?? 0))

  return (
    <RecordChooser
      title="Choose the job card to rate"
      all={{ to: '/job-cards', label: 'All job cards' }}
      searchLabel="Search finished job cards"
      query={query}
      onQuery={setQuery}
      read={{
        isLoading: reads.some((read) => read.isLoading),
        failed: reads.some((read) => read.isError),
        error: reads.find((read) => read.isError)?.error?.message,
        retry: () => reads.forEach((read) => read.isError && void read.refetch()),
      }}
      rows={rows.map((job) => ({
        key: job._id ?? job.id,
        to: `/customer-feedback?job=${encodeURIComponent(job.id)}`,
        label: (
          <>
            <span dir="ltr" className="font-mono font-semibold text-link">{job.id}</span>
            <span className="min-w-0 flex-1">{job.cust} · {job.veh}</span>
          </>
        ),
      }))}
      empty={{
        icon: 'MessageSquare',
        title: 'No completed service to rate',
        description: 'Feedback can be captured once a job card has been completed or delivered.',
      }}
      footer={
        more ? (
          <p className="m-0 text-xs text-muted">
            {t('Only the latest job cards are listed. Search by number, customer or vehicle to find an older one.')}
          </p>
        ) : null
      }
    />
  )
}
