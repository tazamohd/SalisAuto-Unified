import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ProductivityTracker } from '@/screens/hr/ProductivityTracker'

/** Productivity (BLK-013). Previously an honest GAP state; `timesheets` is real
 *  and the totals come from `GET /hr/reports/timesheet-summary` (§A10).
 *
 *  The second case is the §A10 pin: the mocked endpoint reports hours that no
 *  arithmetic over the visible rows would produce, so a screen that ever starts
 *  summing its own rows fails it. */

const live = vi.hoisted(() => ({
  api: null as { timesheetSummary: () => Promise<unknown> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get hrReports() {
      return live.api
    },
  }
})

const summary = (over: Record<string, unknown> = {}) => ({
  rankedBy: 'minutes',
  approvedStatus: 'approved',
  staff: [
    { employeeId: 'e1', name: 'Ahmed Al-Rashid', title: 'Senior Technician', daysRecorded: 3, minutes: 1530, approvedDays: 3 },
    { employeeId: 'e2', name: 'Fatima Al-Zahrani', title: null, daysRecorded: 1, minutes: 480, approvedDays: 0 },
    { employeeId: 'e3', name: 'Idle Employee', title: 'Advisor', daysRecorded: 0, minutes: 0, approvedDays: 0 },
  ],
  counted: {
    activeEmployees: 3,
    employeesWithRecordedTime: 2,
    daysRecorded: 4,
    minutes: 2010,
    minutesNotShown: 0,
  },
  utilisationTracked: false,
  ...over,
})

beforeEach(() => {
  live.api = null
})

describe('ProductivityTracker', () => {
  it('fixture build: names the missing aggregate rather than inventing totals', async () => {
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    const { container } = renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    expect(await screen.findByText('Recorded time is totalled by the server')).toBeInTheDocument()
    expect(screen.getByText('hr/reports/timesheet-summary')).toBeInTheDocument()
    expect(container.textContent).not.toContain('Hours Recorded')
  })

  it('live build: shows the server hours, and derives them from minutes at the boundary', async () => {
    live.api = { timesheetSummary: async () => summary() }
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    /* 1530 minutes is 25.5 hours; 2010 is 33.5. Neither is obtainable by
     * counting rows, so this fails if the screen ever sums locally. */
    expect(await screen.findByText('25.5')).toBeInTheDocument()
    expect(screen.getByText('33.5')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
  })

  it('live build: an employee with no recorded time is listed at zero, not omitted', async () => {
    live.api = { timesheetSummary: async () => summary() }
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    expect(await screen.findByText('Idle Employee')).toBeInTheDocument()
    expect(screen.getByText('0.0')).toBeInTheDocument()
  })

  it('live build: says utilisation is not tracked rather than showing an efficiency of zero', async () => {
    live.api = { timesheetSummary: async () => summary() }
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    const { container } = renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    expect(
      await screen.findByText(
        'No efficiency or utilisation figure is shown: no timesheet entry references a job, so billable time against recorded time is not measured anywhere.',
      ),
    ).toBeInTheDocument()
    for (const gone of ['Efficiency', 'Utilisation', '0%']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('live build: explains time recorded against staff who are no longer active', async () => {
    live.api = {
      timesheetSummary: async () =>
        summary({
          counted: {
            activeEmployees: 3,
            employeesWithRecordedTime: 2,
            daysRecorded: 5,
            minutes: 2610,
            minutesNotShown: 600,
          },
        }),
    }
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    expect(
      await screen.findByText(
        /Some recorded time belongs to staff who are no longer active/,
      ),
    ).toBeInTheDocument()
    /* 600 minutes, stated as the 10.0 hours it is. */
    expect(screen.getByText('10.0')).toBeInTheDocument()
  })

  it('live build: a null job title renders an em dash, not a blank cell', async () => {
    live.api = { timesheetSummary: async () => summary() }
    const { ProductivityTracker } = await import('@/screens/hr/ProductivityTracker')
    renderWithProviders(<ProductivityTracker />, { role: 'owner' })

    expect(await screen.findByText('Fatima Al-Zahrani')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})
