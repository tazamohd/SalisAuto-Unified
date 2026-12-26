import { useReducer } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** BOARD-009 · the delivery desk with a server behind it: the customer signs in
 *  place, the six handover checks are saved on that signature, and the vehicle's
 *  next service is shown. Reads and writes are stand-ins; the screen is real. */
const JOB = {
  id: 'JC-DELIVER',
  _id: '01JOB0000000000000DELIVER',
  cust: 'Hind',
  veh: 'Lexus ES',
  svc: 'repair',
  st: 'completed',
  pr: 'medium',
  stage: 'delivery',
  vehicleId: '01VEH00000000000000000001',
  belongings: ['sunglasses', 'spare_key'],
}
const state = vi.hoisted(() => ({
  job: undefined as Record<string, unknown> | undefined,
  loading: false,
  rows: {} as Record<string, Record<string, unknown>[]>,
  asked: [] as { key: string; enabled: boolean }[],
}))
const { patchSignoff, uploadDeliverySignature, fetchServiceReminders, transitionJob } = vi.hoisted(() => ({
  patchSignoff: vi.fn(),
  uploadDeliverySignature: vi.fn(),
  fetchServiceReminders: vi.fn(),
  transitionJob: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  const settled = { isLoading: false, isError: false, error: null, refetch: vi.fn() }
  return {
    ...actual,
    useRecord: () => ({ ...settled, data: state.job, isLoading: state.loading }),
    useCollection: (key: string, _query?: unknown, opts?: { enabled?: boolean }) => {
      const enabled = opts?.enabled ?? true
      state.asked.push({ key, enabled })
      return { ...settled, data: enabled ? (state.rows[key] ?? []) : undefined }
    },
    useUpdate: () => ({ mutateAsync: patchSignoff, isPending: false }),
  }
})
vi.mock('@/screens/workshop/delivery-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/delivery-api')>()
  return { ...actual, uploadDeliverySignature, fetchServiceReminders }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob }
})
vi.mock('@/data/useAuthenticatedMedia', () => ({ useAuthenticatedMediaUrl: () => ({ src: undefined }) }))

const { WorkshopDelivery } = await import('@/screens/workshop/WorkshopDelivery')
const { RepositoryError } = await import('@/data/repository')

const SIGNOFF = {
  _id: '01SIGN0000000000000000001',
  jobCardId: JOB._id,
  signedByName: 'Hind',
  agreedAt: '2026-12-20T10:00:00.000Z',
  checklist: {},
  odometerOut: null,
  url: null,
}
const invoice = (code: string, over: Record<string, unknown> = {}) => ({
  _id: `01${code}`,
  id: code,
  cust: 'Hind',
  amount: 'SAR 115',
  due: '2026-12-31',
  status: 'unpaid',
  subtotalHalalas: 10_000,
  taxHalalas: 1_500,
  totalHalalas: 11_500,
  balanceHalalas: 11_500,
  ...over,
})

const CHECKS = [
  'Customer notified',
  'Work explained to customer',
  'Old parts handed over',
  'Belongings returned',
  'Final walk-around',
  'Keys handed over',
]

const open = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: `/workshop-delivery?id=${JOB.id}`, ...options })

const pad = () => screen.getByRole('application', { name: /Sign here/ })
function sign() {
  fireEvent.pointerDown(pad(), { clientX: 20, clientY: 40 })
  fireEvent.pointerMove(pad(), { clientX: 60, clientY: 20 })
  fireEvent.pointerUp(pad())
}
const confirmButton = () => screen.getByRole('button', { name: 'Confirm Signature' })

beforeEach(() => {
  for (const mock of [patchSignoff, uploadDeliverySignature, fetchServiceReminders, transitionJob]) mock.mockReset()
  patchSignoff.mockResolvedValue({})
  uploadDeliverySignature.mockResolvedValue(SIGNOFF)
  fetchServiceReminders.mockResolvedValue([])
  transitionJob.mockResolvedValue({})
  state.job = { ...JOB }
  state.loading = false
  state.rows = {}
  state.asked = []
  HTMLCanvasElement.prototype.toBlob = function toBlob(done: BlobCallback) {
    done(new Blob(['ink'], { type: 'image/png' }))
  }
})

