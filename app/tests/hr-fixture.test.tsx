import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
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
 *  honest "connect the API" state naming the collection it needs, never a fake
 *  row and never a fabricated zero.
 */

describe('the honest fixture gap', () => {
  it('StaffDirectory names the employees collection and renders no table', () => {
    renderScreen(StaffDirectory, { role: 'hr' })
    expect(screen.getByText('No employees to show')).toBeInTheDocument()
    expect(screen.getByText('employees')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('PayrollManagement names the payrollRuns collection', () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(screen.getByText('No payroll runs to show')).toBeInTheDocument()
    expect(screen.getByText('payrollRuns')).toBeInTheDocument()
  })

  it('Timesheets names the timesheets collection', () => {
    renderScreen(Timesheets, { role: 'hr' })
    expect(screen.getByText('No timesheets to show')).toBeInTheDocument()
    expect(screen.getByText('timesheets')).toBeInTheDocument()
  })

  it('LeaveRequests names the leaveRequests collection', () => {
    renderScreen(LeaveRequests, { role: 'hr' })
    expect(screen.getByText('No leave requests to show')).toBeInTheDocument()
    expect(screen.getByText('leaveRequests')).toBeInTheDocument()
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
  it('Staff-Scheduling names the staffSchedules collection and shows no roster', () => {
    renderScreen(StaffScheduling, { role: 'hr' })
    expect(screen.getByText('Staff Scheduling')).toBeInTheDocument()
    expect(screen.getByText('No shifts to show')).toBeInTheDocument()
    expect(screen.getByText('staffSchedules')).toBeInTheDocument()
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
