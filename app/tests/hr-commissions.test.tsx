import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Commissions (CC-07) on the payroll workspace, live build.
 *
 *  What this file holds:
 *
 *   - the rules list reads `GET /commissions/rules` and shows each rule as a
 *     person states it — a percentage, its base, and the state that earns it;
 *   - creating a rule converts at the boundary: a typed percentage becomes
 *     basis points and a typed SAR amount becomes halalas, and exactly one of
 *     the two is sent, because the server's CHECK admits exactly one;
 *   - pausing a rule patches `active`, which stops future accrual and leaves
 *     earned lines alone;
 *   - the statement inside a run reads that period and displays the server's
 *     net, including a negative net — a period whose reversals outweigh its
 *     accruals is a real outcome, not an error to swallow;
 *   - a garage with no rules is told plainly that payroll is unaffected.
 *
 *  Commission lines are never written from the client, so there is nothing here
 *  that authors an earning: the only writes are to the rules.
 */

const listRules = vi.hoisted(() => vi.fn())
const createRule = vi.hoisted(() => vi.fn())
const updateRule = vi.hoisted(() => vi.fn())
const statement = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () =>
    ({ payrollRuns: [], payrollLines: [], employees: [], cannedJobs: [] }) as Record<
      string,
      Record<string, unknown>[]
    >,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return {
    ...actual,
    listCommissionRules: listRules,
    createCommissionRule: createRule,
    updateCommissionRule: updateRule,
    commissionStatement: statement,
    postPayrollRun: vi.fn(),
  }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    /* One page, as the server sends it: 25 rows. */
    useCollection: (key: string) => ({
      data: (rows[key] ?? []).slice(0, 25),
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useWholeCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: () => ({ mutateAsync: vi.fn() }),
  }
})

const { PayrollManagement } = await import('@/screens/hr/PayrollManagement')

function percentageRule(over: Record<string, unknown> = {}) {
  return {
    _id: '01RULE0001',
    name: 'Labour to the technician',
    earnerRole: 'technician',
    scope: 'role',
    service: null,
    cannedJobId: null,
    employeeId: null,
    type: 'percentage',
    rateBps: 1050,
    fixedHalalas: null,
    base: 'labour',
    trigger: 'paid',
    active: true,
    ...over,
  }
}

beforeEach(() => {
  rows.payrollRuns = [
    {
      _id: '01RUN0001',
      period: '2026-07',
      status: 'draft',
      netPayHalalas: null,
      postedAt: null,
    },
  ]
  rows.payrollLines = []
  rows.employees = [{ _id: '01EMP0001', employeeNumber: 'EMP-0001', name: 'Yousef Al-Otaibi' }]
  rows.cannedJobs = [{ _id: '01CJOB0001', name: 'Major service' }]
  listRules.mockResolvedValue({ rows: [percentageRule()] })
  createRule.mockResolvedValue(percentageRule())
  updateRule.mockResolvedValue(percentageRule({ active: false }))
  statement.mockResolvedValue({ period: '2026-07', rows: [] })
})

afterEach(() => vi.clearAllMocks())

describe('the rules list', () => {
  it('shows each rule as the garage stated it', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(await screen.findByText('Labour to the technician')).toBeInTheDocument()
    // 1050 basis points is 10.5 %, read back exactly.
    expect(screen.getByText('10.5%')).toBeInTheDocument()
    expect(screen.getByText('Technician')).toBeInTheDocument()
    expect(screen.getByText('When paid')).toBeInTheDocument()
  })

  it('shows a fixed rule as money, not a rate', async () => {
    listRules.mockResolvedValue({
      rows: [percentageRule({ type: 'fixed', rateBps: null, fixedHalalas: 15_000 })],
    })
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(await screen.findByText('150.00')).toBeInTheDocument()
  })

  it('names the canned job a canned-job rule is for', async () => {
    listRules.mockResolvedValue({
      rows: [percentageRule({ scope: 'canned_job', cannedJobId: '01CJOB0001' })],
    })
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(await screen.findByText('Major service')).toBeInTheDocument()
  })

  it('tells a garage with no rules that payroll is unaffected', async () => {
    listRules.mockResolvedValue({ rows: [] })
    renderScreen(PayrollManagement, { role: 'hr' })
    expect(
      await screen.findByText('With no rules, no commission is accrued and payroll totals are unaffected.'),
    ).toBeInTheDocument()
  })
})

