import { describe, expect, it } from 'vitest'
import { jobDeletable } from '@/screens/workshop/job-delete'

/** MVP fix list item 8: Delete is not offered on a card past QC. */
describe('jobDeletable', () => {
  it('offers Delete while the job is in the workshop', () => {
    expect(jobDeletable({ stage: 'checkin', st: 'pending' })).toBe(true)
    expect(jobDeletable({ stage: 'repair', st: 'in_progress' })).toBe(true)
    expect(jobDeletable({ stage: 'qc', st: 'in_progress' })).toBe(true)
  })

  it('hides Delete from delivery onwards', () => {
    expect(jobDeletable({ stage: 'delivery', st: 'completed' })).toBe(false)
    expect(jobDeletable({ stage: 'invoiced', st: 'completed' })).toBe(false)
    expect(jobDeletable({ stage: 'closed', st: 'delivered' })).toBe(false)
  })

  it('hides Delete on a delivered board status even without a stage', () => {
    expect(jobDeletable({ st: 'delivered' })).toBe(false)
  })
})
