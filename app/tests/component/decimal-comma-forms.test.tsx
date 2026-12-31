import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { InspectionFindingRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** A decimal comma is refused. `1234,50` used to lose its comma and be saved as
 *  123,450 riyals; the canned-job form also saved `-5` as 5 and `1a2` as 12.
 *  Each form is given one, must send nothing, and then sends a real amount to
 *  the halala. */

const calls = vi.hoisted(() => ({
  create: vi.fn(),
  lines: vi.fn(),
  package: vi.fn(),
  release: vi.fn(),
  code: vi.fn(),
  target: vi.fn(),
}))
const rows: Record<string, unknown[]> = {
  estimates: [{ _id: 'E1', id: 'EST-1', status: 'draft' }],
  branches: [{ _id: 'B1', name: 'Olaya' }],
}

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
  discountCodesApi: { list: async () => ({ rows: [] }), create: calls.code },
  salesTargetsApi: { list: async () => ({ rows: [], page: { page: 1, pageSize: 25, total: 0, totalPages: 1 } }), create: calls.target },
}))
vi.mock('@/data/useCollection', async (importOriginal) => {
  const read = (key: string) => ({ data: rows[key] ?? [], isLoading: false, isError: false, error: null, refetch: () => undefined })
  return {
    ...(await importOriginal<typeof import('@/data/useCollection')>()),
    useCollection: read,
    useWholeCollection: read,
    useCreate: () => ({ mutateAsync: calls.create, isPending: false }),
  }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/api')>()),
  replaceEstimateLines: calls.lines,
}))
vi.mock('@/screens/workshop/canned-job-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/canned-job-api')>()),
  createCannedJob: calls.package,
}))

const { DraftLinesEditor } = await import('@/screens/workshop/DraftLinesEditor')
const { CannedJobs } = await import('@/screens/workshop/CannedJobs')
const { FindingReviewModal } = await import('@/screens/workshop/FindingReviewModal')
const { VehicleStorage } = await import('@/screens/workshop-ops/VehicleStorage')
const { DiscountCodes } = await import('@/screens/marketing/DiscountCodes')
const { FranchiseUnitFormModal } = await import('@/screens/enterprise/FranchiseUnitFormModal')
const { SalesManagement } = await import('@/screens/accounting/SalesManagement')

const REASON = 'Enter the amount in riyals, with at most two decimals.'
const nothing = () => undefined
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
const settle = () => new Promise((resolve) => setTimeout(resolve, 60))

beforeEach(() => {
  for (const call of Object.values(calls)) call.mockReset().mockResolvedValue({})
})

