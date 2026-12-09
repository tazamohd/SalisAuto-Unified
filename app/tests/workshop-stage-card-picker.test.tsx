import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import type { FloorColumn } from '@/screens/workshop-ops/floor-jobs'

/** The card picker a bare stage screen shows reads the floor board's own
 *  per-stage query, not page 1 of the whole job collection. Page 1 is the
 *  oldest 25 cards; once those were delivered or cancelled the picker said
 *  "no open job cards" while the workshop still had cars on the floor. */
const floor = vi.hoisted(() => ({
  result: {
    columns: [] as FloorColumn[],
    isLoading: false,
    error: null as Error | null,
    refetch: () => undefined,
  },
}))

vi.mock('@/screens/workshop-ops/floor-jobs', () => ({ useFloorJobs: () => floor.result }))

const { StageCardPicker } = await import('@/screens/workshop/StageCardPicker')

const column = (rows: FloorColumn['rows']): FloorColumn => ({ rows, total: rows.length, totalIsLowerBound: false })

describe('StageCardPicker', () => {
  it('lists the cards still on the floor, each linking back into the same stage screen', async () => {
    floor.result = {
      ...floor.result,
      error: null,
      columns: [
        column([{ id: 'JC-0301', cust: 'Fahad', veh: 'Camry 2021', st: 'in_progress', stage: 'checkin' } as never]),
        column([]),
        column([{ id: 'JC-0302', cust: 'Noura', veh: 'Sonata 2020', st: 'pending', stage: 'qc' } as never]),
      ],
    }
    renderWithProviders(<StageCardPicker />, { route: '/workshop-qc', role: 'manager' })

    expect(await screen.findByRole('link', { name: /JC-0301/ })).toHaveAttribute('href', '/workshop-qc?id=JC-0301')
    expect(screen.getByRole('link', { name: /JC-0302/ })).toHaveAttribute('href', '/workshop-qc?id=JC-0302')
    expect(screen.queryByText('No open job cards on the board.')).not.toBeInTheDocument()
  })

  it('says the board is empty only when no stage holds a card', async () => {
    floor.result = { ...floor.result, error: null, columns: [column([]), column([])] }
    renderWithProviders(<StageCardPicker />, { route: '/workshop-qc', role: 'manager' })
    expect(await screen.findByText('No open job cards on the board.')).toBeInTheDocument()
  })

  it('shows a failed read as an error with a retry, never as an empty board', async () => {
    floor.result = { ...floor.result, columns: [], error: new Error('Network down') }
    renderWithProviders(<StageCardPicker />, { route: '/workshop-qc', role: 'manager' })
    /* The raw error text never reaches the screen; the translated line does. */
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument()
    expect(screen.queryByText('Network down')).not.toBeInTheDocument()
    expect(screen.queryByText('No open job cards on the board.')).not.toBeInTheDocument()
  })
})
