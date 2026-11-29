import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Technicians } from '@/screens/registry/Registries'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The technician registry (`D-Technicians`).
 *
 *  The registry is searched and paged on the server (`useRegistryPage`), so
 *  the test drives it through the collection seam and pins the row it prints,
 *  the emptiness it reports and the refusal it shows when the read fails.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectList: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      if (h.rejectList) throw h.rejectList
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW1', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const TECH = {
  _id: 'TECH-1',
  name: 'Yousef Al-Otaibi',
  specialty: 'Engine & Diagnostics',
  jobs: 5,
  rating: '4.9',
}

beforeEach(() => {
  h.rows = { technicians: [{ ...TECH }] }
  h.rejectList = null
})

describe('Technician registry', () => {
  it('prints the technicians the server holds, with their specialty and rating', async () => {
    renderWithProviders(<Technicians />, { role: 'owner' })

    expect(await screen.findByText('Yousef Al-Otaibi')).toBeInTheDocument()
    expect(screen.getByText('Engine & Diagnostics')).toBeInTheDocument()
    expect(screen.getByText('4.9')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('offers a role that may add technicians the button that does it', async () => {
    renderWithProviders(<Technicians />, { role: 'owner' })
    await screen.findByText('Yousef Al-Otaibi')

    expect(screen.getByRole('button', { name: /Add Technician/ })).toBeInTheDocument()
  })

  it('says there are no technicians yet when the registry is empty', async () => {
    h.rows = { technicians: [] }
    renderWithProviders(<Technicians />, { role: 'owner' })

    expect(await screen.findByText('No technicians yet')).toBeInTheDocument()
    expect(screen.getByText('Add technicians to assign work.')).toBeInTheDocument()
    expect(screen.queryByText('Yousef Al-Otaibi')).not.toBeInTheDocument()
  })

  it('shows the load error when the registry cannot be read', async () => {
    h.rejectList = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<Technicians />, { role: 'owner' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(screen.queryByText('No technicians yet')).not.toBeInTheDocument()
  })

  it('hides the add-technician button from a role that may not add one', async () => {
    renderWithProviders(<Technicians />, { role: 'technician' })
    await screen.findByText('Yousef Al-Otaibi')

    expect(screen.queryByRole('button', { name: /Add Technician/ })).not.toBeInTheDocument()
  })
})
