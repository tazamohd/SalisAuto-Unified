import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { HRPayroll } from '@/screens/hr/HRPayroll'
import { StaffDirectory } from '@/screens/hr/StaffDirectory'
import { PayrollManagement } from '@/screens/hr/PayrollManagement'
import { Timesheets } from '@/screens/hr/Timesheets'
import { LeaveRequests } from '@/screens/hr/LeaveRequests'
import { StaffScheduling } from '@/screens/hr/StaffScheduling'
import { StaffPerformanceReview } from '@/screens/hr/StaffPerformanceReview'

/** The HR screens on the fixture build (no VITE_API_URL, so `isLive` is false).
 *
 *  Every HR accessor is empty — an employee, a payroll line or a leave decision
 *  is a server record over a live tenant, and a mock that invented one would be
 *  the fake-completion this project gates against. Each screen meets that with an
 *  honest state, never a fake row and never a fabricated zero. The ported
 *  boards (Staff, PayrollPrep, LeaveRequests, ShiftRoster) say it as a headed
 *  `NotAvailable` region in plain words and no longer print the collection's
 *  identifier to the user; the feature-map screens still name it.
 */

/** The ported boards' stand-in: a `NotAvailable` region under its heading,
 *  saying plainly that it is not available, naming no internal collection and
 *  no API. */
function expectNotAvailable(title: string, level: 2 | 3, collection: string) {
  const region = screen.getByRole('group', { name: `${title} · Not available yet` })
  expect(within(region).getByRole('heading', { level, name: title })).toBeInTheDocument()
  expect(within(region).getByText('Not available yet')).toBeInTheDocument()
  expect(within(region).getByText(/which this build is not connected to\.$/)).toBeInTheDocument()
  expect(screen.queryByText(collection)).not.toBeInTheDocument()
  expect(screen.queryByText(/\bAPI\b/)).not.toBeInTheDocument()
}

describe('the honest fixture gap', () => {
  it('StaffDirectory keeps its Team heading, says the employees are not available, and renders no table', () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    expect(screen.getByRole('heading', { level: 2, name: 'Team' })).toBeInTheDocument()
    expectNotAvailable('Employees', 3, 'employees')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('PayrollManagement keeps its runs heading and says the runs are not available', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(screen.getByRole('heading', { level: 2, name: 'Payroll runs' })).toBeInTheDocument()
    expectNotAvailable('Runs', 3, 'payrollRuns')
    // The commission rules, the board's second section, say the same.
    expect(screen.getByRole('group', { name: 'Rules · Not available yet' })).toBeInTheDocument()
    expect(screen.queryByText('commissions/rules')).not.toBeInTheDocument()
  })

  it('Timesheets names the timesheets collection', () => {
    renderScreen(Timesheets, { role: 'hr' })
    expect(screen.getByText('No timesheets to show')).toBeInTheDocument()
    expect(screen.getByText('timesheets')).toBeInTheDocument()
  })

  it('LeaveRequests keeps its heading and says the requests are not available', () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    expect(screen.getByRole('heading', { level: 2, name: 'Leave Requests' })).toBeInTheDocument()
    expectNotAvailable('Requests', 3, 'leaveRequests')
  })

  it('HRPayroll names all three source collections and still links onward', () => {
    renderScreen(HRPayroll, { role: 'hr' })
    expect(screen.getByText('Nothing to summarise yet')).toBeInTheDocument()
    expect(screen.getByText('employees · payrollRuns · leaveRequests')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Staff Directory/ })).toHaveAttribute('href', '/staff-directory')
  })
})

describe('Staff Scheduling and Performance Review on the fixture build (BLK-013 pack U)', () => {
  // Both screens are wired now — `staffSchedules`, `performanceReviews` and
  // `performanceCriteria` are served by the API. With no API they still refuse
  // to invent a roster or a rating: each names its collection and renders no
  // table and no row.
  it('Staff-Scheduling says the roster is not available and shows no roster', () => {
    renderScreen(StaffScheduling, { role: 'hr' })
    expect(screen.getByRole('heading', { level: 1, name: 'Shift rota' })).toBeInTheDocument()
    expectNotAvailable('Roster', 2, 'staffSchedules')
    // The board is pixel-designed (ShiftRoster.dc.html): no feature-map note.
    expect(screen.queryByText(/feature-map spec/)).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Publish/ })).not.toBeInTheDocument()
  })

  it('Staff-Performance-Review names the performanceReviews collection and shows no rating', () => {
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('Staff Performance Review')).toBeInTheDocument()
    expect(screen.getByText('No reviews to show')).toBeInTheDocument()
    expect(screen.getByText('performanceReviews')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })
})
