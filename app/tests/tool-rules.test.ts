/** GL-10 — the tool register's pure rules, over fixed dates.
 *
 *  The late-return list and the service schedule are the two things in the
 *  register that are arithmetic rather than a row, and both are decided by the
 *  workshop's own calendar day. That makes them exactly the wrong thing to
 *  test through a clock: a suite that said `new Date()` would pass in Riyadh
 *  and fail in CI nine hours earlier. So the as-of date is an argument
 *  everywhere (`packages/contract/src/rules/tools.ts`), and this file pins the
 *  behaviour against fixed dates.
 *
 *  The server computes the same list from the same functions
 *  (`server/src/routes/workshop-tools.ts`, `GET /workshop-tools/late-returns`
 *  and `/maintenance-due`), so what is pinned here is what the API returns —
 *  `server/tests/workshop-tool-requests.test.ts` holds the HTTP end of it on a
 *  real database.
 */
import { describe, expect, it } from 'vitest'
import { rules } from '@contract'

const {
  TOOL_LATE_CRITICAL_DAYS,
  TOOL_MAINTENANCE_WINDOW_DAYS,
  addToolDays,
  countToolLoans,
  lateToolReturns,
  toolLateSeverity,
  toolLoanStanding,
  toolMaintenanceDueOn,
  toolMaintenanceReminders,
  toolMaintenanceStanding,
} = rules

type Loan = Parameters<typeof toolLoanStanding>[0]

const TODAY = '2026-03-15'

const loan = (over: Partial<Loan> & { code: string }): Loan => ({
  id: `id-${over.code}`,
  name: `Tool ${over.code}`,
  status: 'checked_out',
  holderTechnicianId: 'tech-1',
  holderTechnicianName: 'Saeed Al-Zahrani',
  expectedReturnOn: null,
  ...over,
})

/* ═══════════════════════════════════════════════ one loan, five standings */

describe('toolLoanStanding', () => {
  it('reads a tool that is in as not on loan, whatever date it carries', () => {
    expect(toolLoanStanding(loan({ code: 'TL-1', status: 'available', expectedReturnOn: '2026-01-01' }), TODAY)).toEqual({
      standing: 'not_on_loan',
      daysLate: 0,
    })
    expect(toolLoanStanding(loan({ code: 'TL-2', status: 'maintenance' }), TODAY).standing).toBe('not_on_loan')
    expect(toolLoanStanding(loan({ code: 'TL-3', status: 'retired' }), TODAY).standing).toBe('not_on_loan')
  })

  it('calls a loan with no promised date open-ended, never late', () => {
    expect(toolLoanStanding(loan({ code: 'TL-4', expectedReturnOn: null }), TODAY)).toEqual({
      standing: 'open_ended',
      daysLate: 0,
    })
  })

  it('separates due later, due today and late — the day it is due is not late yet', () => {
    expect(toolLoanStanding(loan({ code: 'TL-5', expectedReturnOn: '2026-03-16' }), TODAY)).toEqual({
      standing: 'due_later',
      daysLate: 0,
    })
    expect(toolLoanStanding(loan({ code: 'TL-6', expectedReturnOn: TODAY }), TODAY)).toEqual({
      standing: 'due_today',
      daysLate: 0,
    })
    expect(toolLoanStanding(loan({ code: 'TL-7', expectedReturnOn: '2026-03-14' }), TODAY)).toEqual({
      standing: 'late',
      daysLate: 1,
    })
  })

  it('counts days late across a month boundary and across a leap day', () => {
    expect(toolLoanStanding(loan({ code: 'TL-8', expectedReturnOn: '2026-02-26' }), '2026-03-03').daysLate).toBe(5)
    /* 2028 is a leap year: 28 Feb → 1 Mar is two days, not one. */
    expect(toolLoanStanding(loan({ code: 'TL-9', expectedReturnOn: '2028-02-28' }), '2028-03-01').daysLate).toBe(2)
  })
})

