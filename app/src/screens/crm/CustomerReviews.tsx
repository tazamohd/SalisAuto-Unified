import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { cn } from '@/lib/cn'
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
/** **Ported to `Reviews{,.Dark,.Mobile,.Mobile.Dark}.dc.html`.** Three things
 *  the board draws are absent because nothing can serve them, recorded in
 *  WAVE-0: the suggested-reply card with its Send / Edit buttons and the
 *  "Replied" mark (no reply is stored — `repliesTracked: false`), the "assign a
 *  call" task action on the low-rating card (no task is linked to a review),
 *  and the "72 % of customers rated" / "last 90 days" figures (no source). The
 *  "suggestion only" card quotes an analysis nobody runs, so it is not drawn. */
type Review = RowOf<'feedback'> & { _id?: string; _createdAt?: string }
type Filter = 'all' | 'low'

/** Tenths to the one decimal the figure shows. Integer tenths is what the API
 *  serves — never a float — so this is the only place a decimal appears. */
const fromTenths = (tenths: number): string => (tenths / 10).toFixed(1)

const dateOf = (r: Review): string => (r._createdAt ? String(r._createdAt).slice(0, 10) : '—')

/** Five stars, the first `rating` filled. Filled is orange and the rest are the
 *  hairline colour, so the reading is carried by the count of filled shapes and
 *  by the label, not by hue. */
function Stars({ rating }: { rating: number }) {
  const { t } = usePreferences()
  return (
    <span
      role="img"
      aria-label={`${rating} / 5 ${t('stars')}`}
      dir="ltr"
      className="inline-flex gap-px"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon
          key={i}
          name="Star"
          size={16}
          className={cn(i <= rating ? 'fill-current text-salis-orange-ink' : 'text-border')}
        />
      ))}
    </span>
  )
}

/** Why the figures are absent, rather than showing figures summed in the browser. */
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

const panel = 'flex flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4 max-md:px-3.5 max-md:py-3.5'

