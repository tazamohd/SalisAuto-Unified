import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen, arabic } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { canScreen } from '@/data/rbac'
import { SCREEN_MODULE } from '@/data/generated/rbac'

/** HR Reports (2.2.2) - the reports HR owns, which it had none of (audit
 *  RH4: a role holding reports:v found a library of finance reports and
 *  nothing of its own).
 *
 *  Every figure on the screen is the server's: the headcount is the employees
 *  collection's own page.total - the count over every row, not over the page
 *  on screen - the payroll figures are the run row's own totals (frozen for a
 *  posted run, the lines' sums for a draft), and the recorded time comes from
 *  the server's own aggregate. */

const rows = vi.hoisted(
  () => ({ employees: [], payrollRuns: [] }) as Record<string, Record<string, unknown>[]>,
)

const flags = vi.hoisted(() => ({ headcountError: false }))

const summary = vi.hoisted(() => ({
  rankedBy: 'minutes',
  approvedStatus: 'approved',
  staff: [{ employeeId: 'E1', name: 'Yousef Al-Otaibi', title: 'Advisor', daysRecorded: 3, minutes: 450, approvedDays: 2 }],
  counted: {
    activeEmployees: 2,
    employeesWithRecordedTime: 1,
    daysRecorded: 3,
    minutes: 750,
    minutesNotShown: 0,
  },
  utilisationTracked: false,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    hrReports: {
      async timesheetSummary() {
        return summary
      },
    },
  }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    /* The headcount read: the server's own total for the rows that match. */
    usePagedCollection: (key: string, query: { filter?: Record<string, unknown> } = {}) => {
      if (flags.headcountError) {
        return {
          data: undefined,
          isLoading: false,
          isError: true,
          error: new Error('Server unavailable'),
          refetch: () => undefined,
        }
      }
      const all = rows[key] ?? []
      const filter = query.filter ?? {}
      const matched = all.filter((row) => Object.entries(filter).every(([field, value]) => row[field] === value))
      return {
        data: {
          rows: matched,
          page: { page: 1, pageSize: 1, total: matched.length, totalPages: 1 },
        },
        isLoading: false,
        isError: false,
        error: null,
        refetch: () => undefined,
      }
    },
    /* The runs read whole: a report of the runs is not a page of them. */
    useWholeCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { HRReports } = await import('@/screens/hr/HRReports')

function employee(id: string, status: string) {
  return { _id: id, employeeNumber: id, name: `Employee ${id}`, status }
}

function run(over: Record<string, unknown> = {}) {
  return {
    _id: '01RUN0001',
    period: '2026-07',
    status: 'posted',
    grossPay: '40,000.00 SAR',
    grossPayHalalas: 4_000_000,
    allowances: null,
    allowancesHalalas: null,
    deductions: null,
    deductionsHalalas: null,
    netPay: '38,750.00 SAR',
    netPayHalalas: 3_875_000,
    postedAt: '2026-07-31T12:00:00.000Z',
    ...over,
  }
}

beforeEach(() => {
  flags.headcountError = false
  rows.employees = [
    employee('E1', 'active'),
    employee('E2', 'active'),
    employee('E3', 'on_leave'),
    employee('E4', 'terminated'),
  ]
  rows.payrollRuns = [run()]
})

describe('HR Reports', () => {
  it('counts the headcount from the server, over every row', () => {
    renderScreen(HRReports, { role: 'hr' })

    expect(within(screen.getByRole('group', { name: 'Headcount' })).getByText('4')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Active' })).getByText('2')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'On leave' })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Terminated' })).getByText('1')).toBeInTheDocument()
  })

  it('shows the payroll runs with the totals the server froze on them', () => {
    renderScreen(HRReports, { role: 'hr' })

    expect(screen.getByText('2026-07')).toBeInTheDocument()
    expect(screen.getByText('40,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('38,750.00 SAR')).toBeInTheDocument()
  })

  it('shows a hidden pay figure as hidden, never as a zero', () => {
    rows.payrollRuns = [run({ netPay: null, netPayHalalas: null })]
    renderScreen(HRReports, { role: 'hr' })

    expect(screen.getByText('40,000.00 SAR')).toBeInTheDocument()
    expect(screen.queryByText('0.00 SAR')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Salary hidden for your role')).toBeInTheDocument()
  })

  it('shows the recorded time the server totalled', async () => {
    renderScreen(HRReports, { role: 'hr' })

    /* The recorded time is the server's own aggregate, so it arrives with the
       read - the tiles are drawn once the answer is in. */
    const staff = await screen.findByRole('group', { name: 'Active Staff' })
    expect(within(staff).getByText('2')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'With Recorded Time' })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Days Recorded' })).getByText('3')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Hours Recorded' })).getByText('12.5')).toBeInTheDocument()
  })

  it('shows a draft run with the totals the server summed from its lines', () => {
    rows.payrollRuns = [
      run({
        _id: '01RUN0002',
        period: '2027-01',
        status: 'draft',
        grossPay: '4,000.00 SAR',
        grossPayHalalas: 400_000,
        netPay: '4,000.00 SAR',
        netPayHalalas: 400_000,
        postedAt: null,
      }),
    ]
    renderScreen(HRReports, { role: 'hr' })

    expect(screen.getAllByText('4,000.00 SAR')).toHaveLength(2)
  })

  it('shows the empty state when no payroll run exists yet', () => {
    rows.payrollRuns = []
    renderScreen(HRReports, { role: 'hr' })

    expect(screen.getByText('No payroll runs yet')).toBeInTheDocument()
    expect(screen.getByText('A payroll run appears here once the month is drafted.')).toBeInTheDocument()
  })

  it('shows the error state with a retry when the headcount read fails', () => {
    flags.headcountError = true
    renderScreen(HRReports, { role: 'hr' })

    expect(screen.getByTestId('state-error')).toBeInTheDocument()
    expect(screen.getByText('Server unavailable')).toBeInTheDocument()
  })
})

