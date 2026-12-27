import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { expectNoServerGap, expectServerGap } from '../helpers/server-gap'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { TechnicianPerformance } from '@/screens/hr/TechnicianPerformance'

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
    revenueByService: vi.fn(async () => ({
      period,
      basis: {
        invoices: 'paid' as const,
        datedBy: 'invoices.issued_at',
        excludedStatuses: ['draft', 'pending_clearance', 'rejected', 'cancelled'],
        categorySource: 'canned_jobs.category',
        attribution:
          'A line is counted in a category when its description matches a canned-job bundle line belonging to exactly one category in this organization. Every other line is Uncategorised.',
      },
      byCategory: [
        { category: 'maintenance', lines: 3, invoices: 2, netHalalas: 2000_00, paidHalalas: 1800_00, shareOfNetBps: 6667, shareOfPaidBps: 6000 },
        { category: 'brakes', lines: 1, invoices: 1, netHalalas: 1000_00, paidHalalas: 1200_00, shareOfNetBps: 3333, shareOfPaidBps: 4000 },
        { category: 'uncategorised', lines: 1, invoices: 1, netHalalas: 0, paidHalalas: 0, shareOfNetBps: 0, shareOfPaidBps: 0 },
      ],
      uncategorised: { lines: 1, netHalalas: 0, paidHalalas: 0 },
      reconciliation: {
        invoices: 2,
        lines: 5,
        invoiceSubtotalHalalas: 3000_00,
        lineNetHalalas: 3000_00,
        categoryNetHalalas: 3000_00,
        netRoundingHalalas: 0,
        invoicePaidHalalas: 3000_00,
        categoryPaidHalalas: 3000_00,
        paidRoundingHalalas: 0,
      },
    })),
    firstVisitConversion: vi.fn(async () => ({
      period,
      definition: {
        visit: 'A visit is a job card — the record of a workshop visit. An invoice is a billing document and is not used here.',
        firstVisit:
          "A customer's first visit is their earliest recorded job card, read as a UTC calendar date. The cohort of a period is the customers whose first visit falls inside it.",
        converted:
          'A customer counts as converted when a further job card — one opened strictly after the first — was opened within the return window below.',
        datedBy: 'job_cards.created_at (UTC calendar date)',
        byMonth: 'By month of first visit, so a later return never revises an earlier month.',
      },
      returnWindow: { days: null, configured: false, decision: 'D-018', settingKey: 'crm.firstVisitReturnDays' },
      counts: {
        firstVisits: 4,
        converted: null,
        returnedEver: 2,
        conversionRateBps: null,
        returnedEverRateBps: 5000,
      },
      byMonth: [
        { month: '2026-05', firstVisits: 3, converted: null, returnedEver: 2, conversionRateBps: null, returnedEverRateBps: 6667 },
        { month: '2026-08', firstVisits: 1, converted: null, returnedEver: 0, conversionRateBps: null, returnedEverRateBps: 0 },
      ],
      monthlyReconciles: true,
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
    ['KPIDashboard', '@/screens/bi/KPIDashboard', 'GET /bi/reports/kpis'],
    ['CustomerLtvAnalysis', '@/screens/crm/CustomerLtvAnalysis', 'GET /crm/reports/customer-value'],
    ['TechnicianPerformance', '@/screens/hr/TechnicianPerformance', 'GET /reports/technician-leaderboard'],
  ]
  for (const [name, path, endpoint] of cases) {
    it(name, async () => {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container } = renderWithProviders(<Screen />, { role: 'owner' })
      expect(await screen.findByRole('group', { name: / · Not available yet$/ })).toBeInTheDocument()
      expectServerGap(endpoint)
      expect(container.textContent).not.toMatch(/SAR/)
    })
  }
})

