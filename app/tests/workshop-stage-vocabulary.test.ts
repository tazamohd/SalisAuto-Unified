/** The stage vocabulary mirror must stay in step with the contract.
 *
 *  `stages.ts` mirrors `packages/contract`'s `jobStage` "deliberately and in
 *  one file" — the app has no runtime dependency on the package, so nothing
 *  structural stops the two lists from drifting: a stage added to the contract
 *  machine would silently never appear on the app's rail. The test runner has
 *  an `@contract` alias (see vitest.config.ts), so the mirror is checked
 *  against the real enum, not a second copy of it.
 */
import { describe, expect, it } from 'vitest'
import { jobStage } from '@contract'
import { JOB_STAGES, isJobStage, railIndexFor, railLabelFor } from '@/screens/workshop/stages'

describe('workshop stage vocabulary mirror', () => {
  it('JOB_STAGES spells exactly the contract jobStage enum, in contract order', () => {
    expect([...JOB_STAGES]).toEqual([...jobStage.options])
  })

  it('walks the rail forward: contract order never moves a stage backwards', () => {
    // Eight stages over six steps: the first six climb the rail one step at a
    // time, and the paperwork stages (`invoiced`, `closed`) share Delivery's
    // position rather than inventing a seventh dot. A mirror that dropped or
    // reordered a stage would break this walk.
    const indices = jobStage.options.map((stage) => railIndexFor(stage))
    expect(indices).toEqual([...indices].sort((a, b) => a - b))
    expect(railIndexFor('invoiced')).toBe(railIndexFor('delivery'))
    expect(railIndexFor('closed')).toBe(railIndexFor('delivery'))
  })

  it('isJobStage accepts precisely the contract stages', () => {
    for (const stage of jobStage.options) expect(isJobStage(stage)).toBe(true)
    expect(isJobStage('check_in')).toBe(false)
    expect(isJobStage('in_progress')).toBe(false)
  })
})
