import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { canFollowGuide, doneSteps, outdatedTicks, tickFor, type JobGuideProgress, type RepairGuide, type RepairGuideStep } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { SearchSelectField } from '@/components/ui/form/SearchSelectField'
import { repairGuidesApi } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { errorText } from '@/lib/errorMessage'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { transitionFailureMessage } from './api'
import { SHORT_STAMP } from './job-card-detail-parts'
import { guideProgressKey, guideQueryKey, jobGuidesKey, useBothWords } from './repair-guide-parts'
import { isJobStage, type JobRow } from './stages'

/** «الخطوات · Steps»: the guide's steps, ticked on one job card.
 *
 *  A tick belongs to a card, so with none chosen the steps are there to read
 *  and the card says what is missing. A step counts as done only while it still
 *  says what it said when it was ticked (`tickFor`, the server's rule). */
export function RepairGuideSteps({
  guide,
  jobRef,
  onJob,
}: {
  guide: RepairGuide
  jobRef: string | null
  onJob: (jobRef: string | null) => void
}) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const both = useBothWords()
  const headingId = useId()

  const progress = useQuery<JobGuideProgress>({
    queryKey: guideProgressKey(jobRef ?? '', guide.id),
    queryFn: () => repairGuidesApi!.progress(jobRef!, guide.id),
    enabled: jobRef !== null,
  })
  const ticks = progress.data?.ticks ?? []
  const done = doneSteps(guide.steps, ticks)
  const removed = outdatedTicks(guide.steps, ticks).filter((tick) => !guide.steps.some((step) => step.key === tick.key))
  const mayTick = can('jobcards', 'e') && progress.data?.open === true

  const tick = useMutation({
    /* The card and the guide go with the tick: its answer may arrive after the
     * reader has moved to another card, and must land on the one it was for. */
    mutationFn: ({ job, guideId, step, on }: { job: string; guideId: string; step: RepairGuideStep; on: boolean }) =>
      repairGuidesApi!.tick(job, guideId, step.key, { done: on, text: step.text, textAr: step.textAr }),
    onSuccess: (next, { job, guideId }) => {
      client.setQueryData(guideProgressKey(job, guideId), next)
      void client.invalidateQueries({ queryKey: jobGuidesKey(job) })
      void client.invalidateQueries({ queryKey: guideQueryKey(guideId) })
    },
    /* The answer may have been lost after the tick was stored, or the guide may
     * have changed. Reading both again shows how things stand. */
    onError: (_error, { job, guideId }) => {
      void client.invalidateQueries({ queryKey: guideProgressKey(job, guideId) })
      void client.invalidateQueries({ queryKey: guideQueryKey(guideId) })
    },
  })

  const stamp = (name: string | null, at: string) =>
    [name, formatDate(at, language, SHORT_STAMP)].filter(Boolean).join(' · ')

  const wordsId = (step: RepairGuideStep) => `${headingId}-${step.key}`

  const stepBody = (step: RepairGuideStep, index: number) => {
    const words = both(step.text, step.textAr)
    const mine = tickFor(step, ticks)
    const changed = !mine && ticks.some((entry) => entry.key === step.key)
    return (
      <>
        <span
          aria-hidden="true"
          className={cn(
            'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
            mine ? 'bg-salis-blue text-white' : 'bg-chip text-body',
          )}
        >
          {mine ? <Icon name="Check" size={15} strokeWidth={3} /> : index + 1}
        </span>
        <span id={wordsId(step)} className="flex min-w-0 flex-1 flex-col">
          <span className="break-words text-sm font-semibold"><bdi>{words.first}</bdi></span>
          {words.second ? <span className="break-words text-xs"><bdi>{words.second}</bdi></span> : null}
          {mine ? <span className="text-xs"><bdi>{stamp(mine.byName, mine.at)}</bdi></span> : null}
          {changed ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-orange-ink">
              <Icon name="AlertTriangle" size={12} />
              {t('Changed since it was ticked. Do it again.')}
            </span>
          ) : null}
        </span>
      </>
    )
  }
  const stepClass = (on: boolean) =>
    cn(
      'flex min-h-[60px] w-full items-center gap-3 rounded-[10px] border border-solid px-3 py-2 text-start font-ui',
      on ? 'border-blue-tint-border bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading',
    )

  return (
    <Card className="flex flex-col gap-2.5 p-3.5 sm:px-5 sm:py-4">
      <h2 id={headingId} className="m-0 text-base font-bold text-heading">
        {t('Steps')}{' '}
        {guide.steps.length > 0 ? (
          <span className="text-xs font-normal text-muted" dir="ltr">
            {progress.data ? `${done} / ${guide.steps.length}` : guide.steps.length}
          </span>
        ) : null}
      </h2>
      {guide.steps.length === 0 ? (
        <EmptyState
          icon="ListOrdered"
          title={t('No steps written yet')}
          description={t(
            guide.stepCount
              ? 'This guide came with a step count only. A manager or service advisor can write its steps.'
              : 'A manager or service advisor can write this guide’s steps.',
          )}
        />
      ) : (
        <>
          {progress.data ? (
            <div
              role="progressbar"
              aria-label={t('Steps done')}
              aria-valuemin={0}
              aria-valuemax={guide.steps.length}
              aria-valuenow={done}
              className="h-2 overflow-hidden rounded-full bg-chip"
            >
              <div className="h-full rounded-full bg-salis-blue" style={{ width: `${(done / guide.steps.length) * 100}%` }} />
            </div>
          ) : null}
          <JobPicker jobRef={jobRef} jobCode={progress.data?.jobCode} onJob={onJob} />
          {jobRef && progress.isLoading ? <Loading inline label="Loading job card..." /> : null}
          {progress.isError ? (
            <ErrorState
              title={t('This job card could not be opened')}
              description={errorText(progress.error.message, t, language)}
              onRetry={() => void progress.refetch()}
            />
          ) : null}
          {progress.data && !progress.data.open ? (
            <p className="m-0 text-xs text-muted">{t('The repair on this job card is finished, so its steps can no longer change.')}</p>
          ) : null}
          {tick.isError ? (
            <Alert variant="error">{errorText(transitionFailureMessage(tick.error, 'The step could not be saved.'), t, language)}</Alert>
          ) : null}
          <ol aria-labelledby={headingId} aria-busy={tick.isPending || undefined} className="m-0 flex list-none flex-col gap-2.5 p-0">
            {guide.steps.map((step, index) => {
              const on = Boolean(tickFor(step, ticks))
              return (
                <li key={step.key}>
                  {mayTick ? (
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-labelledby={wordsId(step)}
                      /* Not `disabled`, which would drop the keyboard's place
                       * in the list on every tick. */
                      aria-disabled={tick.isPending || undefined}
                      onClick={() => {
                        if (!tick.isPending) tick.mutate({ job: jobRef!, guideId: guide.id, step, on: !on })
                      }}
                      className={cn(
                        stepClass(on),
                        'cursor-pointer focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright aria-disabled:cursor-progress',
                      )}
                    >
                      {stepBody(step, index)}
                    </button>
                  ) : (
                    <div className={stepClass(on)}>
                      {stepBody(step, index)}
                      {on ? <span className="sr-only">{t('Done')}</span> : null}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          {removed.length > 0 ? (
            <div className="flex flex-col gap-1.5 border-0 border-t border-solid border-border pt-3">
              <h3 className="m-0 text-[13px] font-bold text-heading">{t('Ticked before the guide changed')}</h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-xs text-body">
                {removed.map((entry) => (
                  <li key={entry.key}>
                    <bdi>{both(entry.text, entry.textAr).first}</bdi>
                    <span className="text-muted"> · <bdi>{stamp(entry.byName, entry.at)}</bdi></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}

/** Which car the guide is being followed on: the cards still in the workshop,
 *  newest first, or any found by code, customer or vehicle. A technician's own
 *  scope limits both to their cards. */
function JobPicker({
  jobRef,
  jobCode,
  onJob,
}: {
  jobRef: string | null
  jobCode?: string
  onJob: (jobRef: string | null) => void
}) {
  const { t } = usePreferences()
  const id = useId()
  const [term, setTerm] = useState('')
  const jobs = useCollection('jobs', {
    ...(term.trim() ? { q: term.trim() } : {}),
    sort: 'createdAt:desc',
    pageSize: MAX_PAGE_SIZE,
  })
  const options = ((jobs.data ?? []) as readonly JobRow[])
    .filter((job) => job._id && isJobStage(job.stage) && canFollowGuide(job.stage))
    .map((job) => ({ value: job._id as string, label: `${job.id} · ${job.veh}`, hint: job.cust }))
  const listed = !jobRef || options.some((option) => option.value === jobRef)

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-heading">{t('Job card')}</label>
      <SearchSelectField
        id={id}
        name="job"
        placeholder={t('Choose a job card to tick the steps on')}
        options={listed ? options : [{ value: jobRef as string, label: jobCode ?? '…' }, ...options]}
        value={jobRef ?? ''}
        onBlur={() => undefined}
        onChange={(value) => onJob(value || null)}
        onSearch={setTerm}
        searching={jobs.isFetching}
      />
      {jobs.isError ? <p role="alert" className="m-0 text-xs text-orange-ink">{t('The job cards could not be loaded.')}</p> : null}
    </div>
  )
}
