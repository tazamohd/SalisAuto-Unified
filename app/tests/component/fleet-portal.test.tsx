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
  customerName: 'Driver One',
  totalHalalas: 396_750,
  overLimitHalalas: 246_750,
  notes: null,
  lines: [{ description: 'A/C compressor', descriptionAr: null, qty: 1, unitPriceHalalas: 396_750 }],
  openQuestions: 0,
}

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
  inWorkshop: [{ jobCardId: 'J1', vehicleLabel: 'Patrol', customerName: 'Driver One', status: 'in_progress' }],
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
    expect(await screen.findByText('Hyundai Elantra 2022')).toBeInTheDocument()
    expect(screen.getAllByText('3,967.50 SAR').length).toBeGreaterThan(0)
    expect(screen.getByText('Patrol')).toBeInTheDocument()
    expect(screen.getByText('13,305.50 SAR')).toBeInTheDocument()
    expect(screen.getByText('16,694.50 SAR')).toBeInTheDocument()
  })

  it('shows a line per unit, never a total the browser multiplied', async () => {
    live.api = {
      fleetOverview: vi.fn(async () =>
        overview({
          awaiting: [{ ...estimate, lines: [{ description: 'Labour', descriptionAr: null, qty: 3, unitPriceHalalas: 13_500 }] }],
        }),
      ),
    }
    await renderPortal()
    const line = (await screen.findByText('Labour')).closest('li')!
    expect(line).toHaveTextContent('3 ×')
    expect(line).toHaveTextContent('135.00 SAR')
    expect(line).not.toHaveTextContent('405.00')
  })

  it('keeps the board regions the portal route does not expose, as not available', async () => {
    live.api = { fleetOverview: vi.fn(async () => overview()) }
    await renderPortal()
    await screen.findByText('Hyundai Elantra 2022')
    for (const region of ['Invoices', 'Pay', 'Upcoming group maintenance', 'Attachments']) {
      expect(screen.getByRole('group', { name: new RegExp(`^${region} · Not available yet$`) })).toBeInTheDocument()
    }
    // «Pay» is a not-available region, never a control that could start a payment.
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument()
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
    await user.click(within(group).getByRole('radio', { name: 'Decline' }))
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
            { jobCardId: 'J1', vehicleLabel: 'Patrol', customerName: 'Driver One', status: 'in_progress' },
            { jobCardId: 'J2', vehicleLabel: 'Accent', customerName: 'Driver Two', status: 'waiting' },
          ],
        }),
      ),
    }
    await renderPortal()
    const heading = await screen.findByRole('heading', { level: 2, name: /In the workshop now/ })
    expect(heading).toHaveTextContent('2')
    // The overview sends no plate: each row keeps the slot and says so.
    const plates = screen.getAllByRole('group', { name: 'Plate' })
    expect(plates).toHaveLength(2)
    for (const plate of plates) expect(plate).toHaveTextContent('The workshop overview does not send the plate.')
    expect(screen.getByText(/Good (morning|afternoon|evening).* · Riyadh Logistics$/)).toBeInTheDocument()
  })

  it('sends an approval with only the decision', async () => {
    const user = userEvent.setup()
    const decide = vi.fn(async () => ({ estimateId: 'EST1', decision: 'approved', decidedAt: '2026-11-01T00:00:00Z', replayed: false, overBudget: false }))
    live.api = { fleetOverview: vi.fn(async () => overview()), fleetDecide: decide }
    await renderPortal()
    const group = await screen.findByRole('radiogroup')
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.click(within(group).getByRole('radio', { name: 'Approve' }))
    await user.click(send)
    await waitFor(() => expect(decide).toHaveBeenCalledWith('EST1', { decision: 'approve' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Approved')
  })

  it('will not send a question that asks nothing, and sends the text when it does', async () => {
    const user = userEvent.setup()
    const decide = vi.fn(async () => ({ estimateId: 'EST1', decision: 'question', decidedAt: '2026-11-01T00:00:00Z', replayed: false, overBudget: false }))
    live.api = { fleetOverview: vi.fn(async () => overview()), fleetDecide: decide }
    await renderPortal()
    const group = await screen.findByRole('radiogroup')
    await user.click(within(group).getByRole('radio', { name: 'Ask the workshop a question' }))
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'Is it OEM?')
    expect(send).toBeEnabled()
    await user.click(send)
    await waitFor(() => expect(decide).toHaveBeenCalledWith('EST1', { decision: 'ask', note: 'Is it OEM?' }))
  })
})
