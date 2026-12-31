import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Part } from '@/screens/feature/inventory/part-row'
import type { MovementApi } from '@/screens/feature/inventory/transport'
import type { ProcurementApi } from '@/screens/network/procurement/transport'
import type { RepairCaseRow, RepairCaseWorkspace, Role } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** A typed amount that cannot be read is refused, never saved as zero.
 *
 *  These forms read what was typed with the reader meant for display text,
 *  which answers zero for "abc", 12 for "12abc" and 123,450 for "1234,50".
 *  Each one is opened here, given all three, and must send nothing; then the
 *  same form is given a real amount and must send exactly those halalas. */

const calls = vi.hoisted(() => ({
  update: vi.fn(),
  create: vi.fn(),
  renew: vi.fn(),
  revise: vi.fn(),
  replaceLines: vi.fn(),
  decide: vi.fn(),
  openCase: vi.fn(),
  authorize: vi.fn(),
  requestSupplement: vi.fn(),
  respondToSupplement: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
  repairCasesApi: { replaceLines: calls.replaceLines, decide: calls.decide, create: calls.openCase },
  insuranceClaimsApi: {
    authorize: calls.authorize,
    requestSupplement: calls.requestSupplement,
    respondToSupplement: calls.respondToSupplement,
  },
}))
vi.mock('@/data/useCollection', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/useCollection')>()),
  useCollection: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: () => undefined }),
  useUpdate: () => ({ mutateAsync: calls.update, isPending: false }),
  useCreate: () => ({ mutateAsync: calls.create, isPending: false }),
}))
vi.mock('@/screens/crm/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/crm/api')>()),
  renewFleet: calls.renew,
  proposeFleetVersion: calls.revise,
}))

const { LeadFormModal } = await import('@/screens/crm/LeadForm')
const { FleetRenewModal } = await import('@/screens/registry/FleetRenewModal')
const { FleetRevisionModal } = await import('@/screens/registry/FleetRevisionModal')
const { AddPartModal } = await import('@/screens/feature/inventory/part-modals')
const { MovementModal, MOVEMENT_KINDS } = await import('@/screens/feature/inventory/movement-modal')
const { RequisitionFormModal } = await import('@/screens/network/procurement/requisition-modals')
const { LineModal } = await import('@/screens/network/purchase-order/modals')
const { StageCard } = await import('@/screens/insurance/RepairCaseStages')
const { ReviewCard } = await import('@/screens/insurance/RepairCaseReview')
const { RepairAuthorizationPanel } = await import('@/screens/insurance/RepairAuthorization')
const { AuthorizeRepairForm, RequestSupplementForm, SupplementsList } = await import('@/screens/insurance/CaseActions')

const BAD = ['abc', '12abc', '1234,50']

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name: string | RegExp) => {
  const buttons = screen.getAllByRole('button', { name })
  fireEvent.click(buttons[buttons.length - 1]!)
}
/** Long enough for a submit that was going to be sent to have been sent. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 60))

/** Types each unreadable amount and saves: nothing may be sent. Then types a
 *  real one and saves: `sent` is called once. */
async function refusesThenSends(options: {
  field: string | RegExp
  save: string | RegExp
  sent: ReturnType<typeof vi.fn>
  good: string
}) {
  for (const bad of BAD) {
    type(options.field, bad)
    press(options.save)
    await settle()
    expect(options.sent, `"${bad}" must not be saved`).not.toHaveBeenCalled()
  }
  expect(screen.getAllByText(/^(Enter |.*above zero)/).length).toBeGreaterThan(0)
  type(options.field, options.good)
  press(options.save)
  await waitFor(() => expect(options.sent).toHaveBeenCalledTimes(1))
}

const show = (ui: ReactElement, role: Role = 'owner') => renderWithProviders(ui, { role })
const nothing = () => undefined

beforeEach(() => {
  for (const call of Object.values(calls)) call.mockReset().mockResolvedValue({})
})

