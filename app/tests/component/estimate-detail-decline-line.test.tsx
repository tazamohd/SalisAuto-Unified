import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { renderWithProviders } from '../helpers/render'

/** Declining one line takes it off the estimate: it leaves the lines and the
 *  total, and is listed as declined so it does not simply vanish. */
const h = vi.hoisted(() => ({
  estimate: {} as Record<string, unknown>,
  lines: [] as Record<string, unknown>[],
  declined: [] as Record<string, unknown>[],
  decline: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    repository: {
      ...mod.repository,
      estimates: { ...mod.repository.estimates, get: () => Promise.resolve(h.estimate) },
      declinedJobs: {
        ...mod.repository.declinedJobs,
        list: () =>
          Promise.resolve({
            rows: h.declined,
            page: { page: 1, pageSize: 200, total: h.declined.length, totalPages: 1 },
          }),
      },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...mod,
    fetchEstimateLines: () => Promise.resolve({ rows: h.lines }),
    declineEstimateLine: h.decline,
  }
})

const line = (id: string, description: string, unitPriceHalalas: number) => ({
  id,
  description,
  kind: 'labour',
  qty: 1,
  unitPriceHalalas,
  partSku: null,
})

beforeEach(() => {
  h.estimate = {
    _id: 'id-1',
    id: 'EST-9101',
    cust: 'Ahmed',
    veh: 'Toyota Camry',
    amount: '345.00 SAR',
    status: 'sent',
    subtotalHalalas: 30_000,
    taxHalalas: 4_500,
    discountHalalas: 0,
    totalHalalas: 34_500,
  }
  h.lines = [line('l1', 'Front pads', 20_000), line('l2', 'Rear pads', 10_000)]
  h.declined = []
  h.decline.mockReset()
  h.decline.mockImplementation(() => {
    h.lines = h.lines.slice(0, 1)
    h.estimate = { ...h.estimate, amount: '230.00 SAR', subtotalHalalas: 20_000, taxHalalas: 3_000, totalHalalas: 23_000 }
    h.declined = [
      { _id: 'd1', estimateId: 'id-1', estimateLineId: 'l2', description: 'Rear pads', valueHalalas: 10_000, status: 'declined' },
    ]
    return Promise.resolve({})
  })
})

const open = () => renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-9101' })

describe('EstimateDetail — declining a line', () => {
  it('says what will happen, then shows the lower total and the line as taken off', async () => {
    const user = userEvent.setup()
    open()
    const buttons = await screen.findAllByRole('button', { name: 'Decline this line' })
    expect(buttons).toHaveLength(2)
    await user.click(buttons[1]!)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Rear pads. It comes off the estimate, the total goes down')
    expect(dialog).toHaveTextContent('An approval link already sent stops working')
    await user.click(within(dialog).getByRole('button', { name: 'Decline line' }))

    expect(h.decline).toHaveBeenCalledWith('id-1', 'l2', expect.anything())
    const heading = await screen.findByRole('heading', { name: 'Declined and taken off' })
    expect(within(heading.closest('section')!).getByText('Rear pads')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText(/230\.00\s*SAR/).length).toBeGreaterThan(0))
    expect(screen.queryByText(/345\.00\s*SAR/)).toBeNull()
    /* One line is left, so the whole estimate is the thing to decline. */
    expect(screen.queryByRole('button', { name: 'Decline this line' })).toBeNull()
  })

  it('takes off a line that was declined while still on the estimate', async () => {
    h.declined = [
      { _id: 'd0', estimateId: 'id-1', estimateLineId: 'l2', description: 'Rear pads', valueHalalas: 10_000, status: 'declined' },
    ]
    open()
    expect(await screen.findByRole('button', { name: 'Take off' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Decline this line' })).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: 'Declined and taken off' })).toBeNull()
  })

  it('offers it on no line once the customer has signed', async () => {
    h.estimate = { ...h.estimate, customerSignedAt: '2026-12-20T10:00:00Z' }
    open()
    await screen.findByText('Front pads')
    expect(screen.queryByRole('button', { name: 'Decline this line' })).toBeNull()
  })
})