describe('creating a rule converts at the boundary', () => {
  it('sends a typed percentage as basis points and no fixed amount', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'New rule' }))

    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Rule name'), {
      target: { value: '12.5% of parts' },
    })
    fireEvent.change(within(dialog).getByLabelText('Percentage'), { target: { value: '12.5' } })
    fireEvent.change(within(dialog).getByLabelText('Base'), { target: { value: 'parts' } })
    fireEvent.change(within(dialog).getByLabelText('Earned'), { target: { value: 'delivered' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add rule' }))

    await waitFor(() =>
      expect(createRule).toHaveBeenCalledWith({
        name: '12.5% of parts',
        earnerRole: 'technician',
        scope: 'role',
        type: 'percentage',
        rateBps: 1250,
        base: 'parts',
        trigger: 'delivered',
      }),
    )
  })

  it('sends a typed SAR amount as halalas and no rate', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'New rule' }))

    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Rule name'), { target: { value: '150 SAR a job' } })
    fireEvent.change(within(dialog).getByLabelText('Amount'), { target: { value: 'fixed' } })
    fireEvent.change(within(dialog).getByLabelText('Fixed amount (SAR)'), { target: { value: '150' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add rule' }))

    await waitFor(() => expect(createRule).toHaveBeenCalled())
    const sent = createRule.mock.calls[0]?.[0] as Record<string, unknown>
    expect(sent.fixedHalalas).toBe(15_000)
    expect(sent).not.toHaveProperty('rateBps')
  })

  it('refuses a percentage or an amount it cannot read whole', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'New rule' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Rule name'), { target: { value: 'Mistyped' } })
    for (const typed of ['10,5', '10abc', '101', '-5']) {
      fireEvent.change(within(dialog).getByLabelText('Percentage'), { target: { value: typed } })
      expect(within(dialog).getByRole('alert'), typed).toHaveTextContent('Enter a percentage from 0 to 100')
      expect(within(dialog).getByRole('button', { name: 'Add rule' }), typed).toBeDisabled()
    }
    fireEvent.change(within(dialog).getByLabelText('Amount'), { target: { value: 'fixed' } })
    for (const typed of ['abc', '150x', '1,5']) {
      fireEvent.change(within(dialog).getByLabelText('Fixed amount (SAR)'), { target: { value: typed } })
      expect(within(dialog).getByRole('alert'), typed).toHaveTextContent('Enter an amount such as 6500.00.')
      expect(within(dialog).getByRole('button', { name: 'Add rule' }), typed).toBeDisabled()
    }
    expect(createRule).not.toHaveBeenCalled()
  })

  it('will not submit a service rule with no service named', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'New rule' }))

    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Rule name'), { target: { value: 'Oil change bonus' } })
    fireEvent.change(within(dialog).getByLabelText('Percentage'), { target: { value: '5' } })
    fireEvent.change(within(dialog).getByLabelText('Applies to'), { target: { value: 'service' } })

    expect(within(dialog).getByRole('button', { name: 'Add rule' })).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('Service'), { target: { value: 'oil_change' } })
    expect(within(dialog).getByRole('button', { name: 'Add rule' })).toBeEnabled()
  })
})

describe('pausing and resuming a rule', () => {
  /* The toggle patches `active` and nothing else: future accrual stops or
   * restarts and the lines already earned are left exactly as they are. */
  it.each([
    { was: true, action: 'Pause', sends: false },
    { was: false, action: 'Resume', sends: true },
  ])('a rule that is active=$was offers $action and patches active to $sends', async ({ was, action, sends }) => {
    listRules.mockResolvedValue({ rows: [percentageRule({ active: was })] })
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: action }))
    await waitFor(() => expect(updateRule).toHaveBeenCalledWith('01RULE0001', { active: sends }))
  })
})

describe('the statement inside a payroll run', () => {
  it('reads the run’s own period and shows the server net', async () => {
    statement.mockResolvedValue({
      period: '2026-07',
      rows: [{ employeeId: '01EMP0001', employeeName: 'Yousef Al-Otaibi', amountHalalas: 42_500 }],
    })
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

    await waitFor(() => expect(statement).toHaveBeenCalledWith('2026-07'))
    const dialog = document.body
    expect(await within(dialog).findByText('425.00')).toBeInTheDocument()
  })

  it('shows a negative net when a period’s reversals outweigh its accruals', async () => {
    statement.mockResolvedValue({
      period: '2026-07',
      rows: [{ employeeId: '01EMP0001', employeeName: 'Yousef Al-Otaibi', amountHalalas: -10_000 }],
    })
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

    const dialog = document.body
    expect(await within(dialog).findByText('-100.00')).toBeInTheDocument()
  })

  it('says plainly that payroll is unaffected when nothing was earned', async () => {
    renderScreen(PayrollManagement, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

    const dialog = document.body
    expect(
      await within(dialog).findByText('No commission was earned in this period. Payroll is unaffected.'),
    ).toBeInTheDocument()
  })
})

describe('the role gate is UX, honestly surfaced', () => {
  it('disables adding and pausing for a view-only role', async () => {
    // `manager` holds `hr:vx` — view and export, no create and no edit.
    renderScreen(PayrollManagement, { role: 'manager' })
    expect(await screen.findByRole('button', { name: 'New rule' })).toBeDisabled()
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeDisabled()
  })
})
