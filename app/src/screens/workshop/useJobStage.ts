import { useCallback, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useRecord } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { RepositoryError, isRefusal, transitionFailureMessage, transitionJob, type TransitionOdometer } from './api'
import { nextStageOf, railLabelFor, type JobRow, type JobStage } from './stages'

/** What every stage screen in the workshop loop shares.
 *
 *  The six screens used to hold their progress in component state: pressing
 *  "Complete Check-In" showed a toast and navigated, and nothing anywhere
 *  recorded that the vehicle had been checked in. Reload and the job card was
 *  exactly where it started. That is the failure §60 names outright — a stage
 *  that appears to advance and did not persist — so `advance` is a request, and
 *  the screen only moves on once the server has said yes.
 *
 *  Four states, all of them the user's business: idle, saving, refused
 *  (permission, a rule, or segregation of duties) and failed (the network, or
 *  a build with no API behind it). None of them navigates.
 */
export type StageStatus = 'idle' | 'saving' | 'error'

export interface JobStageValue {
  /** The record the screen is acting on, once it has loaded. */
  job: JobRow | undefined
  loading: boolean
  loadError: string | null
  reload: () => void
  /** The stage the *server* says this card is at, as a rail label. */
  stageLabel: string
  status: StageStatus
  /** The server's reason for refusing, or a transport failure. */
  error: string | null
  /** The field the server attributed the refusal to (`error.field`), so a
   *  screen can put the message beside its input and offer the field's own
   *  recovery — the check-in screen opens the supervisor-override reason when
   *  this names `odometerKm` (CC-04, audit H3). Null when the refusal has no
   *  field, and always null while there is no error. */
  errorField: string | null
  /** True when the refusal is final — a role, a rule, a duty conflict. Retrying
   *  the same request with the same person will be refused again. */
  refused: boolean
  /** False when the screen was opened with no `?id=`: the card shown is only
   *  the first one, so nothing may be saved against it. */
  chosen: boolean
  /** The client's half of the permission check, for the move this card is
   *  actually due (`nextStageOf` its stage). The server re-checks; this only
   *  decides what the screen offers (§36).
   *
   *  Per target, because the grant differs per target: see `mayAdvanceTo`,
   *  whose grant this is, and the two conditions no grant can supply — a card
   *  named in the URL, and a build with a server behind it. */
  mayAdvance: boolean
  /** Whether this person's *role* may ask for one named move, by the same rule
   *  the server applies in `POST /jobs/:id/transition`. The grant alone: a
   *  screen that draws an action only for the roles that hold it, and relies on
   *  `mayAdvance` for whether it is live, asks this. */
  mayAdvanceTo: (to: JobStage | undefined) => boolean
  /** Requests the move. Resolves true only when the server persisted it. */
  advance: (
    to: JobStage,
    options?: { reason?: string; then?: string; odometer?: TransitionOdometer },
  ) => Promise<boolean>
  /** Clears a refusal so the user can change something and try again. */
  dismissError: () => void
}

/** Resolves the job card from `?id=`, and turns a stage move into a request.
 *
 *  `?id=` carries the business code the design shows (`A3F8B2C1`). Without one
 *  the first card is *shown*, so the screen still reads as it did in the
 *  prototypes, but `chosen` is false and nothing may be saved: a stage screen
 *  opened bare used to move whichever card happened to be first.
 *
 *  The card is fetched by that id (`GET /jobs/:id`, which resolves the code),
 *  not looked up in `useCollection('jobs')`: that is page 1 of 25, and a card
 *  past it was "not found" on every stage screen after a reload (DEF-002).
 *  The page-1 `jobs` list this hook used to expose had no consumer and is
 *  gone with it. */
