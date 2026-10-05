import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Pack AA BI screens (BLK-013 wave 2): Business Intelligence, its Dashboard,
 *  Business Heatmaps, Profit Analysis, the KPI Dashboard, Customer LTV Analysis
 *  and Technician Performance.
 *
 *  Both paths per screen: with no API the endpoint is named and no money is
 *  shown; live, the server's figures are displayed, a missing configuration
 *  value is named with its decision id rather than assumed, and nothing is
 *  re-summed in the browser. */

const live = vi.hoisted(() => ({
  bi: null as Record<string, unknown> | null,
  hr: null as Record<string, unknown> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get biReports() {
      return live.bi
    },
    get hrReports() {
      return live.hr
    },
  }
})

const period = {
  from: null,
  to: null,
  basis: 'all',
  year: null,
  fiscalYearStartMonth: null,
  fiscalYearDecision: 'D-001',
  currentYear: 2026,
}

const overview = {
  period,
  ledger: { revenueHalalas: 2000_00, expenseHalalas: 1200_00, netIncomeHalalas: 800_00 },
  invoices: { count: 12, invoicedHalalas: 45_000_00, paidHalalas: 40_000_00, outstandingHalalas: 5_000_00 },
  jobs: { opened: 9, byStatus: [{ status: 'in_progress', count: 4 }, { status: 'completed', count: 5 }] },
  customers: { total: 30, addedInPeriod: 3 },
  appointments: { scheduledInPeriod: 7 },
  monthly: [
    { month: '2026-05', revenueHalalas: 2000_00, expenseHalalas: 500_00, netIncomeHalalas: 1500_00, invoiceCount: 2, invoicedHalalas: 4_600_00, jobsOpened: 3 },
    { month: '2026-08', revenueHalalas: 0, expenseHalalas: 700_00, netIncomeHalalas: -700_00, invoiceCount: 0, invoicedHalalas: 0, jobsOpened: 6 },
  ],
  byBranch: [{ branchId: 'b1', branchName: 'Riyadh Main', revenueHalalas: 2000_00, expenseHalalas: 1200_00, netIncomeHalalas: 800_00 }],
  completionDatesTracked: false,
}

function biApi() {
  return {
    overview: vi.fn(async () => overview),
    profit: vi.fn(async () => ({
      period,
      revenueHalalas: 2000_00,
      expenseHalalas: 1200_00,
      netIncomeHalalas: 800_00,
      marginBps: 4000,
      accounts: [
        { code: '4000', name: 'Service Revenue', type: 'Revenue', amountHalalas: 2000_00, shareOfRevenueBps: 10000 },
        { code: '5000', name: 'Cost of Services', type: 'Expense', amountHalalas: 700_00, shareOfRevenueBps: 3500 },
      ],
      byMonth: overview.monthly,
      byBranch: overview.byBranch,
    })),
    heatmap: vi.fn(async () => ({
      period,
      timeZone: 'UTC',
      timeZoneConfigured: false,
      timeZoneDecision: 'D-016',
      weekdayHour: {
        jobsOpened: [{ weekday: 0, hour: 9, count: 7 }],
        invoicesRaised: [],
      },
      branchMonth: {
        jobsOpened: [{ branchId: 'b1', branchName: 'Riyadh Main', month: '2026-08', count: 7 }],
        invoicesRaised: [],
      },
    })),
    kpis: vi.fn(async () => ({
      month: '2026-05',
      period: { from: '2026-05-01', to: '2026-05-31' },
      kpis: [
        { key: 'revenue', unit: 'halalas', actual: 2000_00, parts: {}, settingKey: 'kpi.monthlyRevenueTargetHalalas', decision: 'D-010', target: 5000_00, targetConfigured: true },
        { key: 'jobsOpened', unit: 'count', actual: 3, parts: {}, settingKey: 'kpi.monthlyJobsOpenedTarget', decision: 'D-011', target: null, targetConfigured: false },
        { key: 'averageInvoice', unit: 'halalas', actual: null, parts: {}, settingKey: 'kpi.averageInvoiceTargetHalalas', decision: 'D-012', target: null, targetConfigured: false },
      ],
    })),
    customerValue: vi.fn(async () => ({
      period,
      ltvModelled: false,
      lapse: { days: null, configured: false, decision: 'D-017', cutoff: null },
      counted: {
        customers: 11,
        invoicedHalalas: 45_000_00,
        repeatCustomers: 4,
        topDecileCustomers: 2,
        topDecileInvoicedHalalas: 20_000_00,
        lapsing: null,
      },
      rows: [
        {
          customerId: 'c1',
          name: 'Ahmed Al-Rashid',
          invoiceCount: 3,
          invoicedHalalas: 12_000_00,
          paidHalalas: 12_000_00,
          jobCards: 2,
          firstInvoiceOn: '2026-01-10',
          lastInvoiceOn: '2026-07-21',
          lastInvoiceEverOn: '2026-07-21',
          lapsing: null,
        },
      ],
      rowLimit: 100,
    })),
  }
}

beforeEach(() => {
  live.bi = null
  live.hr = null
})