describe('customer and fleet forms', () => {
  const lead = { _id: 'lead-1', name: 'Huda', company: 'Gulf', value: 'SAR 120,000', source: 'Referral', stage: 'new', score: 50 }

  it('a lead’s deal value', async () => {
    show(<LeadFormModal open onClose={nothing} lead={lead as never} />)
    await refusesThenSends({ field: /Deal Value/, save: 'Save Changes', sent: calls.update, good: '1,234.50' })
    expect(calls.update.mock.calls[0]![0].patch).toMatchObject({ valueHalalas: 123_450 })
  })

  it('a lead saved untouched keeps the value it was shown with', async () => {
    show(<LeadFormModal open onClose={nothing} lead={lead as never} />)
    press('Save Changes')
    await waitFor(() => expect(calls.update).toHaveBeenCalledTimes(1))
    expect(calls.update.mock.calls[0]![0].patch).toMatchObject({ valueHalalas: 12_000_000 })
  })

  it('a renewed fleet contract’s value, which may still be left empty', async () => {
    const view = show(<FleetRenewModal open onClose={nothing} fleetRef="FL-1" fleetName="Gulf" />)
    type(/New End Date/, '2032-01-01')
    await refusesThenSends({ field: /Contract Value/, save: 'Renew Contract', sent: calls.renew, good: '240,000' })
    expect(calls.renew.mock.calls[0]![1]).toMatchObject({ contractValueHalalas: 24_000_000 })
    view.unmount()

    calls.renew.mockClear()
    show(<FleetRenewModal open onClose={nothing} fleetRef="FL-1" fleetName="Gulf" />)
    type(/New End Date/, '2032-01-01')
    press('Renew Contract')
    await waitFor(() => expect(calls.renew).toHaveBeenCalledTimes(1))
    expect(calls.renew.mock.calls[0]![1]).not.toHaveProperty('contractValueHalalas')
  })

  it('a fleet revision’s contract value', async () => {
    show(<FleetRevisionModal open onClose={nothing} fleetRef="FL-1" fleetName="Gulf" />)
    type(/What this revision changes/, 'New rate')
    await refusesThenSends({ field: /New contract value/, save: /Propose/, sent: calls.revise, good: '240,000' })
    expect(calls.revise.mock.calls[0]![1]).toMatchObject({ contractValueHalalas: 24_000_000 })
  })

  it('a fleet revision’s price band', async () => {
    show(<FleetRevisionModal open onClose={nothing} fleetRef="FL-1" fleetName="Gulf" />)
    type(/What this revision changes/, 'New rate')
    press('Add a band')
    type('Code', 'A')
    type('Label', 'Standard')
    await refusesThenSends({ field: 'Unit price', save: /Propose/, sent: calls.revise, good: '18.40' })
    expect(calls.revise.mock.calls[0]![1].tiers).toMatchObject([{ code: 'A', unitPriceHalalas: 1840 }])
  })
})

describe('parts and purchasing forms', () => {
  const part = { _id: 'part-1', name: 'Oil Filter', sku: 'OF-1', price: 'SAR 10', stock: 5, reserved: 0, reorder: 1 } as unknown as Part

  it('a new part’s sell price', async () => {
    show(<AddPartModal onClose={nothing} />)
    type(/Part Name/, 'Oil Filter')
    type(/SKU/, 'OF-1')
    type(/Cost Price/, '5')
    type(/Reorder At/, '1')
    type(/Opening Quantity/, '1')
    await refusesThenSends({ field: /Sell Price/, save: 'Add Part', sent: calls.create, good: '18.40' })
    expect(calls.create.mock.calls[0]![0].input).toMatchObject({ priceHalalas: 1840, costHalalas: 500 })
  })

  it('the unit cost of a stock receipt', async () => {
    const record = vi.fn(async () => [])
    const api = { record } as unknown as MovementApi
    show(<MovementModal kind={MOVEMENT_KINDS.find((k) => k.id === 'receive')!} part={part} api={api} onClose={nothing} onRecorded={nothing} />)
    type(/Quantity Received/, '2')
    type(/Purchase Order \/ Delivery Note/, 'PO-1')
    await refusesThenSends({ field: /Unit Cost/, save: /Receive Stock/, sent: record, good: '18.40' })
    expect((record.mock.calls[0] as unknown as [string, unknown])[1]).toMatchObject({ unitCostHalalas: 1840 })
  })

  it('a purchase order line’s unit cost', async () => {
    const save = vi.fn()
    show(<LineModal parts={[]} costHidden={false} onClose={nothing} onSave={save} />)
    type(/Description/, 'Brake pads')
    type(/Order Qty/, '2')
    await refusesThenSends({ field: /Unit Cost/, save: 'Add Item', sent: save, good: '18.40' })
    expect(JSON.stringify(save.mock.calls[0]![0])).toContain('1840')
  })

  it('a requisition line’s estimated price', async () => {
    const createRequisition = vi.fn(async () => ({}))
    show(<RequisitionFormModal api={{ createRequisition } as unknown as ProcurementApi} onClose={nothing} onSaved={nothing} />)
    type(/Request(er|ed)/, 'Omar')
    type(/Department/, 'Workshop')
    const priority = screen.getByLabelText(/Priority/)
    fireEvent.change(priority, { target: { value: 'normal' } })
    const dialog = screen.getByRole('dialog')
    const price = within(dialog).getByText('Est. Unit SAR').closest('label')!.querySelector('input')!
    const description = within(dialog).getAllByText('Description')[0]!.closest('label')!.querySelector('input')!
    fireEvent.change(description, { target: { value: 'Brake pads' } })
    for (const bad of BAD) {
      fireEvent.change(price, { target: { value: bad } })
      press('Create Requisition')
      await settle()
      expect(createRequisition, `"${bad}" must not be saved`).not.toHaveBeenCalled()
      expect(price).toHaveAttribute('aria-invalid', 'true')
    }
    fireEvent.change(price, { target: { value: '18.40' } })
    press('Create Requisition')
    await waitFor(() => expect(createRequisition).toHaveBeenCalledTimes(1))
    expect(JSON.stringify(createRequisition.mock.calls[0])).toContain('"estUnitPriceHalalas":1840')
  })
})