/* ═══════════════════════════════════════════════════════ the late list */

describe('lateToolReturns', () => {
  const loans = [
    loan({ code: 'TL-0003', expectedReturnOn: '2026-03-14' }), // 1 day late
    loan({ code: 'TL-0001', expectedReturnOn: '2026-03-01' }), // 14 days late
    loan({ code: 'TL-0002', expectedReturnOn: '2026-03-14' }), // 1 day late
    loan({ code: 'TL-0004', expectedReturnOn: null }), // open-ended
    loan({ code: 'TL-0005', expectedReturnOn: TODAY }), // due today
    loan({ code: 'TL-0006', expectedReturnOn: '2026-03-20' }), // due later
    loan({ code: 'TL-0007', status: 'available', expectedReturnOn: '2026-01-05' }), // in
  ]

  it('names only the overdue loans', () => {
    expect(lateToolReturns(loans, TODAY).map((r) => r.code)).toEqual(['TL-0001', 'TL-0002', 'TL-0003'])
  })

  it('sorts longest overdue first, then by code so equal lateness is stable', () => {
    const list = lateToolReturns(loans, TODAY)
    expect(list.map((r) => r.daysLate)).toEqual([14, 1, 1])
    expect(list.map((r) => r.code)).toEqual(['TL-0001', 'TL-0002', 'TL-0003'])
  })

  it('carries the holder and the promised date through, so the list can be chased', () => {
    const [worst] = lateToolReturns(loans, TODAY)
    expect(worst?.holderTechnicianName).toBe('Saeed Al-Zahrani')
    expect(worst?.expectedReturnOn).toBe('2026-03-01')
    expect(worst?.severity).toBe('critical')
  })

  it('is empty when nothing is overdue, and does not mutate its input', () => {
    const before = loans.map((l) => l.code)
    expect(lateToolReturns(loans, '2026-02-01')).toEqual([])
    expect(loans.map((l) => l.code)).toEqual(before)
  })

  it('escalates past the critical threshold and not before it', () => {
    expect(toolLateSeverity(1)).toBe('warning')
    expect(toolLateSeverity(TOOL_LATE_CRITICAL_DAYS)).toBe('warning')
    expect(toolLateSeverity(TOOL_LATE_CRITICAL_DAYS + 1)).toBe('critical')
  })
})

describe('countToolLoans', () => {
  it('counts every tool that is out once, and splits it by standing', () => {
    const counts = countToolLoans(
      [
        loan({ code: 'A', expectedReturnOn: '2026-03-10' }),
        loan({ code: 'B', expectedReturnOn: TODAY }),
        loan({ code: 'C', expectedReturnOn: '2026-03-30' }),
        loan({ code: 'D', expectedReturnOn: null }),
        loan({ code: 'E', status: 'available' }),
      ],
      TODAY,
    )
    expect(counts).toEqual({ onLoan: 4, late: 1, dueToday: 1, openEnded: 1 })
  })
})

/* ═══════════════════════════════════════════ the service schedule */

describe('toolMaintenanceDueOn', () => {
  it('adds the interval to the last service', () => {
    expect(toolMaintenanceDueOn('2026-03-15', 90)).toBe('2026-06-13')
    expect(toolMaintenanceDueOn('2026-12-20', 30)).toBe('2027-01-19')
    expect(addToolDays('2026-03-15', 90)).toBe('2026-06-13')
  })

  it('has no answer without both a service and an interval', () => {
    expect(toolMaintenanceDueOn(null, 90)).toBeNull()
    expect(toolMaintenanceDueOn('2026-03-15', null)).toBeNull()
    expect(toolMaintenanceDueOn('2026-03-15', 0)).toBeNull()
  })
})

