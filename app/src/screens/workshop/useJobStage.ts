import { useCallback, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useRecord } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { isRefusal, transitionFailureMessage, transitionJob } from './api'
import { railLabelFor, type JobRow, type JobStage } from './stages'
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
  /** False when the screen was opened with no `?id=`: the card shown is only
   *  the first one, so nothing may be saved against it. */
  chosen: boolean
  /** The client's half of the permission check. The server re-checks; this only
   *  decides what the screen offers (§36). */
  mayAdvance: boolean
  /** Requests the move. Resolves true only when the server persisted it. */
  advance: (to: JobStage, options?: StageAdvanceOptions) => Promise<boolean>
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
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params] = useSearchParams()

  const requested = params.get('id')
  const jobs = useRecord('jobs', requested)
  const [status, setStatus] = useState<StageStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)

  const job = jobs.data as JobRow | undefined

  const advance = useCallback(
    async (to: JobStage, options: StageAdvanceOptions = {}) => {
      if (!job || !requested) return false
      setStatus('saving')
      setError(null)
      setRefused(false)
      try {
        await transitionJob(job._id ?? job.id, to, options.reason, options.intake)
      } catch (cause) {
        setStatus('error')
        setRefused(isRefusal(cause))
        const message = transitionFailureMessage(cause, t('The stage could not be changed.'))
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
      if (options.then) {
        navigate(`${options.then}?id=${encodeURIComponent(job.id)}`)
      }
      return true
    },
    [client, job, navigate, requested, t, toast]
  )

  return {
    job,
    loading: jobs.isLoading,
    loadError: jobs.isError ? (jobs.error?.message ?? t("Couldn't load this")) : null,
    reload: () => jobs.refetch(),
    stageLabel: railLabelFor(job?.stage),
    status,
    error,
    refused,
    // `POST /jobs/:id/transition` takes `jobcards:e`, or `a` for the moves out
    // of QC and to closed — the QC inspector holds `a` without `e`. Screens
    // that edit the card check `e` themselves; the server re-checks each move.
    chosen: Boolean(requested),
    mayAdvance: (can('jobcards', 'e') || can('jobcards', 'a')) && isLive && Boolean(requested),
    advance,
    dismissError: () => {
      setError(null)
      setRefused(false)
      setStatus('idle')
    },
  }
}
