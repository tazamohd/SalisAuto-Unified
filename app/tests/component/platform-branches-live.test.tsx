import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

const source = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  loading: false,
  error: null as null | { message: string; code: string },
  refetch: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => ({
  ...await original<typeof import('@/data/repository')>(),
  isLive: true,
}))
vi.mock('@/data/useCollection', async (original) => ({
  ...await original<typeof import('@/data/useCollection')>(),
  useCollection: () => ({
    data: source.rows,
    isLoading: source.loading,
    isError: source.error !== null,
    error: source.error,
    refetch: source.refetch,
  }),
}))

beforeEach(() => {
  source.rows = []
  source.loading = false
  source.error = null
  source.refetch.mockClear()
})

describe('Branches — live data boundary', () => {
  it('renders an empty live response without demo branches or invented revenue', async () => {
    const { Branches } = await import('@/screens/admin/Branches')
    renderWithProviders(<Branches />, { role: 'owner' })
    expect(screen.getByText('No branches found')).toBeInTheDocument()
    for (const fabricated of ['Riyadh Main', 'Riyadh North', 'Jeddah Branch', 'Dammam Branch', '485K SAR', 'Monthly Revenue']) {
      expect(screen.queryByText(fabricated)).toBeNull()
    }
  })

  it('keeps server failure separate from an empty branch list', async () => {
    source.error = { code: 'internal', message: 'Branch service unavailable' }
    const { Branches } = await import('@/screens/admin/Branches')
    renderWithProviders(<Branches />, { role: 'owner' })
    expect(screen.getByText('Branch service unavailable')).toBeInTheDocument()
    expect(screen.queryByText('No branches found')).toBeNull()
    expect(screen.queryByText('Riyadh Main')).toBeNull()
  })
})