function FilterPills({ value, onChange, total }: { value: Filter; onChange: (f: Filter) => void; total: number | null }) {
  const { t } = usePreferences()
  const opts: { id: Filter; label: string }[] = [
    { id: 'all', label: total == null ? t('All') : `${t('All')} (${total})` },
    { id: 'low', label: t('Low · 3 or fewer') },
  ]
  return (
    <div role="group" aria-label={t('Filter')} className="flex gap-2 overflow-x-auto">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'h-10 flex-shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright',
            value === o.id
              ? 'border-sidebar bg-sidebar text-on-navy'
              : 'border-border bg-card text-body',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ReviewList({ rows }: { rows: Review[] }) {
  const { t } = usePreferences()
  if (rows.length === 0) {
    return <p className="m-0 p-5 text-center text-muted">{t('No reviews match this filter')}</p>
  }
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((r) => (
        <li
          key={r._id ?? `${r.customer}-${r.rating}-${dateOf(r)}`}
          className="flex flex-col gap-2 border-t border-border py-3.5"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[14px] font-semibold text-heading">
                {r.customer || t('Unnamed customer')}
              </span>
              <Stars rating={r.rating} />
            </span>
            <span className="flex-shrink-0 text-label text-muted" dir="ltr">{dateOf(r)}</span>
          </span>
          {r.comment ? <span className="text-[14px] leading-relaxed text-body">“{r.comment}”</span> : null}
          {r.jobCardId ? (
            <span className="font-mono text-label text-muted" dir="ltr">{r.jobCardId}</span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function Overall({ summary }: { summary: NonNullable<ReturnType<typeof useFeedbackSummary>['data']> }) {
  const { t } = usePreferences()
  const peak = Math.max(1, ...summary.distribution.map((d) => d.count))
  return (
    <section className={panel} aria-labelledby="reviews-overall">
      <h2 id="reviews-overall" className="m-0 text-[16px] font-bold text-heading">{t('Overall rating')}</h2>
      <span className="flex items-baseline gap-2">
        <span dir="ltr" className="font-mono text-[40px] font-semibold text-heading">
          {summary.avgRatingTenths == null ? '—' : fromTenths(summary.avgRatingTenths)}
        </span>
        <span className="text-[13px] text-muted">
          {t('Reviews')} <span dir="ltr" className="font-mono">{summary.reviews}</span>
        </span>
      </span>
      {[...summary.distribution]
        .sort((a, b) => b.rating - a.rating)
        .map((d) => (
          <span key={d.rating} className="grid grid-cols-[32px_1fr_32px] items-center gap-2 text-[12px]">
            <span dir="ltr" className="font-semibold">{d.rating}★</span>
            <span className="block overflow-hidden rounded-full bg-tint-neutral">
              <span
                className={cn('block h-2.5 rounded-full', d.rating >= 4 ? 'bg-salis-blue' : 'bg-salis-orange')}
                style={{ width: `${Math.round((d.count / peak) * 100)}%` }}
              />
            </span>
            <span dir="ltr" className="text-end font-mono">{d.count}</span>
          </span>
        ))}
      <p className="m-0 text-[12.5px] text-muted">
        <span dir="ltr" className="font-mono">{summary.withComment}</span> {t('With a Comment')}
      </p>
      {summary.repliesTracked ? null : (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Replies to reviews are not recorded anywhere yet, so no reply or response-rate figure is shown.')}
        </p>
      )}
    </section>
  )
}

function LowRatingCard({ review }: { review: Review }) {
  const { t } = usePreferences()
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-orange-tint-border bg-orange-tint px-4 py-3.5" role="status">
      <span className="flex items-center gap-2 text-[14px] font-bold text-salis-orange-ink">
        <Icon name="AlertTriangle" size={16} />
        {t('Latest low rating')} · {review.customer || t('Unnamed customer')} <span dir="ltr">{review.rating}★</span>
      </span>
      {review.comment ? <span className="text-[13px] text-body">“{review.comment}”</span> : null}
    </section>
  )
}

export function CustomerReviews() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('feedback')
  const summary = useFeedbackSummary()
  const [filter, setFilter] = useState<Filter>('all')

  const newestFirst = useMemo(
    () => [...rows].sort((a, b) => String(b._createdAt ?? '').localeCompare(String(a._createdAt ?? ''))),
    [rows],
  )
  const shown = filter === 'low' ? newestFirst.filter((r) => r.rating <= 3) : newestFirst
  const latestLow = newestFirst.find((r) => r.rating <= 3)

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const list = isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <EmptyState
      icon="Star"
      title={t('No reviews yet')}
      description={t('Reviews appear here once customers rate a completed service.')}
    />
  ) : (
    <>
      <FilterPills value={filter} onChange={setFilter} total={summary.data?.reviews ?? null} />
      <ReviewList rows={shown} />
    </>
  )

  const reviewsPanel = (
    <section className={panel} aria-labelledby="reviews-list">
      <h2 id="reviews-list" className="m-0 text-[16px] font-bold text-heading">{t('Reviews')}</h2>
      {list}
    </section>
  )

  const side = (
    <>
      {crmReports === null ? <TotalsNote /> : null}
      {summary.data ? <Overall summary={summary.data} /> : null}
      {latestLow ? <LowRatingCard review={latestLow} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/dashboard"
          title={t('Reviews')}
          subtitle={
            summary.data?.avgRatingTenths != null ? (
              <>
                <span dir="ltr">{fromTenths(summary.data.avgRatingTenths)} ★ · {summary.data.reviews}</span>
              </>
            ) : undefined
          }
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : undefined
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {reviewsPanel}
          {side}
        </div>
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">{t('Dashboard')}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">{t('Reviews')}</span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[34px] font-bold leading-10 text-heading">{t('Reviews')}</h1>
          <span className="text-[15px] text-muted">{t('Feedback collected after service completion')}</span>
        </div>
        <Link
          to="/campaigns"
          className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-[14px] font-semibold text-heading no-underline hover:bg-tint-neutral"
        >
          <Icon name="Megaphone" size={16} />
          {t('Campaigns')}
        </Link>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{reviewsPanel}</div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{side}</div>
      </div>
    </div>
  )
}