describe('forms that once dropped a decimal comma', () => {
  it('an estimate line', async () => {
    const line = { id: 'L1', description: 'Pads', kind: 'part', qty: 1, unitPriceHalalas: 1000, partSku: null }
    const serverRows = [line] as never
    const none = [] as never
    renderWithProviders(
      <DraftLinesEditor estimateRef="E1" serverRows={serverRows} openFindings={none} onDirtyChange={nothing} />,
      { role: 'owner' },
    )
    const price = screen.getByLabelText('Unit Price')
    type(price, '1234,50')
    expect(price).toHaveAccessibleDescription(REASON)
    fireEvent.click(screen.getByRole('button', { name: 'Save lines' }))
    await settle()
    expect(calls.lines).not.toHaveBeenCalled()
    type(price, '1,234.50')
    fireEvent.click(screen.getByRole('button', { name: 'Save lines' }))
    await waitFor(() => expect(calls.lines).toHaveBeenCalledTimes(1))
    expect(calls.lines.mock.calls[0]![1]).toMatchObject([{ unitPriceHalalas: 123_450 }])
  })

  it('a canned job line, which also refuses a minus and letters', async () => {
    renderWithProviders(<CannedJobs />, { role: 'owner' })
    fireEvent.click((await screen.findAllByRole('button', { name: /New Package/ }))[0]!)
    type(screen.getAllByLabelText(/^Name/)[0]!, 'Oil service')
    type(screen.getByPlaceholderText('Description'), 'Oil')
    const price = screen.getByLabelText('Unit Price')
    const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Package' }))
    for (const bad of ['1234,50', '-5', '1a2']) {
      type(price, bad)
      save()
      await settle()
      expect(calls.package, `"${bad}" must not be saved`).not.toHaveBeenCalled()
      expect(price).toHaveAttribute('aria-invalid', 'true')
    }
    type(price, '1,234.50')
    save()
    await waitFor(() => expect(calls.package).toHaveBeenCalledTimes(1))
    expect(calls.package.mock.calls[0]![0].lines).toMatchObject([{ unitPriceHalalas: 123_450 }])
  })

  it('the price a finding is released at', () => {
    const finding = { _id: 'F1', jobCardId: 'J1', item: 'Pads', itemAr: null, customerNote: 'Worn', severity: 'attention', reviewStatus: 'supervisor_approved' }
    renderWithProviders(<FindingReviewModal finding={finding as unknown as InspectionFindingRow} onClose={nothing} />, { role: 'advisor' })
    const price = screen.getByLabelText('Price (SAR)')
    const release = screen.getByRole('button', { name: 'Release to customer' })
    type(price, '1234,50')
    expect(price).toHaveAccessibleDescription(REASON)
    expect(release).toBeDisabled()
    type(price, '1234.50')
    expect(release).toBeEnabled()
  })

  it('a storage slot’s daily rate, which may still be left empty', async () => {
    renderWithProviders(<VehicleStorage />, { role: 'owner' })
    fireEvent.click((await screen.findAllByRole('button', { name: 'Add Slot' }))[0]!)
    const dialog = screen.getByRole('dialog')
    const save = within(dialog).getAllByRole('button').at(-1)!
    type(within(dialog).getAllByRole('textbox')[0]!, 'Bay A')
    expect(save).toBeEnabled()
    const rate = within(dialog).getByLabelText('Daily rate (SAR)')
    type(rate, '12,50')
    expect(rate).toHaveAccessibleDescription(REASON)
    expect(save).toBeDisabled()
    type(rate, '12.50')
    fireEvent.click(save)
    await waitFor(() => expect(calls.create).toHaveBeenCalledTimes(1))
    expect(calls.create.mock.calls[0]![0].input).toMatchObject({ dailyRateHalalas: 1_250 })
  })

  it('a discount code’s amount, ceiling and minimum', async () => {
    renderWithProviders(<DiscountCodes />, { role: 'owner' })
    type(await screen.findByLabelText('Code'), 'SAVE50')
    type(screen.getByLabelText('Label'), 'Fifty off')
    fireEvent.click(screen.getByRole('radio', { name: /amount/i }))
    const create = screen.getByRole('button', { name: 'Create code' })
    const fields = ['Amount off in SAR', 'Maximum off one document in SAR', 'Minimum subtotal in SAR'].map((label) => screen.getByLabelText(label))
    for (const field of fields) type(field, '50.00')
    expect(create).toBeEnabled()
    for (const field of fields) {
      type(field, '1234,50')
      expect(field).toHaveAccessibleDescription(REASON)
      expect(create).toBeDisabled()
      type(field, '50.00')
    }
    fireEvent.click(create)
    await waitFor(() => expect(calls.code).toHaveBeenCalledTimes(1))
    expect(calls.code.mock.calls[0]![0]).toMatchObject({ value: 5_000, maxDiscountHalalas: 5_000, minSubtotalHalalas: 5_000 })
  })

  it('a franchise fee', async () => {
    renderWithProviders(<FranchiseUnitFormModal open onClose={nothing} />, { role: 'owner' })
    type(screen.getByLabelText(/^Branch/), 'B1')
    type(screen.getByLabelText(/^Franchisee(?! contact)/), 'Gulf')
    type(screen.getByLabelText(/Agreement start/), '2031-01-01')
    type(screen.getByLabelText(/Royalty rate/), '5')
    const fee = screen.getByLabelText(/Franchise fee/)
    type(fee, '1234,50')
    fireEvent.click(screen.getAllByRole('button', { name: 'Record unit' }).at(-1)!)
    expect((await screen.findAllByText('Enter an amount such as 450 or 450.00, or leave it empty.')).length).toBeGreaterThan(0)
    expect(calls.create).not.toHaveBeenCalled()
  })

  it('a sales target', async () => {
    renderWithProviders(<SalesManagement />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: /New Target/ }))
    const amount = await screen.findByLabelText('Target (SAR)')
    type(amount, '1234,50')
    expect(amount).toHaveAccessibleDescription(REASON)
    type(amount, '1234.50')
    expect(amount).not.toHaveAttribute('aria-describedby')
  })
})
