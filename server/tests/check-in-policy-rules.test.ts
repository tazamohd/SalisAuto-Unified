/** CC-09 (N24): the per-garage check-in policy, as the pure rule both halves
 *  of the system judge it by.
 *
 *  `checkCheckInPolicy` is the decision the `checkin → inspection` transition
 *  enforces (`routes/workshop.ts`) and the check-in screen previews. It is in
 *  the contract and takes facts rather than a transaction, so these cases run
 *  without a database and pin the four flags' meanings exactly once; the
 *  database half — reading the flags, counting the walkaround media, measuring
 *  the lateness — is `check-in-policy.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import {
  LATE_ARRIVAL_GRACE_MINUTES,
  checkCheckInPolicy,
  type CheckInFacts,
  type CheckInPolicyFlags,
} from '@salis/contract/rules'

const OFF: CheckInPolicyFlags = {
  requirePhoto: false,
  conditionLog: false,
  addOnSuggestions: false,
  lateArrivalApproval: false,
}

/** A walk-in with nothing recorded yet, received by someone who may edit job
 *  cards but not approve them. */
const BARE: CheckInFacts = {
  conditionLogged: false,
  walkaroundPhotos: 0,
  minutesLate: null,
  actorMayApprove: false,
}

describe('a garage with no policy set — checkCheckInPolicy', () => {
  it('lets the vehicle through with nothing recorded', () => {
    expect(checkCheckInPolicy(OFF, BARE)).toBeNull()
  })
})

describe('workshop.checkInRequirePhoto', () => {
  it('blocks a check-in with no walkaround photo', () => {
    const failure = checkCheckInPolicy({ ...OFF, requirePhoto: true }, BARE)
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.field).toBe('photo')
    expect(failure?.message).toContain('walkaround photo')
  })

  it('is still not satisfied by a condition log without a capture', () => {
    expect(
      checkCheckInPolicy({ ...OFF, requirePhoto: true }, { ...BARE, conditionLogged: true }),
    ).not.toBeNull()
  })

  it('passes on the first photo', () => {
    expect(
      checkCheckInPolicy(
        { ...OFF, requirePhoto: true },
        { ...BARE, conditionLogged: true, walkaroundPhotos: 1 },
      ),
    ).toBeNull()
  })
})

describe('workshop.checkInConditionLog', () => {
  it('blocks a check-in with no walkaround recorded', () => {
    const failure = checkCheckInPolicy({ ...OFF, conditionLog: true }, BARE)
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.field).toBe('conditionLog')
  })

  /* The two flags are separate switches, and this is the difference: a garage
   * that wants the condition written down but leaves photography to the
   * receiver's judgement gets exactly that. */
  it('is satisfied by the record alone, with no photo', () => {
    expect(
      checkCheckInPolicy({ ...OFF, conditionLog: true }, { ...BARE, conditionLogged: true }),
    ).toBeNull()
  })

  it('reports the missing record before the missing photo when both are required', () => {
    const failure = checkCheckInPolicy({ ...OFF, conditionLog: true, requirePhoto: true }, BARE)
    expect(failure?.field).toBe('conditionLog')
  })
})

describe('workshop.checkInLateArrivalApproval', () => {
  const late = LATE_ARRIVAL_GRACE_MINUTES + 1

  it('blocks a late arrival received by someone who cannot approve', () => {
    const failure = checkCheckInPolicy(
      { ...OFF, lateArrivalApproval: true },
      { ...BARE, minutesLate: late },
    )
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.field).toBe('lateArrivalApproval')
    expect(failure?.message).toContain(`${late} minutes`)
  })

  it('lets an approver through', () => {
    expect(
      checkCheckInPolicy(
        { ...OFF, lateArrivalApproval: true },
        { ...BARE, minutesLate: late, actorMayApprove: true },
      ),
    ).toBeNull()
  })

  it('leaves arrivals inside the grace alone, early or a little late', () => {
    for (const minutesLate of [-30, 0, LATE_ARRIVAL_GRACE_MINUTES]) {
      expect(
        checkCheckInPolicy({ ...OFF, lateArrivalApproval: true }, { ...BARE, minutesLate }),
        String(minutesLate),
      ).toBeNull()
    }
  })

  /* A walk-in has no booked time, so it cannot be late and the flag has
   * nothing to say about it. */
  it('leaves a job with no booking alone', () => {
    expect(
      checkCheckInPolicy({ ...OFF, lateArrivalApproval: true }, { ...BARE, minutesLate: null }),
    ).toBeNull()
  })
})

describe('workshop.checkInAddOnSuggestions', () => {
  /* The one flag that is not a gate. It decides whether the check-in screen
   * offers the shop's standard add-ons; a receiver who offers them and is told
   * no has done what the garage asked, so blocking the vehicle on it would be
   * a rule the owner was never asked for. */
  it('never blocks the transition on its own', () => {
    expect(checkCheckInPolicy({ ...OFF, addOnSuggestions: true }, BARE)).toBeNull()
  })

  it('does not change what the other flags decide', () => {
    const withOffer = checkCheckInPolicy(
      { ...OFF, addOnSuggestions: true, requirePhoto: true },
      BARE,
    )
    const without = checkCheckInPolicy({ ...OFF, requirePhoto: true }, BARE)
    expect(withOffer).toEqual(without)
  })
})
