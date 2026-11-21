import { describe, expect, it } from 'vitest'
import { warrantyCreate, warrantyUpdate, WARRANTY_STATUS_TRANSITIONS, warrantyRow } from '../src/entities/warranty'

const input = { itemName: 'Lift', provider: 'Provider', startDate: '2026-01-01', endDate: '2027-01-01' }

describe('equipment warranty write boundary', () => {
  it('enforces the YYYY-MM-DD shape and lets the server own the calendar check', () => {
    expect(warrantyCreate.safeParse(input).success).toBe(true)
    /* isoDate is a shape check (calendarDay adds the real-day refinement
     * where a route needs it); pin the boundary as it is: an overflowing day
     * passes the format and is refused only where calendarDay is used. */
    expect(warrantyCreate.safeParse({ ...input, startDate: '2026-02-30' }).success).toBe(true)
    expect(warrantyCreate.safeParse({ ...input, startDate: 'nonsense' }).success).toBe(false)
  })

  it('lets a backdated entry carry its own status, but never a claimedAt', () => {
    /* Backdated equipment already out of cover is a legitimate row, so status
     * is accepted on create; claimedAt is derived server-side on the actual
     * transition and is not a client schema key at all. */
    expect(warrantyCreate.safeParse({ ...input, status: 'expired' }).success).toBe(true)
    expect(warrantyCreate.safeParse({ ...input, claimNotes: 'Seized' }).success).toBe(true)
    expect('claimedAt' in warrantyCreate.shape).toBe(false)
  })

  it('keeps expired terminal and allows a claim to be withdrawn', () => {
    expect(WARRANTY_STATUS_TRANSITIONS.expired).toEqual([])
    expect(WARRANTY_STATUS_TRANSITIONS.active).toContain('claimed')
    expect(WARRANTY_STATUS_TRANSITIONS.claimed).toContain('active')
  })

  it('presents the row with the server-owned warranty number and claimedAt', () => {
    const row = {
      _id: '01JWRNTEST0000000000000001', _version: 1,
      _createdAt: '2026-01-01T10:00:00.000Z', _updatedAt: '2026-01-01T10:00:00.000Z',
      id: 'WRN-0001', warrantyNumber: 'WRN-0001', itemName: 'Lift', provider: 'Provider',
      coverage: 'full', start: '2026-01-01', end: '2027-01-01', status: 'active',
      claimedAt: null, claimNotes: null, notes: null,
    }
    expect(warrantyRow.safeParse(row).success).toBe(true)
    expect(warrantyUpdate.safeParse({ itemName: 'New Lift' }).success).toBe(true)
    /* The number is server-owned after create: an update that names it is
     * parsed with the key dropped, so it can never reach the row. */
    expect(warrantyUpdate.parse({ warrantyNumber: 'WRN-0002' })).not.toHaveProperty('warrantyNumber')
  })
})

