import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  RepositoryError,
  timeClockApi,
  type TimeClockCurrent,
  type TimeClockPunchInput,
} from '@/data/repository'
import { JOB_TIMER_KEY } from '@/data/running-timer'
import {
  capturePunchLocation,
  requestPunchBiometric,
  PunchEvidenceError,
  type PunchLocationFix,
} from '@/lib/punchAttendance'
import { TIME_CLOCK_KEYS, type PunchAction } from './time-clock-parts'

/** The punch, with its attendance evidence (CC-05 · W5a + W5b + T23).
 *
 *  Both clock screens — `TechnicianAppClock` (phone) and
 *  `TechnicianPortalTimeClock` (desk) — punch through this hook so the rule is
 *  enforced identically on both, and so `time-clock-parts.tsx` stays
 *  presentational.
 *
 *  ─── Why the fence is decided on the server ─────────────────────────────
 *
 *  This hook never learns the garage's centre or radius, so it cannot know
 *  whether a fix is inside before it asks. That is deliberate: publishing the
 *  fence to the device would both leak the garage's geometry and invite a
 *  client that decides its own verdict. Instead the first attempt is sent
 *  without a reason, and a punch that landed outside comes back 422 naming
 *  `outsideReason`. No row is created by that refusal — the route evaluates
 *  attendance before it inserts — so the retry is a first punch, not a second.
 *
 *  The retry reuses the **same coordinate fix**, which is the honest thing to
 *  record: the technician is being asked to explain the position already read,
 *  and taking a fresh reading could quietly record a different place than the
 *  one that triggered the question. The biometric assertion is *not* reused —
 *  a WebAuthn challenge is single-use, so the device verifies again.
 *
 *  Break start and end carry no evidence. The rule is about where a shift
 *  begins and ends; a break is movement inside a shift already accounted for.
 */

/** A punch waiting on the reason the technician must give for being outside
 *  the fence, holding the fix the server already judged. */
export interface OutsidePunchPrompt {
  action: Extract<PunchAction, 'in' | 'out'>
  fix: PunchLocationFix | undefined
}

const needsEvidence = (action: PunchAction): action is 'in' | 'out' =>
  action === 'in' || action === 'out'

/** True when the server refused this punch only for want of a reason. */
function isOutsideRefusal(error: unknown): boolean {
  return error instanceof RepositoryError && error.field === 'outsideReason'
}

export function usePunch(current: TimeClockCurrent | undefined) {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [outside, setOutside] = useState<OutsidePunchPrompt | null>(null)

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: TIME_CLOCK_KEYS.all })
    void queryClient.invalidateQueries({ queryKey: ['timeClockEntries'] })
    /* A clock-out stops the job timer on the server, and logs its time. */
    void queryClient.invalidateQueries({ queryKey: JOB_TIMER_KEY })
    void queryClient.invalidateQueries({ queryKey: ['job-work-lines'] })
  }, [queryClient])

  /** Gathers what this garage demands. Throws `PunchEvidenceError` when the
   *  device cannot supply it, before anything is sent. */
  const gather = useCallback(
    async (fix?: PunchLocationFix): Promise<TimeClockPunchInput> => {
      const rules = current?.attendance
      const input: TimeClockPunchInput = {}
      if (rules?.requireLocation) {
        input.location = fix ?? (await capturePunchLocation())
      }
      if (rules?.requireBiometric) {
        const challenge = await timeClockApi!.punchChallenge()
        input.biometric = await requestPunchBiometric(challenge)
      }
      return input
    },
    [current?.attendance],
  )

  const send = useCallback(
    async (action: PunchAction, input: TimeClockPunchInput) => {
      switch (action) {
        case 'in':
          return timeClockApi!.clockIn(input)
        case 'out':
          return timeClockApi!.clockOut(input)
        case 'break':
          return timeClockApi!.startBreak()
        default:
          return timeClockApi!.endBreak()
      }
    },
    [],
  )

  const punch = useCallback(
    async (action: PunchAction) => {
      setBusy(true)
      setError(null)
      let fix: PunchLocationFix | undefined
      try {
        const input = needsEvidence(action) ? await gather() : {}
        fix = input.location
        await send(action, input)
        refresh()
      } catch (failure) {
        if (needsEvidence(action) && isOutsideRefusal(failure)) {
          /* Not a failure to report — a question to ask. */
          setOutside({ action, fix })
        } else {
          setError(failure)
        }
      } finally {
        setBusy(false)
      }
    },
    [gather, refresh, send],
  )

  /** Re-sends the punch with the technician's reason. An outside punch is
   *  recorded as `pending`, awaiting a supervisor — it is not thrown away. */
  const confirmOutside = useCallback(
    async (reason: string) => {
      const pending = outside
      if (!pending) return
      setBusy(true)
      setError(null)
      try {
        const input = await gather(pending.fix)
        await send(pending.action, { ...input, outsideReason: reason })
        setOutside(null)
        refresh()
      } catch (failure) {
        setError(failure)
      } finally {
        setBusy(false)
      }
    },
    [outside, gather, refresh, send],
  )

  const cancelOutside = useCallback(() => {
    setOutside(null)
    setError(null)
  }, [])

  return {
    punch: (action: PunchAction) => void punch(action),
    busy,
    error,
    outside,
    confirmOutside: (reason: string) => void confirmOutside(reason),
    cancelOutside,
    /** Lets a screen render the device-side reason distinctly from a server's. */
    evidenceReason: error instanceof PunchEvidenceError ? error.reason : null,
  }
}