describe('signing on the desk', () => {
  it('saves what was drawn against this card', async () => {
    open()
    expect(confirmButton()).toBeDisabled()
    sign()
    await userEvent.click(confirmButton())
    expect(uploadDeliverySignature).toHaveBeenCalledWith(JOB.id, expect.any(Blob))
    expect(await screen.findByText('Signature captured')).toBeInTheDocument()
  })

  it('sizes the pad to its box when the pad appears only after the card has loaded', () => {
    const box = vi
      .spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 480, bottom: 120, width: 480, height: 120 } as DOMRect)
    try {
      state.loading = true
      let refresh = () => {}
      const Desk = () => {
        refresh = useReducer((n: number) => n + 1, 0)[1]
        return <WorkshopDelivery />
      }
      renderWithProviders(<Desk />, { role: 'advisor', route: `/workshop-delivery?id=${JOB.id}` })
      expect(screen.queryByRole('application')).not.toBeInTheDocument()
      state.loading = false
      act(() => refresh())
      const canvas = pad() as HTMLCanvasElement
      /* A canvas nobody sized keeps the browser's 300 × 150 store, which
       * stretches the signature and drops what is drawn past its edge. */
      expect([canvas.width, canvas.height]).toEqual([480, 120])
    } finally {
      box.mockRestore()
    }
  })

  it('takes no signature for a car that has not reached delivery', () => {
    state.job = { ...JOB, stage: 'repair' }
    open()
    sign()
    expect(screen.getByText('The customer signs once the vehicle reaches delivery.')).toBeInTheDocument()
    expect(confirmButton()).toBeDisabled()
  })

  it('says an earlier signature is the one kept', async () => {
    uploadDeliverySignature.mockRejectedValue(new RepositoryError('conflict', 'Already captured.'))
    open()
    sign()
    await userEvent.click(confirmButton())
    expect(await screen.findByText(/That one is kept/)).toBeInTheDocument()
    expect(screen.queryByText('Signature captured')).not.toBeInTheDocument()
  })

  it('shows a refusal in the reader’s language and keeps the ink', async () => {
    const refusal = new RepositoryError('rule_violated', 'English words.')
    Object.assign(refusal, { messages: { en: 'English words.', ar: 'كلمات عربية.' } })
    uploadDeliverySignature.mockRejectedValue(refusal)
    open({ language: 'ar' })
    const canvas = screen.getByRole('application')
    fireEvent.pointerDown(canvas, { clientX: 20, clientY: 40 })
    fireEvent.pointerUp(canvas)
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد التوقيع' }))
    expect(await screen.findByText('كلمات عربية.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'تأكيد التوقيع' })).toBeEnabled()
  })

  it('offers no pad to a role that may not deliver', () => {
    open({ role: 'frontdesk' })
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
    expect(screen.getByText('No signature captured yet')).toBeInTheDocument()
  })
})

describe('the handover checks', () => {
  it('saves the six on the signature, then moves the card on', async () => {
    state.rows.deliverySignoffs = [SIGNOFF]
    open()
    for (const name of CHECKS) await userEvent.click(screen.getByRole('checkbox', { name }))
    expect(screen.getByText('6 / 6')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Complete Delivery/ }))
    await waitFor(() => expect(transitionJob).toHaveBeenCalled())
    expect(patchSignoff).toHaveBeenCalledWith({
      id: SIGNOFF._id,
      patch: {
        checklist: {
          customerNotified: true,
          workExplained: true,
          oldPartsReturned: true,
          belongingsReturned: true,
          finalWalkAround: true,
          keysReturned: true,
        },
        odometerOut: null,
      },
    })
  })

  it('keeps the ticks when the signature arrives, and refuses delivery until it is confirmed', async () => {
    open()
    for (const name of CHECKS) await userEvent.click(screen.getByRole('checkbox', { name }))
    sign()
    await userEvent.click(screen.getByRole('button', { name: /Complete Delivery/ }))
    expect(await screen.findByText('Confirm the customer’s signature first.')).toBeInTheDocument()
    expect(patchSignoff).not.toHaveBeenCalled()
    state.rows.deliverySignoffs = [SIGNOFF]
    await userEvent.click(confirmButton())
    expect(await screen.findByText('Signed')).toBeInTheDocument()
    expect(screen.getByText('6 / 6')).toBeInTheDocument()
  })

  it('names what the customer left in the car beside returning it', () => {
    open()
    expect(screen.getByRole('checkbox', { name: 'Belongings returned' })).toHaveAccessibleDescription(
      'Recorded on arrival: Sunglasses · Spare key',
    )
  })
})

