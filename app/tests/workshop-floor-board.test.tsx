import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { FloorBoard } from '@/screens/workshop-ops/FloorBoard'

/** `FloorBoard` (workshop-ops/FloorBoard.tsx).
 *
 *  Fixture mode (no `VITE_API_URL`): the design rows carry no `stage`, so every
 *  car still on the floor sits in Check-In, a delivered car is gone from the
 *  board, and the two blocked-work tiles show a dash and a note because there
 *  is no blocked-work list to count from — never a zero that reads as "nothing is
 *  waiting".
 */

describe('FloorBoard', () => {
  it('puts every stage-less fixture job in Check-In and leaves the delivered one off', async () => {
    renderScreen(FloorBoard, { role: 'manager' })

    const checkIn = await screen.findByRole('region', { name: 'Check-In' })
    expect(within(checkIn).getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(within(checkIn).getByText('Hyundai Sonata 2023')).toBeInTheDocument()
    expect(screen.queryByText('Ford Explorer 2022')).toBeNull()

    for (const stage of ['Inspection', 'Estimate', 'Repair', 'Quality Check', 'Delivery']) {
      expect(screen.getByRole('heading', { name: stage })).toBeInTheDocument()
    }
  })

  it('counts the cars on the floor and does not invent blocked-work figures without the API', async () => {
    renderScreen(FloorBoard, { role: 'manager' })

    await screen.findByText('Toyota Camry 2022')
    // The KPI card, a group named by its label.
    const onFloor = screen.getByRole('group', { name: 'On the floor' })
    expect(within(onFloor).getByText('4')).toBeInTheDocument()
    // User wording, never «API» (e2e/not-available.ts DEVELOPER_TEXT).
    expect(screen.getByText(/recorded on the workshop server; this build is not connected to it/)).toBeInTheDocument()
  })

  it('links each card to its job card', async () => {
    renderScreen(FloorBoard, { role: 'manager' })

    const card = (await screen.findByText('Toyota Camry 2022')).closest('a')!
    expect(card).toHaveAttribute('href', '/job-card-detail?id=A3F8B2C1')
  })

  it('hides the check-in action from a role that cannot open a job card', async () => {
    renderScreen(FloorBoard, { role: 'technician' })

    await screen.findByRole('heading', { level: 1, name: 'Floor Board' })
    expect(screen.queryByRole('button', { name: /Check in a vehicle/ })).toBeNull()
  })
})