describe('fixture build: every BI screen names its endpoint and shows no money', () => {
  const cases: [string, string, string][] = [
    ['BusinessIntelligence', '@/screens/bi/BusinessIntelligence', 'GET /bi/reports/overview'],
    ['BusinessIntelligenceDashboard', '@/screens/bi/BusinessIntelligenceDashboard', 'GET /bi/reports/overview'],
    ['BusinessHeatmaps', '@/screens/bi/BusinessHeatmaps', 'GET /bi/reports/heatmap'],
    ['ProfitAnalysis', '@/screens/bi/ProfitAnalysis', 'GET /bi/reports/profit'],
    ['KPIDashboard', '@/screens/bi/KPIDashboard', 'GET /bi/reports/kpis'],
    ['CustomerLtvAnalysis', '@/screens/crm/CustomerLtvAnalysis', 'GET /crm/reports/customer-value'],
    ['TechnicianPerformance', '@/screens/hr/TechnicianPerformance', 'GET /reports/technician-leaderboard'],
  ]
  for (const [name, path, endpoint] of cases) {
    it(name, async () => {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container } = renderWithProviders(<Screen />, { role: 'owner' })
      expect(await screen.findByText('Connect the API')).toBeInTheDocument()
      expect(screen.getByText(endpoint)).toBeInTheDocument()
      expect(container.textContent).not.toMatch(/SAR/)
    })
  }
})

describe('live BI screens', () => {
  it('Business Intelligence shows the ledger and invoicing figures and says completions are not dated', async () => {
    live.bi = biApi()
    const { BusinessIntelligence } = await import('@/screens/bi/BusinessIntelligence')
    renderWithProviders(<BusinessIntelligence />, { role: 'owner' })
    expect(await screen.findByText('SAR 45,000.00')).toBeInTheDocument()
    expect(screen.getAllByText('SAR 800.00').length).toBeGreaterThan(0)
    expect(screen.getByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.getByText('Why there is no jobs-completed figure')).toBeInTheDocument()
  })

  it('the BI Dashboard lists only months with activity', async () => {
    live.bi = biApi()
    const { BusinessIntelligenceDashboard } = await import('@/screens/bi/BusinessIntelligenceDashboard')
    const { container } = renderWithProviders(<BusinessIntelligenceDashboard />, { role: 'owner' })
    expect((await screen.findAllByText('2026-05')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('2026-08').length).toBeGreaterThan(0)
    expect(container.textContent).not.toContain('2026-06')
  })

  it('Business Heatmaps says the grid is UTC and names D-016 while unset', async () => {
    live.bi = biApi()
    const { BusinessHeatmaps } = await import('@/screens/bi/BusinessHeatmaps')
    renderWithProviders(<BusinessHeatmaps />, { role: 'owner' })
    expect(await screen.findByText('Drawn in UTC: no reporting time zone is configured')).toBeInTheDocument()
    expect(screen.getByText('(D-016)')).toBeInTheDocument()
    expect(screen.getAllByText('7').length).toBeGreaterThan(0)
  })

  it('Profit Analysis shows the server margin and shares', async () => {
    live.bi = biApi()
    const { ProfitAnalysis } = await import('@/screens/bi/ProfitAnalysis')
    renderWithProviders(<ProfitAnalysis />, { role: 'owner' })
    expect(await screen.findByText('40.0%')).toBeInTheDocument()
    expect(screen.getByText('35.0%')).toBeInTheDocument()
    expect(screen.getByText('Cost of Services')).toBeInTheDocument()
  })

  it('the KPI Dashboard shows a configured target, and names the decision for the rest', async () => {
    live.bi = biApi()
    const { KPIDashboard } = await import('@/screens/bi/KPIDashboard')
    renderWithProviders(<KPIDashboard />, { role: 'owner' })
    expect(await screen.findByText('SAR 5,000.00')).toBeInTheDocument()
    expect(screen.getAllByText('Target not configured').length).toBe(2)
    expect(screen.getByText('(D-011)')).toBeInTheDocument()
    expect(screen.getByText('D-011, D-012')).toBeInTheDocument()
    /* An average over no invoices is a dash, not SAR 0.00. */
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('Customer LTV Analysis calls the figure value to date and labels nobody lapsing without D-017', async () => {
    live.bi = biApi()
    const { CustomerLtvAnalysis } = await import('@/screens/crm/CustomerLtvAnalysis')
    renderWithProviders(<CustomerLtvAnalysis />, { role: 'owner' })
    expect(await screen.findByText('Value to date, not a forecast')).toBeInTheDocument()
    expect(screen.getByText('Lapsing customers are not identified')).toBeInTheDocument()
    expect(screen.getByText('(D-017)')).toBeInTheDocument()
    expect(screen.getByText('SAR 20,000.00')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
  })

  it('Technician Performance divides the server counts at display and shows no efficiency', async () => {
    live.hr = {
      technicianLeaderboard: vi.fn(async () => ({
        rankedBy: 'jobsCompleted',
        completedStatuses: ['completed', 'delivered'],
        excludedInvoiceStatuses: ['draft', 'cancelled'],
        counted: { technicians: 2, jobCards: 10, assignedJobCards: 8, completedJobCards: 6, ratedJobCards: 3, invoices: 4 },
        rows: [
          {
            technicianId: 't1',
            name: 'Saeed Al-Zahrani',
            specialty: 'Engine',
            jobsAssigned: 4,
            jobsCompleted: 3,
            invoiceCount: 2,
            invoicedHalalas: 3_000_00,
            ratedJobs: 2,
            avgRatingTenths: 45,
          },
        ],
      })),
      timesheetSummary: vi.fn(),
    }
    const { TechnicianPerformance } = await import('@/screens/hr/TechnicianPerformance')
    renderWithProviders(<TechnicianPerformance />, { role: 'owner' })
    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
    expect(screen.getAllByText('75%').length).toBe(2)
    expect(screen.getByText('SAR 1,500.00')).toBeInTheDocument()
    expect(screen.getByText('Why there is no efficiency figure')).toBeInTheDocument()
  })
})
