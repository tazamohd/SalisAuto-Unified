import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type CustomerReviews, type PortalMessage } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage, writeErrorMessage } from '../portal-live'

/* Client Portal — Reviews & Chat (BLK-013 wave 2, pack AE).
 *
 * Reuses the feedback collection Customer Reviews & Ratings reads
 * (`customer_feedback`, wired in 07b2255e): the customer rates their own
 * finished job cards, one review per job, through
 * `POST /portal/customer/reviews`, and the service desk sees it on the staff
 * Reviews screen like any other. Each review carries a message thread
 * (`portal_messages`, `r_self`-narrowed to the customer): the customer writes
 * through `POST /portal/customer/messages`, the service desk replies from the
 * `crm` side (`POST /crm/portal-messages`). Nobody's review or thread but the
 * signed-in customer's own is reachable from here — the database refuses it. */

function Stars({ rating }: { rating: number }) {
  const { t } = usePreferences()
  return (
    <span className="inline-flex items-center gap-0.5 text-salis-orange" role="img" aria-label={`${rating} / 5 ${t('stars')}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="Star" size={14} className={n <= rating ? 'fill-current' : 'opacity-30'} />
      ))}
    </span>
  )
}

function RateJob({ job, onDone }: { job: CustomerReviews['reviewable'][number]; onDone: () => void }) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const create = useMutation({
    mutationFn: () => portalApi!.createReview({ jobCardId: job.id, rating, ...(comment.trim() ? { comment: comment.trim() } : {}) }),
    onSuccess: onDone,
  })
  return (
    <li className="grid gap-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-sm font-semibold text-heading">
          {job.vehicle} <span dir="ltr" className="font-mono text-[12px] text-muted">{job.code}</span>
        </p>
        <div className="flex items-center gap-1" role="radiogroup" aria-label={t('Your rating')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} / 5`}
              onClick={() => setRating(n)}
              className={
                'flex cursor-pointer rounded border-none bg-transparent text-salis-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue ' +
                /* A star is a 44 px target on a phone, not an 18 px glyph. */
                (isMobile ? 'min-h-11 min-w-11 items-center justify-center p-2' : 'p-0.5')
              }
            >
              <Icon name="Star" size={isMobile ? 22 : 18} className={n <= rating ? 'fill-current' : 'opacity-30'} />
            </button>
          ))}
        </div>
      </div>
      <Textarea
        rows={2}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        aria-label={t('Comment (optional)')}
        maxLength={2000}
      />
      {create.isError ? (
        <p role="alert" className="m-0 text-[13px] text-salis-orange">{writeErrorMessage(create.error, t('Your review could not be sent.'), t, rtl)}</p>
      ) : null}
      <div className={isMobile ? 'flex' : 'flex justify-end'}>
        <Button
          size={isMobile ? 'md' : 'sm'}
          className={isMobile ? 'w-full' : undefined}
          disabled={rating === 0 || create.isPending}
          onClick={() => create.mutate()}
        >
          <Icon name="Send" size={14} />
          {t('Submit review')}
        </Button>
      </div>
    </li>
  )
}

