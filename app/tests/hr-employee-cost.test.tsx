import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'
import { RepositoryError } from '@/data/repository'
import {
  STANDARD_COST_TEMPLATE,
  computeCostBreakdown,
  todayInRiyadh,
  type EmployeeCostBreakdown as Breakdown,
} from '@/screens/hr/employee-cost'

/** The employee cost breakdown editor, live build.
 *
 *  - an unsaved breakdown offers the standard lines, and taking them previews
 *    the sheet's monthly total before anything is saved;
 *  - saving sends halalas, the loaded version and the whole line set, and the
 *    screen then shows what the server returned;
 *  - a role with `hr:v` but not `hr:e` reads the breakdown and has no save;
 *  - a salary the server hid renders as the locked placeholder, never a zero.
 */

const read = vi.hoisted(() => vi.fn())
const save = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return { ...actual, employeeCostBreakdown: read, saveEmployeeCostBreakdown: save }
})

const { EmployeeCostBreakdown } = await import('@/screens/hr/EmployeeCostBreakdown')

/** The dialog once the breakdown has loaded (the loading dialog is replaced). */
async function loaded(): Promise<HTMLElement> {
  await waitFor(() => expect(screen.queryByText('Loading the cost breakdown...')).toBeNull())
  return screen.getByRole('dialog')
}

function unsaved(over: Partial<Breakdown> = {}): Breakdown {
  return {
    employeeId: '01EMP0001',
    employeeNumber: 'EMP-0001',
    employeeName: 'Yousef Al-Otaibi',
    employeeNameAr: null,
    hireDate: `${new Date().getUTCFullYear() - 2}-01-01`,
    saved: false,
    version: 0,
    profile: { nationality: 'non_saudi', annualLeaveDays: null, overheadHalalas: 0, markupBasisPoints: 0, notes: null },
    lines: [],
    basicSalaryHalalas: 200_000,
    wageBaseHalalas: 200_000,
    serviceYears: 2,
    leaveDaysPerYear: 21,
    totalMonthlyCostHalalas: 200_000,
    overheadHalalas: 0,
    markupHalalas: 0,
    totalMonthlyBillingHalalas: 200_000,
    annualCostHalalas: 2_400_000,
    updatedAt: null,
    ...over,
  }
}

/** What the server returns after saving the standard lines at `version`. */
function savedStandard(version: number): Breakdown {
  const base = unsaved()
  const figures = computeCostBreakdown(base.profile, STANDARD_COST_TEMPLATE, {
    basicSalaryHalalas: 200_000,
    hireDate: base.hireDate,
    asOf: todayInRiyadh(),
  })
  return {
    ...base,
    ...figures,
    saved: true,
    version,
    profile: { ...base.profile },
    lines: figures.lines,
  }
}

beforeEach(() => {
  read.mockResolvedValue(unsaved())
  save.mockImplementation(async (_id: string, body: { version: number }) => savedStandard(body.version + 1))
})

afterEach(() => vi.clearAllMocks())