export function useJobStage(): JobStageValue {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params] = useSearchParams()

  const requested = params.get('id')
  const jobs = useRecord('jobs', requested)
  const [status, setStatus] = useState<StageStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [errorField, setErrorField] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)

  const job = jobs.data as JobRow | undefined

  const advance = useCallback(
    async (to: JobStage, options: { reason?: string; then?: string; odometer?: TransitionOdometer } = {}) => {
      if (!job || !requested) return false
      setStatus('saving')
      setError(null)
      setErrorField(null)
      setRefused(false)
      try {
        await transitionJob(job._id ?? job.id, to, options.reason, options.odometer)
      } catch (cause) {
        setStatus('error')
        setRefused(isRefusal(cause))
        /* The server's own sentence, in the reader's language when it sent
         * both (the odometer rollback does, CC-04 / audit H3). */
        const message =
          cause instanceof RepositoryError && cause.messages
            ? rtl
              ? cause.messages.ar
              : cause.messages.en
            : transitionFailureMessage(cause, t('The stage could not be changed.'))
        setErrorField(cause instanceof RepositoryError ? (cause.field ?? null) : null)
        setError(message)
        toast.show({ title: t(railLabelFor(to)), description: message, error: true })
        return false
      }

      /* The server is the authority on what the record now says — stage,
       * status, version, who passed QC. Refetch rather than patch a guess in. */
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      /* A check-in reading moved the vehicle's own `mileageKm` too — the
       * "last reading" hint and the vehicle card must show the persisted
       * figure, not the one from before this save (audit H3). */
      if (options.odometer) {
        await client.invalidateQueries({ queryKey: queryKeys.all('vehicles') })
      }
      setStatus('idle')
      toast.show({ title: t(railLabelFor(to)), description: job.id })
      if (options.then) {
        navigate(`${options.then}?id=${encodeURIComponent(job.id)}`)
      }
      return true
    },
    [client, job, navigate, requested, rtl, t, toast]
  )

  /** The grant `POST /jobs/:id/transition` requires for one named move.
   *
   *  A mirror of the route's own branch, not a guess at it: the moves out of
   *  QC and to closed are *approvals* (`jobcards:a` — the QC inspector holds
   *  `a` without `e`), completing the check-in the front desk opened is the
   *  *intake* act (`jobcards:c`, P1-5), and every other move edits the work
   *  (`jobcards:e`).
   *
   *  The check-in carve-out is held to a card actually sitting at `checkin`,
   *  exactly as the route holds it (`before.stage !== 'checkin'` →
   *  `jobcards:e`): the stage graph also allows `estimate → inspection`,
   *  sending a priced quote back for another look, which is not intake.
   *
   *  One boolean per target because the grants differ per target. A single
   *  `e || a` — what this hook used to return — was wrong in both directions:
   *  it offered the QC inspector buttons for moves the server refuses, and it
   *  told the receptionist "your role does not hold edit on job cards" over a
   *  disabled «Complete Check-In», which is the one move that *is* theirs.
   *  The matrix gives `frontdesk` `vc` on `jobcards` and the server has
   *  accepted `c` for this move since P1-5; only the screen had not caught up,
   *  so a real receptionist could not complete a check-in at all. */
  const mayAdvanceTo = (to: JobStage | undefined): boolean => {
    if (!to) return false
    if (to === 'delivery' || to === 'closed') return can('jobcards', 'a')
    if (to === 'inspection' && job?.stage === 'checkin') {
      return can('jobcards', 'c') || can('jobcards', 'e')
    }
    return can('jobcards', 'e')
  }

  return {
    job,
    loading: jobs.isLoading,
    loadError: jobs.isError ? (jobs.error?.message ?? t("Couldn't load this")) : null,
    reload: () => jobs.refetch(),
    stageLabel: railLabelFor(job?.stage),
    status,
    error,
    errorField,
    refused,
    chosen: Boolean(requested),
    mayAdvance: mayAdvanceTo(nextStageOf(job?.stage)) && isLive && Boolean(requested),
    mayAdvanceTo,
    advance,
    dismissError: () => {
      setError(null)
      setErrorField(null)
      setRefused(false)
      setStatus('idle')
    },
  }
}
