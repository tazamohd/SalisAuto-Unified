import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Button } from '@/components/ui/Button'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { isLive } from '@/data/repository'
import { useCollection, useCreate, useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { FinishedJobChooser } from './RecordChooser'
import { NoWritesNotice, asPatch, repositoryMessage } from './writes'

/** Customer Feedback — `CustomerFeedback.dc.html` and `.Mobile.dc.html`.
 *
 *  A post-service rating form: the service summary, an overall star rating, four
 *  category ratings, a comment, and a submit.
 *
 *  **Persistence (F-027).** A `feedback` collection now exists and
 *  `POST /customer-feedback` backs it, so the form submits for real through
 *  `useCreate('feedback')` and shows a success state. The server stores one
 *  overall `rating` and a free-text `comment`; the four category ratings have no
 *  column of their own, so rather than drop what the user entered they are
 *  folded into the comment — everything shown as submitted is actually stored,
 *  which is the §60 line. `jobCardId` is sent only when the anchoring job's ULID
 *  is known. Against the fixtures the submit refuses honestly with the "set
 *  VITE_API_URL" state.
 *
 *  The service summary is real, not the prototype's invented Camry: it is the
 *  job named by `?job=<code>`. Opened without one, a live build lists the
 *  finished job cards to choose from; the demo build shows its first one. A job card carries no amount, so the design's SAR figure is omitted
 *  rather than guessed. */
type Job = RowOf<'jobs'> & { _id?: string }

const RATING_LABELS = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'] as const

const CATEGORIES = [
  { key: 'quality', label: 'Work Quality' },
  { key: 'timeliness', label: 'Timeliness' },
  { key: 'communication', label: 'Communication' },
  { key: 'value', label: 'Value for Money' },
] as const

const DONE = new Set(['completed', 'delivered'])

function FeedbackFrame({ children }: { children: ReactNode }) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-4">
      <div className="flex items-start gap-2.5">
        {isMobile ? null : (
          <Link
            to="/customers"
            aria-label={t('Back')}
            className="mt-1 flex h-11 w-11 items-center justify-center rounded text-muted no-underline hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={20} />
          </Link>
        )}
        <PageHeader compact title="Service Feedback" titleEn="Service Feedback" />
      </div>
      {children}
    </div>
  )
}

/** With a server behind it, a rating is filed only against the job card the
 *  link names; with none named, the page offers the finished ones (API-043).
 *  Keyed by the card, so one card's stars never carry over to the next. */
export function CustomerFeedback() {
  const [params] = useSearchParams()
  const jobRef = params.get('job') ?? ''
  if (isLive && !jobRef) {
    return (
      <FeedbackFrame>
        <FinishedJobChooser />
      </FeedbackFrame>
    )
  }
  return <FeedbackForm key={jobRef} jobRef={jobRef} />
}