describe('the employee cost breakdown editor', () => {
  it('previews the sheet total from the standard lines and saves them as halalas', async () => {
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Use the standard lines' }))

    /* SAR 4,052.16: the sheet's total, line by line rounded to the halala. */
    expect(within(dialog).getAllByText(/4,052\.16/).length).toBeGreaterThan(0)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Save breakdown' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const [employeeId, body] = save.mock.calls[0] as [string, { version: number; lines: Array<Record<string, unknown>> }]
    expect(employeeId).toBe('01EMP0001')
    expect(body.version).toBe(0)
    expect(body.lines).toHaveLength(14)
    expect(body.lines.find((line) => line.code === 'WORK_PERMIT')).toMatchObject({
      basis: 'amortised',
      amountHalalas: 970_000,
      periodMonths: 12,
    })
    expect(body.lines.find((line) => line.code === 'FOOD')).toMatchObject({ amountHalalas: 20_000 })

    /* The editor now shows what the server returned, and the next save goes
     * against the new version. */
    await waitFor(() => expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save breakdown' })).toBeEnabled())
    const after = screen.getByRole('dialog')
    expect(within(after).getAllByText(/4,052\.16/).length).toBeGreaterThan(0)
    expect(within(after).queryByRole('button', { name: 'Use the standard lines' })).toBeNull()
    fireEvent.click(within(after).getByRole('button', { name: 'Save breakdown' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect((save.mock.calls[1] as [string, { version: number }])[1].version).toBe(1)
  })

  it('reads Arabic-Indic digits and refuses text that is not a number', async () => {
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    const overhead = within(dialog).getByLabelText('Monthly overhead (SAR)')

    fireEvent.change(overhead, { target: { value: '٥٠٠٫٥' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save breakdown' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect((save.mock.calls[0] as [string, { profile: { overheadHalalas: number } }])[1].profile.overheadHalalas).toBe(50_050)

    const current = screen.getByRole('dialog')
    fireEvent.change(within(current).getByLabelText('Monthly overhead (SAR)'), { target: { value: 'five hundred' } })
    expect(within(current).getByText('Enter amounts, days and percentages as numbers only.')).toBeInTheDocument()
    expect(within(current).getByRole('button', { name: 'Save breakdown' })).toBeDisabled()
  })

  it('keeps a huge markup from breaking the preview and blocks the save', async () => {
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    fireEvent.change(within(dialog).getByLabelText('Markup (%)'), { target: { value: `1${'0'.repeat(307)}` } })
    expect(within(dialog).getByRole('button', { name: 'Save breakdown' })).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toBeInTheDocument()
  })

  it('keeps the preview working while a percentage is typed from a leading decimal point', async () => {
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Use the standard lines' }))
    const gosi = STANDARD_COST_TEMPLATE.findIndex((line) => line.code === 'GOSI')
    fireEvent.change(within(dialog).getAllByLabelText('How this cost is worked out')[gosi], { target: { value: 'percent_of_wage' } })
    const rate = () => within(screen.getByRole('dialog')).getByLabelText('Percentage of wage')

    fireEvent.change(rate(), { target: { value: '.' } })
    expect(within(screen.getByRole('dialog')).queryByText('Enter amounts, days and percentages as numbers only.')).toBeNull()
    fireEvent.change(rate(), { target: { value: '.5' } })
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save breakdown' })).toBeEnabled()

    fireEvent.change(rate(), { target: { value: 'ten' } })
    const current = screen.getByRole('dialog')
    expect(within(current).getByText('Enter amounts, days and percentages as numbers only.')).toBeInTheDocument()
    expect(within(current).getByRole('button', { name: 'Save breakdown' })).toBeDisabled()
  })

  it('keeps the draft when someone else saved first, and saves against their version', async () => {
    save.mockRejectedValueOnce(new RepositoryError('version_conflict', 'The breakdown changed.', { status: 409 }))
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    read.mockResolvedValue(unsaved({ saved: true, version: 3 }))
    fireEvent.change(within(dialog).getByLabelText('Monthly overhead (SAR)'), { target: { value: '250' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save breakdown' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))

    const current = screen.getByRole('dialog')
    await waitFor(() => expect(within(current).getByRole('button', { name: 'Save breakdown' })).toBeEnabled())
    expect(within(current).getByLabelText('Monthly overhead (SAR)')).toHaveValue('250')
    fireEvent.click(within(current).getByRole('button', { name: 'Save breakdown' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect((save.mock.calls[1] as [string, { version: number }])[1].version).toBe(3)
  })

  it('lets a read-only HR role read the breakdown without a save', async () => {
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'accountant' })
    const dialog = await loaded()
    expect(await within(dialog).findByText('Total monthly cost')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Save breakdown' })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: 'Use the standard lines' })).toBeNull()
  })

  it('shows a hidden salary as locked, never as a zero', async () => {
    read.mockResolvedValue(
      unsaved({
        basicSalaryHalalas: null,
        wageBaseHalalas: null,
        totalMonthlyCostHalalas: null,
        overheadHalalas: null,
        markupHalalas: null,
        totalMonthlyBillingHalalas: null,
        annualCostHalalas: null,
      }),
    )
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'hr' })
    const dialog = await loaded()
    expect((await within(dialog).findAllByLabelText('Salary hidden for your role')).length).toBeGreaterThan(0)
    expect(within(dialog).queryByText(/0\.00/)).toBeNull()
  })

  it.each(['en', 'ar'] as const)('gives a manager the lines without a single amount, and no save (%s)', async (language) => {
    const saved = savedStandard(1)
    read.mockResolvedValue({
      ...saved,
      profile: { ...saved.profile, overheadHalalas: null },
      lines: saved.lines.map((line) => ({ ...line, amountHalalas: null, monthlyHalalas: null })),
      basicSalaryHalalas: null,
      wageBaseHalalas: null,
      totalMonthlyCostHalalas: null,
      overheadHalalas: null,
      markupHalalas: null,
      totalMonthlyBillingHalalas: null,
      annualCostHalalas: null,
    })
    renderWithProviders(<EmployeeCostBreakdown employeeId="01EMP0001" onClose={() => undefined} />, { role: 'manager', language })
    const t = language === 'ar' ? arabic : (text: string) => text
    await waitFor(() => expect(screen.queryByText(t('Loading the cost breakdown...'))).toBeNull())
    const dialog = screen.getByRole('dialog')
    const locked = await within(dialog).findAllByLabelText(t('Salary hidden for your role'))
    /* Every line, the basic salary, the overhead twice and four totals. */
    expect(locked.length).toBe(saved.lines.length + 7)
    expect(within(dialog).queryByText(/0\.00/)).toBeNull()
    expect(within(dialog).queryByRole('button', { name: t('Save breakdown') })).toBeNull()
  })
})
