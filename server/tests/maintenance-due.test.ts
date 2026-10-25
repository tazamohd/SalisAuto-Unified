/** The next-due calculation (MM-03) — pure, no database.
 *
 *  Proves the km rule, the date rule, "whichever first", the boundary (exactly
 *  at the due point is `due`, not `ok`), the warning windows, missing data
 *  (`unknown`, never `ok`), snooze (hides the reminder, not the fact), and the
 *  once-per-rung reminder rule. Dates are fixed strings, so nothing here
 *  depends on the day the suite runs. */
import { describe, expect, it } from 'vitest'
import {
  addDaysIso,
  maintenanceNeedsReminder,
  maintenanceNextDue,
  maintenanceShouldRemind,
  maintenanceTemplateCreate,
  type MaintenanceInput,
} from '@salis/contract'

const base: MaintenanceInput = {
  intervalKm: 10_000,
  intervalDays: null,
  lastServiceKm: 50_000,
  lastServiceAt: '2026-01-10',
  currentKm: 52_000,
  today: '2026-06-01',
}

describe('km rule', () => {
  it('computes the due odometer and the distance left', () => {
    const next = maintenanceNextDue(base)
    expect(next.dueKm).toBe(60_000)
    expect(next.kmRemaining).toBe(8_000)
    expect(next.status).toBe('ok')
    expect(next.basis).toBe('km')
    expect(next.dueDate).toBeNull()
  })

  it('is due_soon inside the 1,000 km window, inclusive of its edge', () => {
    expect(maintenanceNextDue({ ...base, currentKm: 59_000 }).status).toBe('due_soon')
    expect(maintenanceNextDue({ ...base, currentKm: 58_999 }).status).toBe('ok')
  })

  it('is due exactly at the due odometer and overdue one km past it', () => {
    expect(maintenanceNextDue({ ...base, currentKm: 60_000 }).status).toBe('due')
    const over = maintenanceNextDue({ ...base, currentKm: 60_001 })
    expect(over.status).toBe('overdue')
    expect(over.kmRemaining).toBe(-1)
  })
})

describe('date rule', () => {
  const dated: MaintenanceInput = { ...base, intervalKm: null, intervalDays: 180 }

  it('adds the interval to the last service date', () => {
    const next = maintenanceNextDue(dated)
    expect(next.dueDate).toBe('2026-07-09')
    expect(next.daysRemaining).toBe(38)
    expect(next.status).toBe('ok')
    expect(next.basis).toBe('date')
    expect(next.dueKm).toBeNull()
  })

  it('crosses a year boundary by calendar day', () => {
    expect(addDaysIso('2026-12-20', 30)).toBe('2027-01-19')
    expect(maintenanceNextDue({ ...dated, lastServiceAt: '2026-12-20', intervalDays: 30, today: '2027-01-19' }).status).toBe('due')
  })

  it('is due_soon within 14 days, due on the day, overdue the day after', () => {
    expect(maintenanceNextDue({ ...dated, today: '2026-06-25' }).status).toBe('due_soon') // 14 left
    expect(maintenanceNextDue({ ...dated, today: '2026-06-24' }).status).toBe('ok') // 15 left
    expect(maintenanceNextDue({ ...dated, today: '2026-07-09' }).status).toBe('due')
    const over = maintenanceNextDue({ ...dated, today: '2026-07-10' })
    expect(over.status).toBe('overdue')
    expect(over.daysRemaining).toBe(-1)
  })
})

describe('whichever comes first', () => {
  const both: MaintenanceInput = { ...base, intervalDays: 180 }

  it('is decided by km when the odometer gets there first', () => {
    const next = maintenanceNextDue({ ...both, currentKm: 61_000 })
    expect(next.status).toBe('overdue')
    expect(next.basis).toBe('km')
  })

  it('is decided by date when the calendar gets there first', () => {
    const next = maintenanceNextDue({ ...both, today: '2026-07-20' })
    expect(next.status).toBe('overdue')
    expect(next.basis).toBe('date')
  })

  it('keeps both due points in the answer', () => {
    const next = maintenanceNextDue(both)
    expect(next.dueKm).toBe(60_000)
    expect(next.dueDate).toBe('2026-07-09')
  })
})

describe('missing data is unknown, never ok', () => {
  it('has no km rule without an odometer reading', () => {
    expect(maintenanceNextDue({ ...base, currentKm: null }).status).toBe('unknown')
  })

  it('has no km rule without a last service odometer', () => {
    const next = maintenanceNextDue({ ...base, lastServiceKm: null })
    expect(next.status).toBe('unknown')
    expect(next.dueKm).toBeNull()
  })

  it('falls back to the date rule when the km rule cannot be evaluated', () => {
    const next = maintenanceNextDue({ ...base, currentKm: null, intervalDays: 180 })
    expect(next.basis).toBe('date')
    expect(next.status).toBe('ok')
  })

  it('has no date rule without a last service date', () => {
    const next = maintenanceNextDue({ ...base, intervalKm: null, intervalDays: 180, lastServiceAt: null })
    expect(next.status).toBe('unknown')
    expect(next.basis).toBeNull()
  })
})

describe('snooze', () => {
  const overdue = { ...base, currentKm: 65_000 }

  it('holds the reminder through the snooze date without changing the status', () => {
    const next = maintenanceNextDue({ ...overdue, snoozedUntil: '2026-06-01' })
    expect(next.status).toBe('overdue')
    expect(next.snoozed).toBe(true)
    expect(maintenanceNeedsReminder(next)).toBe(false)
  })

  it('lets the reminder through once the snooze date has passed', () => {
    const next = maintenanceNextDue({ ...overdue, snoozedUntil: '2026-05-31' })
    expect(next.snoozed).toBe(false)
    expect(maintenanceNeedsReminder(next)).toBe(true)
  })
})

describe('reminder rungs', () => {
  it('reminds at due, then once more at overdue, never twice for the same rung', () => {
    expect(maintenanceShouldRemind('due', null)).toBe(true)
    expect(maintenanceShouldRemind('due', 'due')).toBe(false)
    expect(maintenanceShouldRemind('overdue', 'due')).toBe(true)
    expect(maintenanceShouldRemind('overdue', 'overdue')).toBe(false)
  })

  it('does not remind below the due point, and does not step back down', () => {
    expect(maintenanceShouldRemind('ok', null)).toBe(false)
    expect(maintenanceShouldRemind('due_soon', null)).toBe(false)
    expect(maintenanceShouldRemind('unknown', null)).toBe(false)
    expect(maintenanceShouldRemind('due', 'overdue')).toBe(false)
  })
})

describe('template validation', () => {
  it('requires at least one interval', () => {
    expect(maintenanceTemplateCreate.safeParse({ name: 'Oil change' }).success).toBe(false)
    expect(maintenanceTemplateCreate.safeParse({ name: 'Oil change', intervalKm: 10_000 }).success).toBe(true)
    expect(maintenanceTemplateCreate.safeParse({ name: 'Oil change', intervalDays: 180 }).success).toBe(true)
  })

  it('refuses a zero interval and an unknown vehicle type', () => {
    expect(maintenanceTemplateCreate.safeParse({ name: 'x', intervalKm: 0 }).success).toBe(false)
    expect(maintenanceTemplateCreate.safeParse({ name: 'x', intervalKm: 5000, vehicleType: 'tank' }).success).toBe(false)
  })
})