describe('fixture build: Profit Analysis (the ProfitLoss board)', () => {
  it('keeps the income-statement region, says it is not available in plain words, and shows no money', async () => {
    const { ProfitAnalysis } = await import('@/screens/bi/ProfitAnalysis')
    const { container } = renderWithProviders(<ProfitAnalysis />, { role: 'owner' })
    const region = await screen.findByRole('group', { name: 'Income statement · Not available yet' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Income statement' })).toBeInTheDocument()
    expect(within(region).getByText(/which this build is not connected to\.$/)).toBeInTheDocument()
    expect(screen.queryByText('Connect the API')).not.toBeInTheDocument()
    expectNoServerGap()
    expect(screen.queryByText('GET /bi/reports/profit')).not.toBeInTheDocument()
    expect(container.textContent).not.toMatch(/SAR/)
  })
})

describe('live BI screens', () => {
  it('Business Intelligence shows the ledger and invoicing figures and says completions are not dated', async () => {
    live.bi = biApi()
    const { BusinessIntelligence } = await import('@/screens/bi/BusinessIntelligence')
    renderWithProviders(<BusinessIntelligence />, { role: 'owner' })
    expect(await screen.findByText('45,000.00 SAR')).toBeInTheDocument()
    expect(screen.getAllByText('800.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.getByText('Why there is no jobs-completed figure')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Net invoiced/ })).toBeNull()
  })

  it('Business Intelligence shows the period’s notes and cash, and is not quiet when only cash moved', async () => {
    const none = { count: 0, invoicedHalalas: 0, paidHalalas: 0, outstandingHalalas: 0 }
    live.bi = {
      ...biApi(),
      overview: vi.fn(async () => ({
        ...overview,
        ledger: { revenueHalalas: 0, expenseHalalas: 0, netIncomeHalalas: 0 },
        invoices: {
          ...none,
          creditNoteCount: 1,
          creditNoteHalalas: 115_00,
          debitNoteCount: 0,
          debitNoteHalalas: 0,
          netInvoicedHalalas: -115_00,
          receivedHalalas: 60_00,
          refundedHalalas: 10_00,
          collectedHalalas: 50_00,
        },
        jobs: { opened: 0, byStatus: [] },
        customers: { total: 30, addedInPeriod: 0 },
        appointments: { scheduledInPeriod: 0 },
        monthly: [],
        byBranch: [],
      })),
    } as never
    const { BusinessIntelligence } = await import('@/screens/bi/BusinessIntelligence')
    renderWithProviders(<BusinessIntelligence />, { role: 'owner' })
    expect(await screen.findByText('50.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('115.00 SAR')).toBeInTheDocument()
    expect(screen.queryByText('No activity in this period')).toBeNull()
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
    // Once as an income-statement line and once in the share-of-revenue table.
    expect(screen.getAllByText('Cost of Services').length).toBeGreaterThan(0)
    // The board's two sections, filled from the report and not from a sum:
    // the key-figures row and the income statement with the server's totals.
    expect(screen.getByRole('region', { name: 'Key figures' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Income statement/ })).toBeInTheDocument()
    expect(screen.getByText('Total revenue')).toBeInTheDocument()
    // Once as a key figure, once as the statement's last line.
    expect(screen.getAllByText('Net profit')).toHaveLength(2)
  })

  it('the KPI Dashboard shows a configured target, and names the decision for the rest', async () => {
    live.bi = biApi()
    const { KPIDashboard } = await import('@/screens/bi/KPIDashboard')
    renderWithProviders(<KPIDashboard />, { role: 'owner' })
    expect(await screen.findByText('5,000.00 SAR')).toBeInTheDocument()
    expect(screen.getAllByText('Target not configured').length).toBe(2)
    expect(screen.getByText('(D-011)')).toBeInTheDocument()
    expect(screen.getByText('D-011, D-012')).toBeInTheDocument()
    /* An average over no invoices is a dash, not 0.00 SAR. */
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('Customer LTV Analysis calls the figure value to date and labels nobody lapsing without D-017', async () => {
    live.bi = biApi()
    const { CustomerLtvAnalysis } = await import('@/screens/crm/CustomerLtvAnalysis')
    renderWithProviders(<CustomerLtvAnalysis />, { role: 'owner' })
    expect(await screen.findByText('Value to date, not a forecast')).toBeInTheDocument()
    expect(screen.getByText('Lapsing customers are not identified')).toBeInTheDocument()
    expect(screen.getByText('(D-017)')).toBeInTheDocument()
    expect(screen.getByText('20,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
  })

  it('Technician Performance divides the server counts at display and shows no efficiency', async () => {    live.hr = {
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
    expect(screen.getByText('1,500.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Why there is no efficiency figure')).toBeInTheDocument()
  })

  /* ------------------------------------------------------ MM-13: the three
   * additions — revenue by service type, first-visit conversion, and the
   * Live/Demo badge the dashboards carry. */
  it('Profit Analysis shows revenue by service type beside the invoices it reconciles to', async () => {
    live.bi = biApi()
    const { ProfitAnalysis } = await import('@/screens/bi/ProfitAnalysis')
    renderWithProviders(<ProfitAnalysis />, { role: 'owner' })
    expect((await screen.findAllByText('Revenue by service type')).length).toBeGreaterThan(0)
    expect(screen.getByText('maintenance')).toBeInTheDocument()
    expect(screen.getByText('brakes')).toBeInTheDocument()
    /* The bucket the server leaves uncategorised is labelled by the screen,
     * so an Arabic reader is not left reading an English word. */
    expect(screen.getByText('Uncategorised')).toBeInTheDocument()
    /* The categories are shown as the invoices' own money, not a new total. */
    expect(screen.getByText('The categories are the invoices')).toBeInTheDocument()
    expect(screen.getByText('Categories, net')).toBeInTheDocument()
    expect(screen.getByText('Invoices, subtotal')).toBeInTheDocument()
  })

  it('Customer LTV Analysis states what a conversion is, and names D-018 while the window is unset', async () => {
    live.bi = biApi()
    const { CustomerLtvAnalysis } = await import('@/screens/crm/CustomerLtvAnalysis')
    renderWithProviders(<CustomerLtvAnalysis />, { role: 'owner' })
    expect(await screen.findByText('What counts as a conversion')).toBeInTheDocument()
    /* The definition is the server's own sentence, not the screen's paraphrase. */
    expect(
      screen.getByText(
        'A customer counts as converted when a further job card — one opened strictly after the first — was opened within the return window below.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('(D-018)')).toBeInTheDocument()
    /* No window, so no rate: a dash, not a zero. */
    expect(screen.getByText('No return window is configured')).toBeInTheDocument()
    expect(screen.getAllByText('2026-05').length).toBeGreaterThan(0)
  })

  it('a dashboard with a live API says Live, and one without says Demo', async () => {
    live.bi = biApi()
    const { ProfitAnalysis } = await import('@/screens/bi/ProfitAnalysis')
    const live_render = renderWithProviders(<ProfitAnalysis />, { role: 'owner' })
    expect(await screen.findByText('Live data')).toBeInTheDocument()
    live_render.unmount()

    live.bi = null
    const { ProfitAnalysis: FixtureProfit } = await import('@/screens/bi/ProfitAnalysis')
    renderWithProviders(<FixtureProfit />, { role: 'owner' })
    expect(await screen.findByText('Demo data')).toBeInTheDocument()
    expect(screen.queryByText('Live data')).not.toBeInTheDocument()
  })
})

/** Section 2 — Technician Performance on a phone (390x844).
 *
 *  StatRow is one full-width card per figure on a phone, which puts four
 *  screens of scroll between the header and the roster. The phone reads the
 *  same four figures two to a row, and the roster's own rows become cards. */
describe('TechnicianPerformance — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  const hrApi = () => ({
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
  })

  it('reads the figures two to a row and the roster as cards', async () => {
    live.hr = hrApi()
    setViewportWidth(390)
    const { container } = renderWithProviders(<TechnicianPerformance />, { role: 'owner' })

    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
    const figures = container.querySelector('dl[aria-label="Key figures"]')
    expect(figures).not.toBeNull()
    expect(figures!.className).toMatch(/grid-cols-2/)
    expect(within(figures as HTMLElement).getByText('Technicians')).toBeInTheDocument()

    /* The roster is cards, not a table, and carries the same ratio. */
    expect(container.querySelector('table')).toBeNull()
    expect(screen.getByText('3 / 4')).toBeInTheDocument()
  })

  it('keeps the stat row and the table on a desktop', async () => {
    live.hr = hrApi()
    const { container } = renderWithProviders(<TechnicianPerformance />, { role: 'owner' })

    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
    expect(container.querySelector('dl[aria-label="Key figures"]')).toBeNull()
    expect(container.querySelector('table')).not.toBeNull()
  })

  it('keeps the no-API, empty and error states on a phone', async () => {
    setViewportWidth(390)
    const gap = renderWithProviders(<TechnicianPerformance />, { role: 'owner' })
    expect(await screen.findByRole('group', { name: / · Not available yet$/ })).toBeInTheDocument()
    gap.unmount()

    live.hr = {
      technicianLeaderboard: vi.fn(async () => ({
        rankedBy: 'jobsCompleted',
        completedStatuses: ['completed'],
        excludedInvoiceStatuses: ['draft'],
        counted: { technicians: 0, jobCards: 0, assignedJobCards: 0, completedJobCards: 0, ratedJobCards: 0, invoices: 0 },
        rows: [],
      })),
      timesheetSummary: vi.fn(),
    }
    const none = renderWithProviders(<TechnicianPerformance />, { role: 'owner' })
    expect(await screen.findByText('No technicians on the roster')).toBeInTheDocument()
    none.unmount()

    live.hr = {
      technicianLeaderboard: vi.fn(async () => {
        throw new Error('The leaderboard is unreachable.')
      }),
      timesheetSummary: vi.fn(),
    }
    renderWithProviders(<TechnicianPerformance />, { role: 'owner' })
    expect(await screen.findByText(/The leaderboard is unreachable/)).toBeInTheDocument()
  })
})