describe('the money and the next service', () => {
  const estimate = (code: string) => ({ _id: `01${code}`, id: code, status: 'approved', totalHalalas: 11_500 })
  const outstanding = 'The invoice is still to be raised or issued.'

  it('offers no second invoice for a card one already bills, though it names no estimate', () => {
    state.rows = { invoices: [invoice('INV-1', { status: 'paid', balanceHalalas: 0 })], estimates: [estimate('EST-1')] }
    open({ role: 'owner' })
    expect(screen.queryByText(outstanding)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Raise invoice' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Check that the invoice covers/)).not.toBeInTheDocument()
    expect(screen.getByText('Every invoice on this job card is settled.')).toBeInTheDocument()
  })

  it.each(['cancelled', 'credited'])('offers the invoice again once the first is %s', (status) => {
    state.rows = {
      invoices: [invoice('INV-1', { status, balanceHalalas: 0, estimateId: '01EST-1' })],
      estimates: [estimate('EST-1')],
    }
    open({ role: 'owner' })
    expect(screen.getByText(outstanding)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Raise invoice' })).toBeInTheDocument()
  })

  it('names an approved estimate the invoice may not cover', () => {
    state.rows = {
      invoices: [invoice('INV-1', { estimateId: '01EST-1' })],
      estimates: [estimate('EST-1'), estimate('EST-2')],
    }
    open({ role: 'owner' })
    const note = screen.getByText(/Check that the invoice covers every approved estimate/)
    expect(note).toHaveTextContent('INV-1 · EST-2')
    expect(note).not.toHaveTextContent('EST-1')
    expect(screen.queryByRole('button', { name: 'Raise invoice' })).not.toBeInTheDocument()
  })

  it('leads each invoice with what is owed, and a draft with nothing', () => {
    state.rows.invoices = [invoice('INV-1'), invoice('INV-2', { balanceHalalas: 4_000 }), invoice('INV-3', { status: 'draft' })]
    open()
    expect(screen.getAllByText('Amount due incl. VAT')).toHaveLength(2)
    expect(screen.getAllByText('What the ledger does')).toHaveLength(1)
    expect(screen.getAllByText('INV-2').length).toBeGreaterThan(0)
  })

  it.each(['cancelled', 'rejected', 'pending_clearance', 'credited'])('asks for no money on an invoice that is %s', (status) => {
    state.rows.invoices = [invoice('INV-1', { status })]
    open()
    expect(screen.getAllByText('INV-1').length).toBeGreaterThan(0)
    /* Neither the preview's headline nor the billing list's own line. */
    expect(screen.queryByText(/Amount due/)).not.toBeInTheDocument()
  })

  it('says a paid invoice owes nothing', () => {
    state.rows.invoices = [invoice('INV-1', { status: 'paid', balanceHalalas: 0 })]
    open()
    expect(screen.getByText('Amount due incl. VAT')).toBeInTheDocument()
  })

  it('shows the reminder that is due before one that is pending', async () => {
    fetchServiceReminders.mockResolvedValue([
      { id: 'r1', vehicleId: JOB.vehicleId, serviceType: 'Brake check', dueKm: null, dueDate: '2027-05-01', status: 'pending' },
      { id: 'r2', vehicleId: JOB.vehicleId, serviceType: 'Oil change', dueKm: 58_210, dueDate: '2027-02-01', status: 'due' },
    ])
    open()
    expect(await screen.findByText('Oil change')).toBeInTheDocument()
    expect(screen.getByText('58,210 km')).toBeInTheDocument()
    expect(screen.getByText('Or by')).toBeInTheDocument()
    expect(screen.queryByText('Brake check')).not.toBeInTheDocument()
    expect(fetchServiceReminders).toHaveBeenCalledWith(JOB.vehicleId)
  })

  it('claims nothing is missing while the card is still loading', () => {
    state.job = undefined
    state.loading = true
    open()
    expect(state.asked.filter((read) => read.enabled && read.key !== 'orgSettings').map((read) => read.key)).toEqual([])
    const main = within(document.body)
    for (const claim of ['No invoice yet', 'No signature captured yet', /No approved estimate/]) {
      expect(main.queryByText(claim)).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
  })
})
