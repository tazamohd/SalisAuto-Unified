import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { ReviewFilter } from '@contract'
import { LOW_REVIEW_MAX } from '@contract/rules/reviews'
import { JobCardCode } from '@/components/ui/RecordLabel'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { crmReports } from '@/data/repository'
import { reviewsApi } from '@/data/repository/apis-reviews'
import { useFeedbackSummary } from './useCrmReports'
import { LatestLowRating, LiveReviews, useReviews } from './reviews-live'
import { FilterPills, LowRatingNotice, NoReviews, Overall, ReviewHeading, TopicCard, fromTenths, panel } from './reviews-parts'

/** Reviews (BOARD-029), after `Reviews{,.Dark,.Mobile,.Mobile.Dark}.dc.html`:
 *  what customers said, the answer to each, the call to an unhappy one, and
 *  what the last 90 days add up to.
 *
 *  Distinct from `registry/CustomerFeedback.tsx`, the form one customer fills
 *  in. This is the read side.
 *
 *  **Send saves the reply in the customer's own messages**, which they read in
 *  their app. WhatsApp opens with the same words for staff to send themselves;
 *  nothing here says a WhatsApp message was delivered.
 *
 *  **The totals come from the server (§A10).** The list is one page, so a mean
 *  taken here would be one page's mean wearing the workshop's label. A build
 *  with no API lists the rows it holds and says why the totals are missing. */

/** Why the figures are absent, rather than showing figures summed in the browser. */
function TotalsNote() {
  const { t } = usePreferences()
  return (
    <div
      data-endpoint="crm/reports/feedback-summary"
      className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Review totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t(
            "The review count and the average rating cover every review, so they are computed on the workshop's server, which this build is not connected to.",
          )}{' '}
          {t('The reviews below are real; they are one page of them, not every one.')}
        </p>
      </div>
    </div>
  )
}

type Row = RowOf<'feedback'> & { _id?: string; _createdAt?: string }
const dateOf = (row: Row): string | null => (row._createdAt ? String(row._createdAt).slice(0, 10) : null)

/** The demo build's rows: no replies and no calls are stored there. */
function useDemoReviews() {
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('feedback', undefined, { enabled: reviewsApi === null })
  const newestFirst = useMemo(
    () => [...(rows as Row[])].sort((a, b) => String(b._createdAt ?? '').localeCompare(String(a._createdAt ?? ''))),
    [rows],
  )
  return { rows: newestFirst, isLoading, isError, error, refetch }
}

function DemoReviews({ reviews }: { reviews: ReturnType<typeof useDemoReviews> }) {
  const { t } = usePreferences()
  const [filter, setFilter] = useState<'all' | 'low'>('all')
  if (reviews.isError) return <ErrorState description={reviews.error?.message} onRetry={() => void reviews.refetch()} />
  if (reviews.isLoading) return <Loading />
  if (reviews.rows.length === 0) return <NoReviews />
  const shown = filter === 'low' ? reviews.rows.filter((row) => row.rating <= LOW_REVIEW_MAX) : reviews.rows
  return (
    <>
      <FilterPills
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'low', label: t('Low · 3 or fewer') },
          { id: 'all', label: t('All') },
        ]}
      />
      {shown.length === 0 ? (
        <p className="m-0 p-5 text-center text-muted">{t('No reviews match this filter')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((row) => (
            <li key={row._id ?? `${row.customer}-${row.rating}`} className="flex flex-col gap-2 border-t border-border py-3.5">
              <ReviewHeading name={row.customer || null} rating={row.rating} when={dateOf(row)} />
              {row.comment ? <span dir="auto" className="text-[14px] leading-relaxed text-body">“{row.comment}”</span> : null}
              {row.jobCardId ? <JobCardCode id={row.jobCardId} /> : null}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function CustomerReviews() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [filter, setFilter] = useState<ReviewFilter>('needs-reply')
  const [page, setPage] = useState(1)
  const live = useReviews(filter, page)
  const demo = useDemoReviews()
  const summary = useFeedbackSummary()
  const demoLow = demo.rows.find((row) => row.rating <= LOW_REVIEW_MAX)

  const reviewsPanel = (
    <section className={panel} aria-labelledby="reviews-list">
      <h2 id="reviews-list" className="m-0 text-[16px] font-bold text-heading">{t('Customer reviews')}</h2>
      {reviewsApi === null ? (
        <DemoReviews reviews={demo} />
      ) : (
        <LiveReviews
          list={live}
          filter={filter}
          onFilter={(next) => {
            setFilter(next)
            setPage(1)
          }}
          onPage={setPage}
        />
      )}
    </section>
  )

  const side = (
    <>
      {crmReports === null ? <TotalsNote /> : null}
      {summary.isError ? <ErrorState description={summary.error.message} onRetry={() => void summary.refetch()} /> : null}
      {summary.data ? <Overall summary={summary.data} /> : null}
      {live.data?.latestLow ? <LatestLowRating review={live.data.latestLow} /> : null}
      {demoLow ? <LowRatingNotice name={demoLow.customer || null} rating={demoLow.rating} comment={demoLow.comment || null} /> : null}
      {summary.data?.topic ? <TopicCard topic={summary.data.topic} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <PhoneBoard
        title="Customer reviews"
        subtitle={
          summary.data?.avgRatingTenths != null ? (
            <span dir="ltr">
              {fromTenths(summary.data.avgRatingTenths)} ★ · {summary.data.reviews}
            </span>
          ) : undefined
        }
      >
        {reviewsPanel}
        {side}
      </PhoneBoard>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">{t('Dashboard')}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">{t('Customer reviews')}</span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[34px] font-bold leading-10 text-heading">{t('Customer reviews')}</h1>
          <span className="text-[15px] text-muted">{t('Customers are asked for a rating automatically after they pay')}</span>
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