describe('insurance forms', () => {
  const workspace = (stage: RepairCaseRow['stage']): RepairCaseWorkspace =>
    ({
      case: { _id: 'case-1', stage, deductibleHalalas: 0, estimateRev: 1, amendmentNote: null, consentShareAt: '2031-01-01', submittedBy: 'x' },
      lines: [{ _id: 'l1', description: 'Bumper', kind: 'part', quantity: 1, unitHalalas: 10_000, amountHalalas: 10_000 }],
      photos: [],
      decisions: [],
      estimateSubtotalHalalas: 10_000,
      estimateVatHalalas: 1_500,
      insurerInvoice: null,
      customerInvoice: null,
      blockers: [],
    }) as unknown as RepairCaseWorkspace

  it('an estimate line, whose blank price is refused too', async () => {
    show(<StageCard ws={workspace('evidence')} onChanged={nothing} />, 'accountant')
    for (const bad of [...BAD, '']) {
      type('Unit price (SAR)', bad)
      expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount such as 6500.00.')
      press('Save estimate lines')
      await settle()
      expect(calls.replaceLines).not.toHaveBeenCalled()
    }
    type('Unit price (SAR)', '1,234.50')
    press('Save estimate lines')
    await waitFor(() => expect(calls.replaceLines).toHaveBeenCalledTimes(1))
    expect(calls.replaceLines.mock.calls[0]![1]).toEqual([
      { description: 'Bumper', kind: 'part', quantity: 1, unitHalalas: 123_450 },
    ])
  })

  it('the amount the insurer approves', async () => {
    show(<ReviewCard ws={workspace('review')} onChanged={nothing} />, 'accountant')
    await refusesThenSends({ field: 'Approved amount (SAR, excl. VAT)', save: /^Approve/, sent: calls.decide, good: '90.50' })
    expect(calls.decide.mock.calls[0]![1]).toMatchObject({ decision: 'approve', approvedHalalas: 9_050 })
  })

  it('a new repair case’s deductible, which may still be left empty', async () => {
    show(<RepairAuthorizationPanel />, 'accountant')
    press('New repair case')
    for (const label of ['Insurer', 'Policy no.', 'Claim ref.', 'Vehicle make', 'Vehicle year', 'Plate', 'VIN on vehicle', 'VIN on policy', 'Plate on policy', 'Policyholder', 'Last 4 digits of ID / Iqama', 'Policyholder phone'])
      type(label, '2024')
    type('Loss date', '2031-01-01')
    const open = () => within(screen.getByRole('dialog')).getAllByRole('button').at(-1)!
    for (const bad of BAD) {
      type('Deductible (SAR)', bad)
      expect(open()).toBeDisabled()
      expect(screen.getByRole('alert')).toHaveTextContent('or leave it empty')
    }
    type('Deductible (SAR)', '')
    expect(open()).toBeEnabled()
    type('Deductible (SAR)', '450')
    fireEvent.click(open())
    await waitFor(() => expect(calls.openCase).toHaveBeenCalledTimes(1))
    expect(calls.openCase.mock.calls[0]![0]).toMatchObject({ deductibleHalalas: 45_000 })
  })

  it('a repair authorization, a supplement and a partly approved supplement', async () => {
    const props = { claimRef: 'CLM-1', onRefreshed: nothing, onError: nothing }
    const authorization = show(<AuthorizeRepairForm {...props} />, 'accountant')
    type('Scope', 'Bumper')
    await refusesThenSends({ field: 'Authorized amount (SAR)', save: 'Authorize repair', sent: calls.authorize, good: '1,234.50' })
    expect(JSON.stringify(calls.authorize.mock.calls[0])).toContain('123450')
    authorization.unmount()

    const request = show(<RequestSupplementForm {...props} />, 'accountant')
    type('Description', 'Hidden damage')
    for (const bad of BAD) {
      type('Supplement amount (SAR)', bad)
      expect(screen.getByLabelText('Supplement amount (SAR)')).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getAllByRole('button').at(-1)).toBeDisabled()
    }
    type('Supplement amount (SAR)', '1,234.50')
    fireEvent.click(screen.getAllByRole('button').at(-1)!)
    await waitFor(() => expect(calls.requestSupplement).toHaveBeenCalledTimes(1))
    expect(JSON.stringify(calls.requestSupplement.mock.calls[0])).toContain('123450')
    request.unmount()

    show(
      <SupplementsList
        supplements={[{ _id: 's1', supplementNumber: 'SUP-1', status: 'submitted', amountHalalas: 20_000_000 }]}
        mayRespond
        onRefresh={nothing}
        onError={nothing}
      />,
      'accountant',
    )
    type('Insurer response', 'partial')
    for (const bad of BAD) {
      type('Approved amount (SAR)', bad)
      expect(screen.getAllByRole('button').at(-1)).toBeDisabled()
    }
    type('Approved amount (SAR)', '1,234.50')
    fireEvent.click(screen.getAllByRole('button').at(-1)!)
    await waitFor(() => expect(calls.respondToSupplement).toHaveBeenCalledTimes(1))
    expect(JSON.stringify(calls.respondToSupplement.mock.calls[0])).toContain('123450')
  })
})
