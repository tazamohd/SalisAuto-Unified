import type { ReactNode } from 'react'
import type { ReviewSummary } from '@contract'
import type { ReviewTopic } from '@contract/rules/reviews'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The pieces of the reviews page that the live and the demo build both draw.
 *  Private to `CustomerReviews.tsx`; not a screen. */

export const panel = 'flex flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4 max-md:px-3.5 max-md:py-3.5'

/** Tenths to the one decimal the figure shows. Integer tenths is what the API
 *  serves, never a float, so this is the only place a decimal appears. */
export const fromTenths = (tenths: number): string => (tenths / 10).toFixed(1)

/** Five stars, the first `rating` filled. Filled is orange and the rest are the
 *  hairline colour, so the reading is carried by the count of filled shapes and
 *  by the label, not by hue. */
function Stars({ rating }: { rating: number }) {
  const { t } = usePreferences()
  return (
    <span role="img" aria-label={`${rating} / 5 ${t('stars')}`} dir="ltr" className="inline-flex flex-shrink-0 gap-px">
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

export function ReviewHeading({ name, rating, when }: { name: string | null; rating: number; when: string | null }) {
  const { t } = usePreferences()
  return (
    <span className="flex items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-2">
        <span dir="auto" className="truncate text-[14px] font-semibold text-heading">{name || t('Unnamed customer')}</span>
        <Stars rating={rating} />
      </span>
      <span className="flex-shrink-0 text-label text-muted">{when ?? '—'}</span>
    </span>
  )
}

export function FilterPills<Id extends string>({
  value,
  onChange,
  options,
}: {
  value: Id
  onChange: (id: Id) => void
  options: readonly { id: Id; label: string }[]
}) {
  const { t } = usePreferences()
  return (
    <div role="group" aria-label={t('Filter')} className="flex gap-2 overflow-x-auto">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            'h-10 flex-shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright',
            value === option.id ? 'border-sidebar bg-sidebar text-white' : 'border-border bg-card text-body',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function NoReviews() {
  const { t } = usePreferences()
  return (
    <EmptyState
      icon="Star"
      title={t('No reviews yet')}
      description={t('Reviews appear here once customers rate a completed service.')}
    />
  )
}

export function Overall({ summary }: { summary: ReviewSummary }) {
  const { t } = usePreferences()
  const peak = Math.max(1, ...summary.distribution.map((d) => d.count))
  return (
    <section className={panel} aria-labelledby="reviews-overall">
      <h2 id="reviews-overall" className="m-0 text-[16px] font-bold text-heading">
        {t('Overall rating')}{' '}
        <span className="text-[12px] font-normal text-muted">
          {t('Last 90 days')}
        </span>
      </h2>
      <span className="flex flex-wrap items-baseline gap-2">
        <span dir="ltr" className="font-mono text-[40px] font-semibold text-heading">
          {summary.avgRatingTenths == null ? '—' : fromTenths(summary.avgRatingTenths)}
        </span>
        <span className="text-[13px] text-muted">
          {t('Number of reviews')} <span dir="ltr" className="font-mono">{summary.reviews}</span>
          {summary.ratedCustomersPct === null ? null : (
            <>
              {' · '}
              <span dir="ltr" className="font-mono">{summary.ratedCustomersPct}%</span> {t('of customers rated')}
            </>
          )}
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
    </section>
  )
}

export function LowRatingNotice({
  name,
  rating,
  comment,
  children,
}: {
  name: string | null
  rating: number
  comment: string | null
  children?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <section
      aria-labelledby="reviews-low"
      className="flex flex-col gap-2 rounded-xl border border-orange-tint-border bg-orange-tint px-4 py-3.5"
    >
      <h2 id="reviews-low" className="m-0 flex flex-wrap items-center gap-2 text-[14px] font-bold text-salis-orange-ink">
        <Icon name="AlertTriangle" size={16} />
        {t('Latest low rating')} <span><span aria-hidden="true">· </span><bdi>{name || t('Unnamed customer')}</bdi> <span dir="ltr">{rating}★</span></span>
      </h2>
      {comment ? <span dir="auto" className="text-[13px] text-body [overflow-wrap:anywhere]">“{comment}”</span> : null}
      {children ? (
        <>
          <span className="text-[13px] text-body">
            {t('Owners and managers are told at once when a customer rates a visit 3 or fewer in the app. The customer is never asked to post it publicly.')}
          </span>
          {children}
        </>
      ) : null}
    </section>
  )
}

const TOPIC_LABEL: Record<ReviewTopic, string> = {
  waiting: 'Waiting time',
  price: 'Price',
  communication: 'Keeping customers informed',
  quality: 'Work quality',
  cleanliness: 'Cleanliness',
}

/** What the lower ratings keep naming: a count of set words, and no advice. */
export function TopicCard({ topic }: { topic: NonNullable<ReviewSummary['topic']> }) {
  const { t } = usePreferences()
  return (
    <section
      aria-labelledby="reviews-topic"
      className="flex flex-col gap-1.5 rounded-xl border border-border bg-blue-tint px-4 py-3.5"
    >
      <h2 id="reviews-topic" className="m-0 text-[12px] font-semibold text-blue-ink">{t('Suggestion only')}</h2>
      <p className="m-0 text-[14px] text-heading">
        “{t(TOPIC_LABEL[topic.topic])}” {t('came up in')} <span dir="ltr">{topic.mentions}</span> {t('of the last')}{' '}
        <span dir="ltr">{topic.of}</span> {t('written reviews below 5 stars.')}
      </p>
    </section>
  )
}
