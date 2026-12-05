// Design: customer-flow canvas, `C10-Rate` (rate your visit)
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { portalApi, type CustomerReviews } from '@/data/repository'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { failureText } from './bits'

/** The word under the stars for each rating, as the board draws it. */
const VERDICTS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'] as const

const REVIEWS_KEY = ['portal', 'customer', 'reviews'] as const

/** `C10-Rate` in the customer-flow canvas — the visit rating, at the foot of
 *  the orders screen once a job is finished.
 *
 *  Reads `GET /portal/customer/reviews`: only the jobs the server lists as
 *  reviewable are offered, and one review per job is all it accepts, so a job
 *  drops out of the list the moment its review is saved. The stars and the
 *  comment are what `POST /portal/customer/reviews` stores.
 *
 *  Left out, because no column holds them: the board's "what stood out" tags,
 *  the branch name in the caption, and the "next service due" reminder — the
 *  system predicts no next service. On a build with no API, or with nothing
 *  to rate, nothing is drawn. */
export function RateVisit() {
  const reviews = useQuery({
    queryKey: REVIEWS_KEY,
    queryFn: () => portalApi!.customerReviews(),
    enabled: portalApi !== null,
  })
  const { t } = usePreferences()
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [thanked, setThanked] = useState(false)

  if (portalApi === null || !reviews.data) return null
  const jobs = reviews.data.reviewable
  const thanks = thanked ? (
    <p role="status" className="m-0 flex items-center gap-2 rounded-xl bg-blue-tint px-3.5 py-3 text-sm font-semibold text-blue-ink">
      <Icon name="CheckCircle2" size={18} className="flex-shrink-0" />
      {t('Thank you for your rating.')}
    </p>
  ) : null
  if (jobs.length === 0) return thanks
  const job = jobs.find((row) => row.id === pickedId) ?? jobs[0]

  return (
    <>
      {thanks}
      <RateCard key={job.id} job={job} jobs={jobs} onPick={setPickedId} onSent={() => setThanked(true)} />
    </>
  )
}

function RateCard({
  job,
  jobs,
  onPick,
  onSent,
}: {
  job: CustomerReviews['reviewable'][number]
  jobs: CustomerReviews['reviewable']
  onPick: (id: string) => void
  onSent: () => void
}) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const send = useMutation({
    mutationFn: () =>
      portalApi!.createReview({ jobCardId: job.id, rating, ...(comment.trim() ? { comment: comment.trim() } : {}) }),
    onSuccess: () => {
      onSent()
      void client.invalidateQueries({ queryKey: REVIEWS_KEY })
    },
  })
  const commentId = `rate-comment-${job.id}`

  return (
    <section aria-labelledby="rate-visit" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col items-center gap-1 text-center">
        <h2 id="rate-visit" className="m-0 text-base font-bold text-heading">
          {t('How was your experience?')}
        </h2>
        <p className="m-0 text-xs text-muted">
          {job.vehicle} ·{' '}
          <span dir="ltr" className="font-mono">
            {job.code}
          </span>
        </p>
      </div>

      {jobs.length > 1 ? (
        <div role="group" aria-label={t('Visit to rate')} className="flex flex-wrap justify-center gap-2">
          {jobs.map((row) => (
            <button
              key={row.id}
              type="button"
              aria-pressed={row.id === job.id}
              onClick={() => onPick(row.id)}
              className={cn(
                'min-h-[36px] cursor-pointer rounded-full px-3.5 font-mono text-xs font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
                row.id === job.id ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-body'
              )}
            >
              <span dir="ltr">{row.code}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-2">
        <div role="radiogroup" aria-label={t('Your rating')} dir="ltr" className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={t(VERDICTS[n])}
              onClick={() => setRating(n)}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
            >
              <Icon
                name="Star"
                size={36}
                strokeWidth={1.75}
                className={n <= rating ? 'fill-salis-orange text-orange-ink' : 'text-muted'}
              />
            </button>
          ))}
        </div>
        <p aria-live="polite" className="m-0 min-h-5 text-sm font-semibold text-orange-ink">
          {rating > 0 ? t(VERDICTS[rating]) : t('Tap a star to rate')}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={commentId} className="text-[15px] font-bold text-heading">
          {t('Comment (optional)')}
        </label>
        <textarea
          id={commentId}
          rows={3}
          value={comment}
          maxLength={2000}
          onChange={(event) => setComment(event.target.value)}
          className="box-border w-full resize-none rounded-lg border border-border bg-card px-3 py-2.5 font-ui text-sm text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
        />
      </div>

      {send.isError ? (
        <p role="alert" className="m-0 flex items-start gap-2 text-xs text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
          <span>{failureText(send.error, t) ?? t('Your review could not be sent.')}</span>
        </p>
      ) : null}

      <Button
        variant="primary"
        size="lg"
        disabled={rating === 0 || send.isPending}
        loading={send.isPending}
        onClick={() => send.mutate()}
      >
        {t('Send rating')}
      </Button>
    </section>
  )
}
