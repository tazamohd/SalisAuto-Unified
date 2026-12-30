import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useRecord } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { bilingualReason } from '@/lib/refusal-text'
import { isRefusal, transitionFailureMessage, transitionJob } from './api'
import { nextStageOf, railLabelFor, type JobRow, type JobStage } from './stages'
import type { JobCheckInIntake } from '@contract'

/** What a stage move may carry beside its destination. */
export interface StageAdvanceOptions {
  /** The transition's free-text reason, kept on the audit row. */
  reason?: string
  /** Where to go once the server has persisted the move. */
  then?: string
  /** The check-in's structured fields — read by the server on
   *  `checkin → inspection` alone, stored on the card with the move. */
  intake?: JobCheckInIntake
  /** The reason the move goes ahead with records missing (`jobcards:d`). */
  exception?: string
  /** Called with the server's refusal, for the screen that has a field to offer
   *  in answer to it (a lower odometer reading). The message is shown anyway. */
  onRefused?: (cause: unknown) => void
}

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
  /** True when the refusal is final — a role, a rule, a duty conflict. Retrying
   *  the same request with the same person will be refused again. */
  refused: boolean
  /** False when the screen was opened with no `?id=`: there is no card, or in
   *  the demo build only the first one for reference, so nothing may be saved. */
  chosen: boolean
  /** There is a card to act on and a server to act against: `?id=` was given
   *  and this build has an API behind it. Role-independent - the half of the
   *  old single gate that every action on every stage screen shares. */
  ready: boolean
  /** The client's half of the permission check, for the move this card is
   *  actually due (`nextStageOf` its stage), `ready` included. The server
   *  re-checks; this only decides what the screen offers (§36).
   *
   *  Only for an action whose target *is* that move. Every other action
   *  asks `mayAdvanceTo` for its own target: the grants differ per target, so
   *  gating one action on another's permission is wrong in whichever direction
   *  the two happen to differ. */
  mayAdvance: boolean
  /** Whether this person's *role* may ask for one named move, by the same rule
   *  the server applies in `POST /jobs/:id/transition`. The grant alone: a
   *  screen that draws an action only for the roles that hold it, and relies on
   *  `ready` for whether it is live, asks this. */
  mayAdvanceTo: (to: JobStage | undefined) => boolean
  /** Requests the move. Resolves true only when the server persisted it. */
  advance: (to: JobStage, options?: StageAdvanceOptions) => Promise<boolean>
  /** Clears a refusal so the user can change something and try again. */
  dismissError: () => void
}

/** Resolves the job card from `?id=`, and turns a stage move into a request.
 *
 *  `?id=` carries the business code the design shows (`A3F8B2C1`). Without one
 *  there is no card: a stage screen opened bare used to act on whichever card
 *  happened to be first (API-043). `ChosenJob` offers the cards to pick from.
 *  Only the demo build, which has no server to save to, still shows its first
 *  card for reference, with `chosen` false.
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
  const jobs = useRecord('jobs', requested, { orFirst: !isLive })
  const [status, setStatus] = useState<StageStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)
  /* A move that finishes after the user opened another card must not pull them
   * off it. */
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const job = jobs.data as JobRow | undefined

  const advance = useCallback(
    async (to: JobStage, options: StageAdvanceOptions = {}) => {
      if (!job || !requested) return false
      setStatus('saving')
      setError(null)
      setRefused(false)
      try {
        await transitionJob(job._id ?? job.id, to, options.reason, options.intake, ...(options.exception ? [options.exception] : []))
      } catch (cause) {
        setStatus('error')
        setRefused(isRefusal(cause))
        options.onRefused?.(cause)
        const message = bilingualReason(cause, rtl) ?? t(transitionFailureMessage(cause, 'The stage could not be changed.'))
        setError(message)
        toast.show({ title: t(railLabelFor(to)), description: message, error: true })
        return false
      }

      /* The server is the authority on what the record now says — stage,
       * status, version, who passed QC, and the intake a check-in just stored.
       * Refetch rather than patch a guess in. The vehicle's mileage moved with
       * the same request, so the vehicle the card links to is refetched too. */
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      if (job.vehicleId) await client.invalidateQueries({ queryKey: queryKeys.entity('vehicles', job.vehicleId) })
      setStatus('idle')
      toast.show({ title: t(railLabelFor(to)), description: job.id })
      if (options.then && mounted.current) {
        navigate(`${options.then}?id=${encodeURIComponent(job.id)}`)
      }
      return true
    },
    [client, job, navigate, requested, rtl, t, toast]
  )

  /* A card named in the URL and a build with a server behind it: the two
   * conditions no grant can supply, which every action on every stage screen
   * shares. Separate from the grants so that an action can be gated on its own
   * target without losing them. */
  const ready = isLive && Boolean(requested)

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
    /* A cancelled card moves nowhere, for anyone. */
    if (!to || job?.st === 'cancelled') return false
    if (to === 'delivery' || to === 'closed') return can('jobcards', 'a')
    if (to === 'inspection' && job?.stage === 'checkin') {
      return can('jobcards', 'c') || can('jobcards', 'e')
    }
    /* Failing QC is the gate's other outcome, and the route takes `a` for it
     * the same way it does for passing: `qc -> repair` only, since `estimate
     * -> repair` is the work starting rather than a judgement on it. The qc
     * role holds `va`, so without this the inspector could pass a car and not
     * fail one, and the screen would be right to disable the button. */
    if (to === 'repair' && job?.stage === 'qc') {
      return can('jobcards', 'a') || can('jobcards', 'e')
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
    refused,
    chosen: Boolean(requested),
    ready,
    mayAdvance: mayAdvanceTo(nextStageOf(job?.stage)) && ready,
    mayAdvanceTo,
    advance,
    dismissError: () => {
      setError(null)
      setRefused(false)
      setStatus('idle')
    },
  }
}
