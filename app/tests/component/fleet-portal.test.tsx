import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { FleetPortal } from '@/screens/registry/FleetPortal'

/** The fleet manager's portal. It reads `fleetPortalApi` — the HTTP client or
 *  nothing — so these pin: the fixture build says it is not connected and draws
 *  none of the board's figures; money is the server's integer halalas, shown
 *  as sent; an over-budget fleet shows a negative remainder rather than a
 *  clamped one; and a decision sends exactly what was picked, a question
 *  needing its text. */

const live = vi.hoisted(() => ({ api: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get fleetPortalApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const estimate = {
  estimateId: 'EST1',
  code: 'EST-0042',
  vehicleLabel: 'Hyundai Elantra 2022',
  plate: 'RUH 6631',
  complaint: 'The A/C does not cool',
  customerName: 'Driver One',
  subtotalHalalas: 345_000,
  discountHalalas: 0,
  taxHalalas: 51_750,
  totalHalalas: 396_750,
  overLimitHalalas: 246_750,
  notes: null,
  lines: [{ description: 'A/C compressor', descriptionAr: null, qty: 1, unitPriceHalalas: 345_000, totalHalalas: 345_000 }],
  questions: [] as Array<Record<string, unknown>>,
  openQuestions: 0,
  photoIds: [] as string[],
}

const car = (over: Record<string, unknown> = {}) => ({
  jobCardId: 'J1',
  vehicleLabel: 'Patrol',
  plate: 'JED 5512',
  customerName: 'Driver One',
  complaint: 'Brake repair',
  status: 'repair',
  state: 'repair',
  promisedAt: null,
  ...over,
})

const noInvoices = { totalHalalas: 0, overdueHalalas: 0, overdueDays: 0, invoices: [] }

const overview = (over: Record<string, unknown> = {}) => ({
  fleet: { id: 'F1', name: 'Riyadh Logistics', autoApprovalLimitHalalas: 150_000 },
  budget: {
    monthlyBudgetHalalas: 3_000_000,
    spentHalalas: 1_330_550,
    pendingHalalas: 0,
    committedHalalas: 1_330_550,
    remainingHalalas: 1_669_450,
    overBudget: false,
  },
  awaiting: [estimate],
  answers: [],
  inWorkshop: [car()],
  statement: noInvoices,
  groupVisits: [],
  ...over,
})

async function renderPortal() {
  const { FleetPortal } = await import('@/screens/registry/FleetPortal')
  return renderWithProviders(<FleetPortal />, { role: 'customer' })
}

describe('FleetPortal', () => {
  /* Without the server the board's regions keep their headings and each
   * says it is not available — rather than one bare "Not connected" card that
   * left the page with nothing but its title. */
  it('fixture build: keeps the board’s regions, each saying it is not available, and draws none of its figures', async () => {
    await renderPortal()
    for (const title of ['Awaiting your approval', 'In the workshop now', 'Monthly budget', 'Invoices']) {
      const region = await screen.findByRole('group', { name: `${title} · Not available yet` })
      expect(within(region).getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    }
    expect(document.body.textContent).not.toMatch(/3,967\.50|13,305\.50|RUH 6631/)
    expect(document.body.textContent).not.toMatch(/\bAPI\b/)
  })

  it('shows the server’s estimate, vehicles and budget as sent', async () => {
    live.api = { fleetOverview: vi.fn(async () => overview()) }
    await renderPortal()
    expect(await screen.findByRole('heading', { level: 3, name: 'Hyundai Elantra 2022 · RUH 6631' })).toBeInTheDocument()
    expect(screen.getAllByText('3,967.50 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('The A/C does not cool')).toBeInTheDocument()
    expect(screen.getByText(/Above the auto-approval limit/)).toHaveTextContent('1,500.00 SAR')
    expect(screen.getByText(/^Patrol/)).toHaveTextContent('Patrol · Brake repair')
    expect(screen.getByText('JED 5512')).toBeInTheDocument()
    expect(screen.getByText('13,305.50 SAR')).toBeInTheDocument()
    expect(screen.getByText('16,694.50 SAR')).toBeInTheDocument()
  })

  it('keeps an answer readable after the estimate stopped waiting for the fleet', async () => {
    const answer = {
      id: 'Q9', question: 'Is it OEM?', askedAt: '2026-11-01T08:00:00Z', answer: 'Yes, OEM.', answeredAt: '2026-11-02T08:00:00Z',
      estimateId: 'EST9', code: 'EST-0099', vehicleLabel: 'Kia Cerato', plate: 'RUH 9999',
    }
    live.api = { fleetOverview: vi.fn(async () => overview({ awaiting: [], answers: [answer] })) }
    await renderPortal()
    const list = await screen.findByRole('list', { name: 'The workshop answered' })
    expect(list).toHaveTextContent('Is it OEM?')
    expect(list).toHaveTextContent('Yes, OEM.')
    expect(list).toHaveTextContent('Kia Cerato · RUH 9999 · EST-0099')
  })

  /* The server's line total is not 3 × 135.00 here on purpose: a browser that
   * multiplied would print 405.00. */
  it('shows each line’s total as the server sent it, never one the browser multiplied', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          awaiting: [
            {
              ...estimate,
              discountHalalas: 1_000,
              lines: [{ description: 'Labour', descriptionAr: null, qty: 3, unitPriceHalalas: 13_500, totalHalalas: 40_400 }],
            },
          ],
        }),
      ),
    }
    await renderPortal()
    const line = (await screen.findByText(/^Labour/)).closest('li')!
    expect(line).toHaveTextContent('3 × 135.00')
    expect(line).toHaveTextContent('404.00 SAR')
    expect(line).not.toHaveTextContent('405.00')
    expect(screen.getByText('Discount').closest('li')).toHaveTextContent('-10.00 SAR')
    expect(screen.getByText('VAT').closest('li')).toHaveTextContent('517.50 SAR')
  })

  it('shows the inspection photos, four first, and the rest on request', async () => {
    const user = userEvent.setup()
    live.api = { fleetOverview: vi.fn(async () => overview({ awaiting: [{ ...estimate, photoIds: ['p1', 'p2', 'p3', 'p4', 'p5'] }] })) }
    await renderPortal()
    const list = await screen.findByRole('list', { name: 'Inspection photos' })
    expect(within(list).getAllByRole('img')).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: 'Show all photos (5)' }))
    expect(within(list).getAllByRole('img')).toHaveLength(5)
  })

  it('shows the questions already asked, with the workshop’s answer or that it is awaited', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          awaiting: [
            {
              ...estimate,
              openQuestions: 1,
              questions: [
                { id: 'Q1', question: 'Is it OEM?', askedAt: '2026-11-01T08:00:00Z', answer: 'Yes, from the agency.', answeredAt: '2026-11-01T09:00:00Z' },
                { id: 'Q2', question: 'How long?', askedAt: '2026-11-01T10:00:00Z', answer: null, answeredAt: null },
              ],
            },
          ],
        }),
      ),
    }
    await renderPortal()
    const answered = (await screen.findByText('Is it OEM?')).closest('li')!
    expect(answered).toHaveTextContent('The workshop answered')
    expect(answered).toHaveTextContent('Yes, from the agency.')
    expect(screen.getByText('How long?').closest('li')).toHaveTextContent('Waiting for the workshop to answer')
  })

  it('says where each car is, and when it was promised until it is ready', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          awaiting: [],
          inWorkshop: [
            car({ state: 'waiting_parts', promisedAt: '2026-11-02T13:00:00Z' }),
            car({ jobCardId: 'J2', plate: null, vehicleLabel: 'Accent', state: 'declined_ready', promisedAt: '2026-11-02T13:00:00Z' }),
          ],
        }),
      ),
    }
    await renderPortal()
    const waiting = (await screen.findByText(/^Patrol/)).closest('li')!
    expect(within(waiting).getByText('Waiting for parts')).toBeInTheDocument()
    expect(waiting).toHaveTextContent('Promised for')
    const ready = screen.getByText(/^Accent/).closest('li')!
    expect(within(ready).getByText('Declined · ready for pickup')).toBeInTheDocument()
    expect(ready).not.toHaveTextContent('Promised for')
  })

  it('shows the unpaid statement and the next group day as the server sent them, and no way to pay', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          statement: {
            totalHalalas: 1_842_000,
            overdueHalalas: 1_000_000,
            overdueDays: 8,
            invoices: [
              { invoiceId: 'I1', code: 'INV-0001', customerName: 'Driver One', dueDate: '2026-10-24', balanceHalalas: 1_000_000, overdueDays: 8 },
              { invoiceId: 'I2', code: 'INV-0002', customerName: 'Driver Two', dueDate: '2026-11-24', balanceHalalas: 842_000, overdueDays: 0 },
            ],
          },
          groupVisits: [
            {
              date: '2026-11-10',
              bookings: [
                { appointmentId: 'A1', vehicleLabel: 'Accent', plate: 'RUH 8841', startMinute: 600, serviceLabel: 'Oil change' },
                { appointmentId: 'A2', vehicleLabel: 'Patrol', plate: null, startMinute: 660, serviceLabel: 'Oil change' },
              ],
            },
          ],
        }),
      ),
    }
    await renderPortal()
    const statement = await screen.findByTestId('fleet-statement')
    expect(statement).toHaveTextContent('Unpaid invoices: 2 · Days overdue: 8')
    expect(statement).toHaveTextContent('18,420.00 SAR')
    expect(statement).toHaveTextContent('Overdue: 10,000.00 SAR')
    expect(screen.getByText('INV-0002').closest('li')).toHaveTextContent('8,420.00 SAR')
    const next = screen.getByRole('region', { name: 'Next group maintenance' })
    expect(next).toHaveTextContent('Vehicles: 2')
    expect(next).toHaveTextContent('Accent · RUH 8841')
    expect(next).toHaveTextContent('10:00')
    // «Pay» is a not-available note, never a control that could start a payment.
    expect(screen.getByRole('group', { name: 'Pay' })).toHaveTextContent('Not available yet')
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument()
  })

  it('with nothing owed and nothing booked, says so and offers no payment', async () => {
    live.api = { fleetOverview: vi.fn(async () => overview()) }
    await renderPortal()
    expect(await screen.findByText('No unpaid invoices')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Pay' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Next group maintenance' })).not.toBeInTheDocument()
  })

  it('shows a negative remainder and says so when the fleet is over budget', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          budget: {
            monthlyBudgetHalalas: 1_000_000,
            spentHalalas: 900_000,
            pendingHalalas: 250_000,
            committedHalalas: 1_150_000,
            remainingHalalas: -150_000,
            overBudget: true,
          },
        }),
      ),
    }
    await renderPortal()
    expect(await screen.findByText('Over this month’s budget')).toBeInTheDocument()
    expect(screen.getByText('-1,500.00 SAR')).toBeInTheDocument()
  })

  it('says plainly when no budget has been set, instead of drawing a bar', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          budget: { monthlyBudgetHalalas: null, spentHalalas: 0, pendingHalalas: 0, committedHalalas: 0, remainingHalalas: null, overBudget: false },
        }),
      ),
    }
    await renderPortal()
    expect(await screen.findByText('The workshop has not set a monthly budget for this fleet.')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('shows the empty states when nothing is waiting and nothing is in the workshop', async () => {
    live.api = { fleetOverview: vi.fn(async () => overview({ awaiting: [], inWorkshop: [] })) }
    await renderPortal()
    expect(await screen.findByText('No estimates are waiting on you')).toBeInTheDocument()
    expect(screen.getByText('No fleet vehicles are in the workshop')).toBeInTheDocument()
  })

  it('a 403 from the server is shown as an error with a retry, not as an empty portal', async () => {
    live.api = {
      fleetOverview: vi.fn(async () => {
        throw new RepositoryError('forbidden', 'This account is not a fleet portal manager.', { status: 403 })
      }),
    }
    await renderPortal()
    // The refusal in the reader's language, never the server's English sentence.
    expect(await screen.findByText('Your role cannot change this. Ask the workshop owner.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/not a fleet portal manager/)
  })

  it('a refused decision is told in the reader’s words, and the choice stays open', async () => {
    const user = userEvent.setup()
    const decide = vi.fn(async () => {
      throw new RepositoryError('rate_limited', 'Too many requests from 10.0.0.1', { status: 429 })
    })
    live.api = { fleetOverview: vi.fn(async () => overview()), fleetDecide: decide }
    await renderPortal()
    const group = await screen.findByRole('radiogroup')
    await user.click(within(group).getByRole('radio', { name: /^Decline/ }))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Too many attempts. Wait a minute and try again.')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/10\.0\.0\.1/)
    expect(screen.queryByRole('status', { name: /Declined/ })).not.toBeInTheDocument()
  })

  it('counts the vehicles in the workshop and greets the manager with today’s fleet', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          inWorkshop: [
            car(),
            car({ jobCardId: 'J2', vehicleLabel: 'Accent' }),
          ],
        }),
      ),
    }
    await renderPortal()
    const heading = await screen.findByRole('heading', { level: 2, name: /In the workshop now/ })
    expect(heading).toHaveTextContent('2')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Good (morning|afternoon|evening), \S/)
    expect(screen.getByText(/ · Riyadh Logistics$/)).toBeInTheDocument()
  })

  it('sends an approval with only the decision', async () => {
    const user = userEvent.setup()
    const decide = vi.fn(async () => ({ estimateId: 'EST1', decision: 'approved', decidedAt: '2026-11-01T00:00:00Z', replayed: false, overBudget: false }))
    live.api = { fleetOverview: vi.fn(async () => overview()), fleetDecide: decide }
    await renderPortal()
    const group = await screen.findByRole('radiogroup')
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.click(within(group).getByRole('radio', { name: /^Approve/ }))
    await user.click(send)
    await waitFor(() => expect(decide).toHaveBeenCalledWith('EST1', { decision: 'approve' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Approved')
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('keeps the card to say what was sent once the server stops listing it', async () => {
    const user = userEvent.setup()
    const read = vi.fn(async () => overview())
    live.api = {
      fleetOverview: read,
      fleetDecide: vi.fn(async () => {
        read.mockImplementation(async () => overview({ awaiting: [] }))
        return { estimateId: 'EST1', decision: 'declined', decidedAt: '2026-11-01T00:00:00Z', replayed: false, overBudget: false }
      }),
    }
    await renderPortal()
    await user.click(await screen.findByRole('radio', { name: /^Decline/ }))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('status')).toHaveTextContent('Declined. The workshop will not proceed.')
    expect(screen.getByRole('heading', { level: 3, name: /Hyundai Elantra 2022/ })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
  })

  it('will not send a question that asks nothing, and sends the text when it does', async () => {
    const user = userEvent.setup()
    const decide = vi.fn(async () => ({ estimateId: 'EST1', decision: 'question', decidedAt: '2026-11-01T00:00:00Z', replayed: false, overBudget: false }))
    live.api = { fleetOverview: vi.fn(async () => overview()), fleetDecide: decide }
    await renderPortal()
    const group = await screen.findByRole('radiogroup')
    await user.click(within(group).getByRole('radio', { name: /^Ask the workshop a question/ }))
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'Is it OEM?')
    expect(send).toBeEnabled()
    await user.click(send)
    await waitFor(() => expect(decide).toHaveBeenCalledWith('EST1', { decision: 'ask', note: 'Is it OEM?' }))
    // A question is not a decision: approve and decline stay open.
    expect(await screen.findByRole('status')).toHaveTextContent('Your question is with the workshop')
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
  })
})
