import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianKB } from '@/screens/workshop/TechnicianKB'
import { arabic, renderWithProviders } from '../helpers/render'

/** The knowledge base is the whole procedure library, not the API's default
 *  page of 25 rows.
 *
 *  The repository here pages like the live API — 25 rows a page unless the
 *  caller asks for more — so a screen that read page one only would leave a
 *  procedure past row 25 unfindable, and this suite would fail exactly where
 *  the product did. The library holds thirty procedures; the one at row 26 has
 *  a title no other row carries.
 */
const h = vi.hoisted(() => ({
  procedures: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: { page?: number; pageSize?: number } = {}) {
      const rows = key === 'kbProcedures' ? h.procedures : []
      const pageSize = query.pageSize ?? 25
      const page = query.page ?? 1
      const start = (page - 1) * pageSize
      return {
        rows: rows.slice(start, start + pageSize),
        page: {
          page,
          pageSize,
          total: rows.length,
          totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        },
      }
    },
    async get(id: string) {
      const row = h.procedures.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async update() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async delete() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

/** Thirty procedures; row 26 carries a title of its own. */
function procedure(index: number) {
  const last = index === 25
  return {
    _id: `KB${String(index + 1).padStart(3, '0')}`,
    id: `PRC-${String(1000 + index)}`,
    title: last ? 'Rear differential fluid change' : `Workshop procedure ${index + 1}`,
    ar: last ? 'تغيير زيت المحور الخلفي' : `إجراء الورشة ${index + 1}`,
    cat: index % 2 === 0 ? 'Brakes' : 'Engine',
    make: 'Toyota Camry 2018-2024',
    mins: 60,
    torque: 'Caliper bolt 34 N·m',
    ar_torque: 'مسمار الكماشة 34 نيوتن·م',
    steps: 9,
    views: 1204,
    tsb: false,
  }
}

const UNIQUE = 'Rear differential fluid change'
const UNIQUE_AR = 'تغيير زيت المحور الخلفي'

beforeEach(() => {
  h.procedures = Array.from({ length: 30 }, (_, index) => procedure(index))
})

describe('the technician knowledge base searches the whole library', () => {
  it('finds a procedure that sits past the first page of twenty-five', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })

    const library = await screen.findByRole('radiogroup', { name: 'Repair guides' })
    // The library holds every procedure, not the first page of them.
    expect(within(library).getAllByRole('radio')).toHaveLength(30)

    await user.type(screen.getByPlaceholderText(/Search by procedure/), 'Rear differential fluid')

    const found = await within(library).findByText(UNIQUE)
    expect(found).toBeInTheDocument()
    // The search narrows to the one that matches.
    expect(within(library).getAllByRole('radio')).toHaveLength(1)
  })

  it('restores the whole library when the search is cleared', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })

    const library = await screen.findByRole('radiogroup', { name: 'Repair guides' })
    const search = screen.getByPlaceholderText(/Search by procedure/)
    await user.type(search, 'Rear differential fluid')
    await within(library).findByText(UNIQUE)

    await user.clear(search)

    await waitForRows(library, 30)
    expect(within(library).getByText('Workshop procedure 1')).toBeInTheDocument()
  })

  it('shows the no-results state when nothing matches', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })

    await user.type(screen.getByPlaceholderText(/Search by procedure/), 'zzz-no-such-procedure')

    expect(await screen.findByText('Nothing matches')).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Repair guides' })).not.toBeInTheDocument()
  })

  it('counts the procedures the server holds, not the page it read', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    expect(await screen.findByRole('heading', { name: 'Library · 30' })).toBeInTheDocument()
  })
})

describe('the technician knowledge base in Arabic', () => {
  it('finds a procedure by its Arabic title, past the first page', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician', language: 'ar' })

    const library = await screen.findByRole('radiogroup', { name: arabic('Repair guides') })
    await user.type(screen.getByPlaceholderText(arabic('Search by procedure, code, or vehicle...')), 'المحور')

    expect(await within(library).findByText(UNIQUE_AR)).toBeInTheDocument()
    expect(within(library).getAllByRole('radio')).toHaveLength(1)
  })

  it('shows the Arabic empty state', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician', language: 'ar' })

    await user.type(
      screen.getByPlaceholderText(arabic('Search by procedure, code, or vehicle...')),
      'zzz-no-such-procedure',
    )
    expect(await screen.findByText(arabic('Nothing matches'))).toBeInTheDocument()
    expect(arabic('Nothing matches')).not.toBe('Nothing matches')
  })
})

/** Waits until the library holds `count` rows again. */
async function waitForRows(library: HTMLElement, count: number): Promise<void> {
  await waitFor(() => expect(within(library).getAllByRole('radio')).toHaveLength(count))
}