function FeedbackForm({ jobRef }: { jobRef: string }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()

  /* `?job=` names one job card, so it is fetched by that id (the server
   * resolves the code) — not found in page 1 of the job list, where a job
   * past row 25 vanished on reload (DEF-002). Without it, only the demo build
   * gets here, and keeps the design's own fallback: the first finished job on
   * page 1, else the first job. */
  const record = useRecord('jobs', jobRef || null, { orFirst: !isLive })
  const list = useCollection('jobs', undefined, { enabled: !isLive && !jobRef })
  const jobs = jobRef ? record : list
  const submit = useCreate('feedback')

  const [rating, setRating] = useState(0)
  const [categories, setCategories] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const rows = (list.data ?? []) as readonly Job[]
  const job = jobRef
    ? (record.data as Job | undefined)
    : rows.find((row) => DONE.has(row.st)) ?? rows[0]

  const shell = (children: ReactNode) => <FeedbackFrame>{children}</FeedbackFrame>

  if (jobs.isLoading) return shell(<Loading label="Loading..." />)

  if (jobs.isError) {
    return shell(
      <Card className="p-5">
        <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      </Card>
    )
  }

  if (!job) {
    return shell(
      <Card className="p-5">
        <EmptyState
          icon="MessageSquare"
          title={jobRef ? 'Job card not found' : 'No completed service to rate'}
          description={
            jobRef
              ? 'It may have been deleted, or the link is out of date.'
              : 'Feedback can be captured once a job card has been completed or delivered.'
          }
        />
      </Card>
    )
  }

  const ratingLabel = rating > 0 ? t(RATING_LABELS[rating - 1]) : ''
  const canSubmit = can('crm', 'c')

  if (submitted) {
    return shell(
      <Card>
        <SuccessState className="flex flex-col items-center gap-3 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
            <Icon name="CheckCircle" size={28} />
          </span>
          <h2 className="text-base font-bold text-heading">{t('Thank you for your feedback')}</h2>
          <p className="m-0 text-[13px] text-muted">
            {t('Your rating has been recorded and will help us improve our service.')}
          </p>
        </SuccessState>
      </Card>,
    )
  }

  // The server stores one overall rating and a free-text comment. Rather than
  // silently drop the four category ratings the design collects, they are
  // folded into the comment, so everything shown as submitted is really stored.
  async function onSubmit() {
    if (!job) return
    setError(null)
    const detail = CATEGORIES.map((cat) =>
      categories[cat.key] ? `${t(cat.label)} ${categories[cat.key]}/5` : null,
    )
      .filter(Boolean)
      .join(', ')
    const body = comment.trim()
    const parts = [body, detail ? `(${detail})` : ''].filter(Boolean)
    try {
      await submit.mutateAsync({
        input: asPatch<RowOf<'feedback'>>({
          rating,
          ...(parts.length ? { comment: parts.join('\n\n') } : {}),
          ...(job._id ? { jobCardId: job._id } : {}),
          ...(job.cust ? { customerName: job.cust } : {}),
        }),
      })
      setSubmitted(true)
    } catch (cause) {
      /* The fixture repository refuses the submit (D1): the message arrives
       * bilingual, so the refusal reads Arabic in an Arabic session and the
       * "recorded" panel stays unreachable without a real accepted write
       * (SAL-04). */
      setError(repositoryMessage(cause, t, rtl) ?? t('Your feedback could not be submitted.'))
    }
  }

  return shell(
    <>
      {/* Service summary — real fields from the job card. */}
      <Card tint="blue" padded dense className="flex flex-col gap-2 text-blue-ink">
        <div className="flex items-center gap-2">
          <Icon name="CheckCircle" size={18} />
          <span className="text-sm font-semibold">{t('Service Completed')}</span>
        </div>
        <p className="m-0 text-base font-bold text-heading">{job.veh}</p>
        <div className="flex flex-wrap items-center gap-4 text-[13px]">
          <MonoId id={job.id} />
          <span>{t(job.svc.replace(/_/g, ' '))}</span>
        </div>
      </Card>

      {/* Overall rating. */}
      <Card padded className="flex flex-col items-center gap-3 text-center">
        <h2 className="m-0 font-display text-base font-bold text-heading">{t('How was your experience?')}</h2>
        <div role="radiogroup" aria-label={t('Overall rating')} className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} ${t('stars')}`}
              onClick={() => setRating(value)}
              className={cn(
                'flex h-11 w-11 cursor-pointer items-center justify-center rounded border-none bg-transparent text-3xl leading-none',
                'transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none',
                'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                value <= rating ? 'text-orange-ink' : 'text-border-strong'
              )}
            >
              ★
            </button>
          ))}
        </div>
        <p className="m-0 h-5 text-[13px] font-semibold text-blue-ink">{ratingLabel}</p>
      </Card>

      {/* Category ratings. */}
      <Card padded dense className="flex flex-col gap-3">
        <h2 className="m-0 text-sm font-semibold text-heading">{t('Rate the Details')}</h2>
        {CATEGORIES.map((cat) => {
          const value = categories[cat.key] ?? 0
          return (
            <div
              key={cat.key}
              className="flex items-center gap-2.5 border-0 border-b border-solid border-border py-2 last:border-b-0"
            >
              <span className="flex-1 text-[13px] text-body">{t(cat.label)}</span>
              <div role="radiogroup" aria-label={t(cat.label)} className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={value === n}
                    aria-label={`${t(cat.label)}: ${n} ${t('stars')}`}
                    onClick={() => setCategories((prev) => ({ ...prev, [cat.key]: n }))}
                    className={cn(
                      'flex h-11 w-9 cursor-pointer items-center justify-center rounded border-none bg-transparent p-0 text-lg leading-none',
                      'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                      n <= value ? 'text-orange-ink' : 'text-border-strong'
                    )}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </Card>

      {/* Comment. */}
      <Card padded dense className="flex flex-col gap-1.5">
        <label htmlFor="feedback-comment" className="text-sm font-semibold text-heading">
          {t('Additional Comments')}
        </label>
        <Textarea
          id="feedback-comment"
          rows={3}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={t('Share your thoughts...')}
          className="resize-none text-[13px]"
        />
      </Card>

      {/* Honest "no API" notice on the fixtures; nothing on a live build. */}
      <NoWritesNotice />

      {canSubmit ? (
        <>
          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint px-3 py-2.5 text-[13px] text-orange-ink"
            >
              <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0" />
              {error}
            </p>
          ) : null}

          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => void onSubmit()}
            disabled={rating === 0}
            loading={submit.isPending}
          >
            <Icon name="Send" size={16} className="rtl:-scale-x-100" />
            {t('Submit Feedback')}
          </Button>
          {rating === 0 ? (
            <p className="m-0 text-center text-xs text-muted">
              {t('Choose an overall rating to submit.')}
            </p>
          ) : null}
        </>
      ) : (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-body">
          <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0 text-muted" />
          {t('Your role can view this feedback form but not submit it.')}
        </p>
      )}
    </>
  )
}