describe('toolMaintenanceStanding', () => {
  it('calls a tool with no interval not tracked — which is not "up to date"', () => {
    expect(
      toolMaintenanceStanding({ maintenanceIntervalDays: null, lastServicedOn: null, maintenanceDue: null }, TODAY),
    ).toEqual({ standing: 'not_tracked', dueOn: null, daysLeft: null })
  })

  it('calls a tool on a schedule that has never been serviced never_serviced', () => {
    expect(
      toolMaintenanceStanding({ maintenanceIntervalDays: 30, lastServicedOn: null, maintenanceDue: null }, TODAY),
    ).toEqual({ standing: 'never_serviced', dueOn: null, daysLeft: null })
  })

  it('reads overdue, due soon and scheduled against the window', () => {
    const at = (due: string) =>
      toolMaintenanceStanding({ maintenanceIntervalDays: 30, lastServicedOn: '2026-01-01', maintenanceDue: due }, TODAY)
    expect(at('2026-03-10')).toEqual({ standing: 'overdue', dueOn: '2026-03-10', daysLeft: -5 })
    expect(at(TODAY).standing).toBe('due_soon')
    expect(at(addToolDays(TODAY, TOOL_MAINTENANCE_WINDOW_DAYS)).standing).toBe('due_soon')
    expect(at(addToolDays(TODAY, TOOL_MAINTENANCE_WINDOW_DAYS + 1)).standing).toBe('scheduled')
  })

  it('trusts the stored due date over the interval arithmetic', () => {
    /* A calibration house booked the visit for a date the interval does not
     * land on. The booking is the schedule; the arithmetic is not. */
    const booked = toolMaintenanceStanding(
      { maintenanceIntervalDays: 365, lastServicedOn: '2026-01-01', maintenanceDue: '2026-03-20' },
      TODAY,
    )
    expect(booked).toEqual({ standing: 'due_soon', dueOn: '2026-03-20', daysLeft: 5 })
  })

  it('derives the due date when none is stored', () => {
    expect(
      toolMaintenanceStanding({ maintenanceIntervalDays: 30, lastServicedOn: '2026-03-01', maintenanceDue: null }, TODAY),
    ).toEqual({ standing: 'due_soon', dueOn: '2026-03-31', daysLeft: 16 })
  })
})

describe('toolMaintenanceReminders', () => {
  const tool = (code: string, over: Partial<Parameters<typeof toolMaintenanceReminders>[0][number]> = {}) => ({
    id: `id-${code}`,
    code,
    name: `Tool ${code}`,
    status: 'available',
    maintenanceIntervalDays: 30,
    lastServicedOn: '2026-01-01',
    maintenanceDue: '2026-01-31',
    ...over,
  })

  it('orders overdue, then never serviced, then falling due — and drops the rest', () => {
    const reminders = toolMaintenanceReminders(
      [
        tool('TL-0010', { maintenanceDue: addToolDays(TODAY, 10) }), // due soon
        tool('TL-0011', { maintenanceDue: '2026-02-01' }), // overdue by 42
        tool('TL-0012', { lastServicedOn: null, maintenanceDue: null }), // never serviced
        tool('TL-0013', { maintenanceDue: '2026-03-01' }), // overdue by 14
        tool('TL-0014', { maintenanceIntervalDays: null, maintenanceDue: null }), // not tracked
        tool('TL-0015', { maintenanceDue: addToolDays(TODAY, 120) }), // scheduled, outside window
      ],
      TODAY,
    )
    expect(reminders.map((r) => r.toolCode)).toEqual(['TL-0011', 'TL-0013', 'TL-0012', 'TL-0010'])
    expect(reminders.map((r) => r.standing)).toEqual(['overdue', 'overdue', 'never_serviced', 'due_soon'])
    expect(reminders.map((r) => r.severity)).toEqual(['critical', 'critical', 'critical', 'warning'])
  })

  it('never reminds about a retired tool — it is not in service', () => {
    const reminders = toolMaintenanceReminders([tool('TL-0020', { status: 'retired', maintenanceDue: '2026-01-01' })], TODAY)
    expect(reminders).toEqual([])
  })
})
