import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The RepairGuide board: one guide in full beside the library, all from
 *  `kbProcedures`; nothing the collection does not hold is drawn. */
const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], isLoading: false, isError: false }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: () => ({
      data: state.isLoading || state.isError ? undefined : state.rows,
      isLoading: state.isLoading,
      isError: state.isError,
      error: state.isError ? { message: 'The server could not be reached.' } : null,
      refetch: vi.fn(),
    }),
  }
})

const { RepairGuide } = await import('@/screens/workshop/RepairGuide')

const guide = (over: Record<string, unknown>) => ({
  id: 'KB-1', title: 'Front brake pads', ar: 'فحمات الفرامل الأمامية', make: 'Toyota', cat: 'Brakes',
  mins: 72, steps: 7, torque: '25 N·m', ar_torque: '25 نيوتن.م', tsb: false, views: 3, ...over,
})

describe('RepairGuide', () => {
  it('shows the first guide with its real specs and the library beside it', () => {
    state.rows = [guide({}), guide({ id: 'KB-2', title: 'ATF change', make: 'Honda', torque: '39 N·m' })]
    renderWithProviders(<RepairGuide />, { role: 'technician' })
    expect(screen.getByRole('heading', { level: 1, name: 'Front brake pads' })).toBeInTheDocument()
    expect(screen.getByText('25 N·m')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ATF change/ })).toBeInTheDocument()
    expect(screen.queryByText(/Caliper bolts/)).toBeNull()
  })

  it('switches the guide in view from the library and filters it by search', () => {
    state.rows = [guide({}), guide({ id: 'KB-2', title: 'ATF change', make: 'Honda', torque: '39 N·m' })]
    renderWithProviders(<RepairGuide />, { role: 'technician' })
    fireEvent.click(screen.getByRole('button', { name: /ATF change/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'ATF change' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } })
    expect(screen.getByText('No guides match')).toBeInTheDocument()
  })

  it('covers loading, error and empty', () => {
    state.rows = []
    renderWithProviders(<RepairGuide />, { role: 'technician' })
    expect(screen.getByText('No repair guides yet')).toBeInTheDocument()
    state.isLoading = true
    renderWithProviders(<RepairGuide />, { role: 'technician' })
    expect(screen.getByText('Loading procedures...')).toBeInTheDocument()
    state.isLoading = false
    state.isError = true
    renderWithProviders(<RepairGuide />, { role: 'technician' })
    expect(screen.getByText('The server could not be reached.')).toBeInTheDocument()
    state.isError = false
  })
})
