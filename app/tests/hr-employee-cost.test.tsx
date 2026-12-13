import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import type { EmployeeCostBreakdown as Breakdown } from '@/screens/hr/employee-cost'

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

beforeEach(() => {
  read.mockResolvedValue(unsaved())
  save.mockResolvedValue(
    unsaved({ saved: true, version: 1, totalMonthlyCostHalalas: 405_216, totalMonthlyBillingHalalas: 405_216 }),
  )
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
})