describe('HR Reports access and hidden pay', () => {
  it('opens for the roles that hold hr:v and is refused to the rest', () => {
    expect(SCREEN_MODULE['HRReports']).toBe('hr')
    expect(canScreen('HRReports', 'hr')).toBe(true)
    expect(canScreen('HRReports', 'owner')).toBe(true)
    expect(canScreen('HRReports', 'manager')).toBe(true)
    expect(canScreen('HRReports', 'accountant')).toBe(true)
    for (const role of ['advisor', 'technician', 'qc', 'frontdesk', 'parts', 'callcenter'] as const) {
      expect(canScreen('HRReports', role), role).toBe(false)
    }
  })

  it('hides pay from a role the salary rule hides it from, never showing zero', () => {
    rows.payrollRuns = [run({ grossPay: null, grossPayHalalas: null, netPay: null, netPayHalalas: null })]
    renderScreen(HRReports, { role: 'manager' })

    expect(screen.queryByText('0.00 SAR')).not.toBeInTheDocument()
    expect(screen.getAllByLabelText('Salary hidden for your role')).toHaveLength(2)
  })
})

describe('HR Reports on a phone in Arabic', () => {
  it('draws the headcount tiles two-up, the runs as cards and the Arabic labels', async () => {
    setViewportWidth(390)
    renderScreen(HRReports, { role: 'hr', language: 'ar' })

    expect(document.documentElement.dir).toBe('rtl')
    expect(document.querySelector('h1')?.textContent ?? '').toContain(arabic('HR Reports'))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(await screen.findByText(arabic('Payroll runs'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Gross'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Net pay'))).toBeInTheDocument()
    const grid = document.querySelector('section.grid-cols-2')
    expect(grid?.getAttribute('aria-label')).toBe(arabic('Headcount'))
    expect(within(grid as HTMLElement).getByRole('group', { name: arabic('Headcount') })).toHaveTextContent('4')
    expect(screen.getByText('2026-07')).toBeInTheDocument()
  })
})
