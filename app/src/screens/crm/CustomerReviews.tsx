import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { crmReports } from '@/data/repository'
import { useFeedbackSummary } from './useCrmReports'

/** Customer Reviews & Ratings (BLK-013). Showed an honest GAP state while
 *  nothing served it; `feedback` (`customer_feedback`, `GET /customer-feedback`)
 *  is real and already carries the rating, comment, customer name and job card
 *  this screen's columns ask for.
 *
 *  Distinct from `registry/CustomerFeedback.tsx`, which is the post-service
 *  submission *form* — one customer leaving one review. This is the read side:
 *  every review the workshop has received, and what they add up to.
 *
 *  **Two of the spec's four figures are gone rather than sourced.** "Awaiting
 *  Reply" and "Response Rate (replied within 48h)" have nothing behind them:
 *  `customer_feedback` holds no reply, responder or replied-at column, and
 *  nothing else records a response to a review. The endpoint says as much
 *  (`repliesTracked: false`) and the screen states it, because a response rate
 *  of 0% would read as "we reply to nobody" rather than "replies are not
 *  recorded". In their place: how many reviews carry a written comment, and how
 *  many are five-star — both facts the rows actually hold.
 *
 *  **The totals come from the server (§A10).** `GET /crm/reports/feedback-summary`
 *  counts and averages over every row in the tenant. This screen must not do it
 *  from `rows`: the list caps `pageSize` at 200, so a mean taken here would be
 *  one page's mean wearing the workshop's label. On a build with no API the
 *  aggregate is unavailable and the tiles are replaced by a note saying so — the
 *  table below stays real either way. */
type Review = RowOf<'feedback'> & { _id?: string; _createdAt?: string }

/** Tenths to the one decimal the tile shows. Integer tenths is what the API
 *  serves — never a float — so this is the only place a decimal appears. */
const fromTenths = (tenths: number): string => (tenths / 10).toFixed(1)

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${rating} / 5`}>
      <Icon name="Star" size={13} className="text-salis-orange-ink" />
      <span className="font-mono text-[13px]" dir="ltr">{rating}</span>
    </span>
  )
}

/** Why the tiles are absent, rather than showing figures summed in the browser. */
function TotalsNote() {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Review totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            'The review count and the average rating cover every review, so they need a server aggregate this build has no API for:',
          )}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">crm/reports/feedback-summary</span>
          {'. '}
          {t('The reviews below are real; they are one page of them, not every one.')}
        </p>
      </div>
    </div>
  )
}

export function CustomerReviews() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('feedback')
  const summary = useFeedbackSummary()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.customer, r.comment].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const fiveStar = summary.data?.distribution.find((d) => d.rating === 5)?.count ?? 0

  const kpis = summary.data
    ? [
        { label: t('Reviews'), value: String(summary.data.reviews), icon: 'Star' },
        {
          label: t('Average Rating'),
          /* Null, not zero: nothing has been reviewed yet. */
          value:
            summary.data.avgRatingTenths == null ? '—' : fromTenths(summary.data.avgRatingTenths),
          icon: 'TrendingUp',
          mono: true,
        },
        { label: t('Five Star'), value: String(fiveStar), icon: 'Award' },
        { label: t('With a Comment'), value: String(summary.data.withComment), icon: 'MessageSquare' },
      ]
    : []

  const columns: Column<Review>[] = [
    /* `present()` serves an absent name and comment as `''`, not null — so
     * these test truthiness rather than nullishness, or a blank cell would
     * render where an em dash belongs. */
    { header: 'Customer', cell: (r) => r.customer || <span className="text-muted">—</span> },
    { header: 'Job Card', cell: (r) => r.jobCardId || <span className="text-muted">—</span>, code: true },
    { header: 'Rating', cell: (r) => <Stars rating={r.rating} /> },
    { header: 'Comment', cell: (r) => r.comment || <span className="text-muted">—</span> },
    {
      header: 'Date',
      cell: (r) => (r._createdAt ? String(r._createdAt).slice(0, 10) : '—'),
    },
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const totals = crmReports === null ? <TotalsNote /> : null

  const repliesNote = summary.data && !summary.data.repliesTracked ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t('Replies to reviews are not recorded anywhere yet, so no reply or response-rate figure is shown.')}
    </p>
  ) : null

  const table = isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState
        icon="Star"
        title={t('No reviews yet')}
        description={t('Reviews appear here once customers rate a completed service.')}
      />
    </Card>
  ) : (
    <DataTable
      caption="Customer reviews"
      columns={columns}
      rows={filtered}
      rowKey={(r) => r._id ?? `${r.customer}-${r.rating}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.customer || t('Unnamed customer')} trailing={<Stars rating={r.rating} />} />
          {r.comment ? <MobileCardRow label={t('Comment')} value={r.comment} /> : null}
          <MobileCardRow label={t('Date')} value={r._createdAt ? String(r._createdAt).slice(0, 10) : '—'} />
        </>
      )}
    />
  )

  const search = (
    <Input
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Search reviews')}
      aria-label={t('Search reviews')}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Star" title={t('Customer Reviews & Ratings')} subtitle={t('Feedback after service')} />
        {totals}
        {kpis.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {kpis.map((k) => (
              <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono={'mono' in k ? k.mono : undefined} />
            ))}
          </div>
        ) : null}
        {repliesNote}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        icon="Star"
        title={t('Customer Reviews & Ratings')}
        subtitle={t('Feedback collected after service completion')}
      />
      {totals}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono={'mono' in k ? k.mono : undefined} />
          ))}
        </div>
      ) : null}
      {repliesNote}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