function Thread({ messages, feedbackId, onSent }: { messages: PortalMessage[]; feedbackId: string; onSent: () => void }) {
  const { t, rtl } = usePreferences()
  const [body, setBody] = useState('')
  const send = useMutation({
    mutationFn: () => portalApi!.sendMessage({ body: body.trim(), feedbackId }),
    onSuccess: () => {
      setBody('')
      onSent()
    },
  })
  return (
    <div className="grid gap-2 border-t border-border pt-3">
      {messages.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('No messages about this review yet.')}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {messages.map((m) => (
            <li
              key={m.id}
              className={
                'max-w-[85%] rounded-lg px-3 py-2 text-[13px] ' +
                (m.authorKind === 'customer' ? 'ms-auto bg-tint-blue text-heading' : 'me-auto bg-inset text-heading')
              }
            >
              <p className="m-0 text-xs font-semibold text-muted">
                {m.authorKind === 'staff' ? t('Service desk') : t('You')} · {m.authorName}
              </p>
              <p className="m-0 whitespace-pre-wrap">{m.body}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (body.trim()) send.mutate()
        }}
      >
        <Textarea rows={1} value={body} onChange={(event) => setBody(event.target.value)} aria-label={t('Write a message')} maxLength={2000} className="flex-1" />
        <Button type="submit" size="sm" disabled={!body.trim() || send.isPending} aria-label={t('Send message')}>
          <Icon name="Send" size={14} />
        </Button>
      </form>
      {send.isError ? (
        <p role="alert" className="m-0 text-[13px] text-salis-orange">{writeErrorMessage(send.error, t('Your message could not be sent.'), t, rtl)}</p>
      ) : null}
    </div>
  )
}

export function ClientPortalReviewChat() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const client = useQueryClient()
  const reviews = useQuery<CustomerReviews>({
    queryKey: ['portal', 'customer', 'reviews'],
    queryFn: () => portalApi!.customerReviews(),
    enabled: portalApi !== null,
  })
  const messages = useQuery({
    queryKey: ['portal', 'customer', 'messages'],
    queryFn: () => portalApi!.customerMessages(),
    enabled: portalApi !== null,
  })
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['portal', 'customer'] })
  }

  const frame = (body: ReactNode) => (
    <PortalPage icon="MessageSquare" title={t('Reviews & Chat')} subtitle={t('Feedback and advisor messages')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/customer/reviews" />)
  if (reviews.isError) return frame(<PortalLoadError error={reviews.error} onRetry={() => void reviews.refetch()} />)
  if (messages.isError) return frame(<PortalLoadError error={messages.error} onRetry={() => void messages.refetch()} />)
  if (reviews.isLoading || messages.isLoading || !reviews.data || !messages.data) return frame(<Loading />)

  const byReview = new Map<string, PortalMessage[]>()
  for (const m of messages.data.messages) {
    if (!m.feedbackId) continue
    byReview.set(m.feedbackId, [...(byReview.get(m.feedbackId) ?? []), m])
  }

  return frame(
    <>
      <Card className={isMobile ? 'p-4' : 'p-6'}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-orange p-1.5 text-salis-orange" aria-hidden><Icon name="Star" size={16} /></span>
          <h2 className="text-sm font-semibold text-heading">{t('Rate a finished visit')}</h2>
        </div>
        {reviews.data.reviewable.length === 0 ? (
          <EmptyState icon="CheckCircle" title={t('Nothing waiting for a review')} description={t('When the workshop finishes a job on one of your vehicles, you can rate it here.')} />
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {reviews.data.reviewable.map((job) => (
              <RateJob key={job.id} job={job} onDone={refresh} />
            ))}
          </ul>
        )}
      </Card>

      <Card className={isMobile ? 'p-4' : 'p-6'}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name="MessageSquare" size={16} /></span>
          <h2 className="text-sm font-semibold text-heading">{t('Your reviews')}</h2>
        </div>
        {reviews.data.reviews.length === 0 ? (
          <EmptyState icon="MessageSquare" title={t('No reviews yet')} description={t('Reviews you leave appear here with the service desk’s replies.')} />
        ) : (
          <ul className="m-0 grid list-none gap-4 p-0">
            {reviews.data.reviews.map((review) => (
              <li key={review.id} className="grid gap-2 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="m-0 text-sm font-semibold text-heading">
                    {review.vehicle ?? t('Visit')}{' '}
                    {review.jobCode ? <span dir="ltr" className="font-mono text-[12px] text-muted">{review.jobCode}</span> : null}
                  </p>
                  <Stars rating={review.rating} />
                </div>
                {review.comment ? <p className="m-0 text-[13px] text-body">{review.comment}</p> : null}
                <Thread messages={byReview.get(review.id) ?? []} feedbackId={review.id} onSent={refresh} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>,
  )
}
