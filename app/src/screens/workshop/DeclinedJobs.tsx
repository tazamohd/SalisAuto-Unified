import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Select } from '@/components/ui/Select'
import { Money, formatSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { FilterSheet } from '@/components/shell/FilterSheet'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { isLive, RepositoryError } from '@/data/repository'
import { fetchDeclinedJobsReport } from './api'

type DeclinedJob = RowOf<'declinedJobs'>

const STATUS_OPTIONS = [
  'declined',
  'follow_up_scheduled',
  'contacted',
  'reconsidering',
  'approved_later',
  'permanently_declined',
  'expired',
] as const

/** Every status label as a *whole* translatable string, never assembled from
 *  the raw enum value — `status.replace(/_/g, ' ')` would read fine in
 *  English and mean nothing to `check-i18n`, which only follows literal keys. */
const STATUS_LABEL: Record<(typeof STATUS_OPTIONS)[number], string> = {
  declined: 'Declined',
  follow_up_scheduled: 'Follow-up scheduled',
  contacted: 'Contacted',
  reconsidering: 'Reconsidering',
  approved_later: 'Approved later',
  permanently_declined: 'Permanently declined',
  expired: 'Expired',
}

const OPEN_STATUSES = new Set(['declined', 'follow_up_scheduled', 'contacted', 'reconsidering'])

/* Brand permits blue and orange only (`check-tokens.mjs`) — no red. Severity
 * escalates through weight instead: calm blue, then orange, then a stronger
 * orange for the two levels that mean "act on this now". */
const SEVERITY_TONE: Record<string, { bg: string; fg: string }> = {
  monitor: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  attention: { bg: 'rgba(249,115,22,.13)', fg: 'var(--salis-orange-ink)' },
  urgent: { bg: 'rgba(249,115,22,.22)', fg: 'var(--salis-orange-hover)' },
  unsafe: { bg: 'var(--warning)', fg: 'var(--warning-fg)' },
}

const REASON_LABEL: Record<string, string> = {
  cost: 'Cost',
  timing: 'Timing',
  second_opinion: 'Second opinion',
  not_urgent: 'Not urgent',
  trust: 'Trust',
  other: 'Other',
}

/** Declined Job Tracking & Follow-Up (Sprint 1, P0).
 *
 *  Every row is born from an advisor declining an estimate line or an owner
 *  or manager rejecting a whole estimate (`server/src/routes/estimates.ts`).
 *  Nothing here is created from this screen — declining is an action on the
 *  estimate it came from, not a record you type up separately, so the only
 *  thing this dashboard writes back is the follow-up lifecycle: `status`,
 *  `followUpDate`, `followUpNotes`. Everything else — the customer, the
 *  vehicle, the reason, the value — is a snapshot the decline action took at
 *  the moment it happened.
 *
 *  The revenue summary is server-computed (`GET /reports/declined-jobs`,
 *  §A10): "lost" sums every row still in an active decline state, "recovered"
 *  sums `approved_later` — a customer who said no and then said yes.
 *
 *  Below 860px the search comes first (the server's own `q`, so it reaches
 *  every declined line), the status filter moves into a sheet and each record
 *  is one card with its follow-up controls full width. The figures at the top
 *  never follow the search. */
export function DeclinedJobs() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3): the follow-up PATCH goes through the generic
   * `declinedJobs` collection route, registered under the `estimates` module
   * (`server/src/registry.ts`), so updating a follow-up is `estimates:e`.
   * The controls are hidden, not disabled, from a role without it. */
  const { can, fieldHidden } = useSession()
  /* The server nulls what declined work was worth for this role, so no value
   * column and no revenue tile is drawn — not a dash, not a zero. */
  const pricesHidden = fieldHidden('Estimate prices')
  const mayFollowUp = can('estimates', 'e')
  const toast = useToast()
  const [filter, setFilter] = useState<'open' | 'all' | (typeof STATUS_OPTIONS)[number]>('open')

  const jobs = useCollection('declinedJobs', { pageSize: 100, sort: 'declinedAt:desc' })
  const update = useUpdate('declinedJobs')

  const report = useQuery({
    queryKey: ['reports', 'declined-jobs'],
    queryFn: () => fetchDeclinedJobsReport(),
    enabled: isLive && !pricesHidden,
    retry: false,
  })

  const isMobile = useIsMobile()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const needle = isMobile ? debounced : ''
  const found = useCollection(
    'declinedJobs',
    { pageSize: 100, sort: 'declinedAt:desc', q: needle },
    { enabled: needle !== '', keepPrevious: true },
  )

  const rows = (jobs.data ?? []) as readonly DeclinedJob[]
  const listed = needle ? ((found.data ?? []) as readonly DeclinedJob[]) : rows
  const shown = useMemo(
    () =>
      filter === 'all'
        ? listed
        : filter === 'open'
          ? listed.filter((row) => OPEN_STATUSES.has(row.status))
          : listed.filter((row) => row.status === filter),
    [listed, filter]
  )

  async function setFollowUp(job: DeclinedJob, patch: Partial<Pick<DeclinedJob, 'status' | 'followUpDate'>>) {
    try {
      await update.mutateAsync({ id: job._id!, patch })
      toast.show({ title: t('Follow-up updated'), description: job.customer })
    } catch (cause) {
      toast.show({
        title: t('Could not update'),
        description:
          cause instanceof RepositoryError
            ? cause.message
            : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    }
  }

  if (jobs.isLoading) return <Loading label={t('Loading declined jobs...')} />
  if (jobs.isError) {
    return <ErrorState title={t("Couldn't load this")} description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
  }

  const openCount = rows.filter((row) => OPEN_STATUSES.has(row.status)).length
  const sarOf = (halalas: number | null | undefined) => (halalas == null ? null : halalas / 100)
  const lostSar = sarOf(report.data?.lostRevenueHalalas)
  const recoveredSar = sarOf(report.data?.recoveredRevenueHalalas)

  const stats: { n: string; label: string; icon: string }[] = [
    { n: String(openCount), label: t('Open follow-ups'), icon: 'Clock' },
  ]
  if (!pricesHidden) {
    stats.push(
      { n: lostSar === null ? '—' : formatSar(lostSar, { bare: true }), label: t('Lost revenue'), icon: 'TrendingDown' },
      {
        n: recoveredSar === null ? '—' : formatSar(recoveredSar, { bare: true }),
        label: t('Recovered revenue'),
        icon: 'TrendingUp',
      },
    )
  }

  const filterOptions = [
    { value: 'open' as const, label: t('Open') },
    { value: 'all' as const, label: t('All') },
    ...STATUS_OPTIONS.map((s) => ({ value: s, label: t(STATUS_LABEL[s]) })),
  ]

  /** One record's three parts: what was declined, what it was worth, and the
   *  follow-up controls. Both layouts draw the same three. */
  function parts(job: DeclinedJob) {
    const tone = SEVERITY_TONE[job.safetySeverity] ?? SEVERITY_TONE.monitor!
    const busy = update.isPending && update.variables?.id === (job._id!)
    return (
      <>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-bold text-heading">{job.customer}</span>
            <Badge background={tone.bg} color={tone.fg}>
              {t(job.safetySeverity)}
            </Badge>
            <Badge background="var(--tint-blue)" color="var(--salis-blue)">
              {t(REASON_LABEL[job.reasonCategory] ?? job.reasonCategory)}
            </Badge>
          </div>
          <p className="mt-1 text-[13px] text-body">{job.description}</p>
          <p className="mt-0.5 text-[11px] text-muted">{job.vehicle}</p>
          {job.reasonNotes ? <p className="mt-1 text-[11px] italic text-muted">{job.reasonNotes}</p> : null}
        </div>

        <div className={isMobile ? 'flex items-center justify-between gap-2' : 'min-w-[88px] flex-shrink-0 text-end'}>
          {pricesHidden || job.valueHalalas === null ? null : (
            <Money sar={job.valueHalalas / 100} className="text-sm font-extrabold text-heading" />
          )}
          <p className={isMobile || pricesHidden ? 'm-0' : 'mt-1'}>
            <StatusBadge value={job.status} label={t(STATUS_LABEL[job.status as (typeof STATUS_OPTIONS)[number]] ?? job.status)} />
          </p>
        </div>

        {mayFollowUp ? (
          <div className={isMobile ? 'flex flex-col gap-2' : 'flex flex-shrink-0 flex-col gap-1.5'}>
            <Select
              aria-label={t('Follow-up status')}
              value={job.status}
              disabled={busy}
              className={isMobile ? 'w-full' : undefined}
              onChange={(event) => void setFollowUp(job, { status: event.target.value as DeclinedJob['status'] })}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {t(STATUS_LABEL[s])}
                </option>
              ))}
            </Select>
            <input
              type="date"
              aria-label={t('Follow-up date')}
              value={job.followUpDate ?? ''}
              disabled={busy}
              onChange={(event) => void setFollowUp(job, { followUpDate: event.target.value || null })}
              className={
                (isMobile ? 'h-11 w-full min-w-0 ' : 'h-9 ') +
                'rounded border border-border bg-card px-2.5 text-[12px] text-heading outline-none focus:border-salis-blue focus:shadow-[0_0_0_3px_rgba(10,94,215,.15)]'
              }
            />
          </div>
        ) : null}
      </>
    )
  }

  const nothing = (
    <Card className="p-4">
      <EmptyState
        icon="ThumbsUp"
        title={t('Nothing here')}
        description={t(
          needle ? 'Nothing matches the current filters.' : 'Declined estimate lines show up here automatically, with nothing to add by hand.'
        )}
      />
    </Card>
  )

  const list = needle && found.isError ? (
    <ErrorState title={t("Couldn't load this")} description={found.error?.message} onRetry={() => void found.refetch()} />
  ) : needle && found.isLoading ? (
    <Loading label={t('Loading declined jobs...')} />
  ) : shown.length === 0 ? (
    nothing
  ) : isMobile ? (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {shown.map((job) => (
        <li key={job._id!}>
          <Card className="flex min-w-0 flex-col gap-3 p-3.5">{parts(job)}</Card>
        </li>
      ))}
    </ul>
  ) : (
    <Card className="overflow-hidden p-0">
      <ul className="m-0 flex list-none flex-col p-0">
        {shown.map((job, index) => (
          <li
            key={job._id!}
            className={
              'flex flex-wrap items-start gap-3 p-3.5 sm:flex-nowrap ' +
              (index ? 'border-0 border-t border-solid border-border' : '')
            }
          >
            {parts(job)}
          </li>
        ))}
      </ul>
    </Card>
  )

  return (
    <div
      className={
        isMobile
          ? 'flex min-w-0 flex-col gap-4'
          : 'flex max-w-[1240px] animate-fade-up flex-col gap-4 motion-reduce:animate-none'
      }
    >
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="CircleX"
            title="Declined Jobs"
            subtitle="Work customers said no to — tracked for follow-up, not forgotten"
          />
          <Search value={search} onChange={setSearch} placeholder={t('Search declined jobs...')} className="w-full" />
          <FilterSheet options={filterOptions} value={filter} onChange={setFilter} />
        </>
      ) : (
        <PageHeader
          icon="CircleX"
          title={t('Declined Jobs')}
          subtitle={t('Work customers said no to — tracked for follow-up, not forgotten')}
        />
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="flex items-center gap-3 rounded-xl p-3.5">
            <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2.5 text-salis-blue">
              <Icon name={s.icon} size={16} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-lg font-black leading-tight text-heading">{s.n}</p>
              <p className="truncate text-[11px] text-muted">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      {!isLive && !pricesHidden ? (
        <div role="note" className="flex items-start gap-3 rounded-xl border border-border bg-inset p-3.5">
          <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0 text-muted" />
          <p className="text-xs leading-relaxed text-body">
            {t('This build has no API configured, so the revenue summary is unavailable. Set VITE_API_URL to see it.')}
          </p>
        </div>
      ) : null}

      {isMobile ? null : (
        <ChipGroup label={t('Filter')}>
          {filterOptions.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={filter === option.value}
              onToggle={() => setFilter(option.value)}
            />
          ))}
        </ChipGroup>
      )}

      {list}
    </div>
  )
}
