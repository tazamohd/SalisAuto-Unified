import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'
import { renderWithProviders } from '../helpers/render'

/** Codex finding 4: the line editor saves by full replace, so an editor seeded
 *  while `GET /estimates/:id/lines` is still loading — or after it failed —
 *  holds an empty set, and its next save silently deletes every existing line.
 *  These pin that neither estimate screen mounts anything savable until the
 *  lines fetch has actually succeeded: loading shows the screens' loading
 *  affordance, an error shows the standard load-error block (orange, icon,
 *  text, retry), and the editor's own controls appear only with real rows. */
const wire = vi.hoisted(() => ({
  fetchLines: null as null | ((ref: string) => Promise<{ rows: unknown[] }>),
  estimateRows: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    isLive: true,
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        list: () =>
          Promise.resolve({
            rows: wire.estimateRows,
            page: { page: 1, pageSize: 50, total: wire.estimateRows.length, totalPages: 1 },
          }),
        get: (id: string) => {
          const served = wire.estimateRows.find((r) => r.id === id || r._id === id)
          return served ? Promise.resolve(served) : mod.repository.estimates.get(id)
        },
      },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchEstimateLines: (ref: string) => wire.fetchLines!(ref),
    replaceEstimateLines: vi.fn(() => Promise.resolve({ rows: [] })),
  }
})

const { RepositoryError } = await import('@/screens/workshop/api')

const DRAFT = {
  _id: 'id-EST-7001',
  id: 'EST-7001',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  amount: '115.00 SAR',
  status: 'draft',
}

/** WorkshopEstimate shows «Edit line items» only on a sent estimate since the
 *  Vercel review of PR 316: a draft has the richer «Edit draft lines» editor,
 *  and two full-replace editors of the same lines on one screen let a save
 *  from one silently delete a line just added through the other. */
const SENT = { ...DRAFT, status: 'sent' }

const LINE = {
  id: 'line-1',
  kind: 'labour',
  description: 'Front brake pads',
  descriptionAr: null,
  qty: 1,
  unitPriceHalalas: 10_000,
  partSku: null,
}

/** A fetch that never settles — the editor's seed is still in flight. */
const pending = () => new Promise<{ rows: unknown[] }>(() => {})

const failed = () =>
  Promise.reject(new RepositoryError('network_error' as never, 'The server could not be reached.'))

afterEach(() => {
  wire.fetchLines = null
  wire.estimateRows = []
  vi.clearAllMocks()
})

describe('EstimateDetail — the line editor waits for the lines fetch (finding 4)', () => {
  it('renders no editable form while the lines are still loading', async () => {
    wire.estimateRows = [DRAFT]
    wire.fetchLines = pending
    renderWithProviders(<EstimateDetail />, { role: 'advisor', route: '/estimate-detail?id=EST-7001' })
    await screen.findByText('Edit line items')
    // The section shows the loading affordance and none of the editor's controls.
    expect(screen.getAllByText('Loading line items...').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Add line/ })).toBeNull()
    expect(screen.queryByText('Add a line')).toBeNull()
  })

  it('shows the load-error block — and nothing savable — when the fetch failed', async () => {
    wire.estimateRows = [DRAFT]
    wire.fetchLines = failed
    renderWithProviders(<EstimateDetail />, { role: 'advisor', route: '/estimate-detail?id=EST-7001' })
    await screen.findByText('Edit line items')
    expect(
      await screen.findByText("Line items load from the workshop's server. They could not be read just now.")
    ).toBeInTheDocument()
    expect(screen.getByTestId('state-error-retry')).toBeInTheDocument()
    // No save path exists: the editor never mounted.
    expect(screen.queryByRole('button', { name: /Add line/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Save line/ })).toBeNull()
  })

  it('mounts the editor, seeded with the fetched rows, once the fetch succeeds', async () => {
    wire.estimateRows = [DRAFT]
    wire.fetchLines = () => Promise.resolve({ rows: [LINE] })
    renderWithProviders(<EstimateDetail />, { role: 'advisor', route: '/estimate-detail?id=EST-7001' })
    await screen.findByText('Edit line items')
    expect(await screen.findByRole('button', { name: /Add line/ })).toBeInTheDocument()
    expect(screen.getAllByText('Front brake pads').length).toBeGreaterThan(0)
  })
})

describe('WorkshopEstimate — the line editor waits for the lines fetch (finding 4)', () => {
  it('renders no editable form while the lines are still loading', async () => {
    wire.estimateRows = [SENT]
    wire.fetchLines = pending
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByText('Edit line items')
    expect(screen.queryByRole('button', { name: /Add line/ })).toBeNull()
    expect(screen.queryByText('Add a line')).toBeNull()
  })

  it('shows the load-error block — and nothing savable — when the fetch failed', async () => {
    wire.estimateRows = [SENT]
    wire.fetchLines = failed
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByText('Edit line items')
    // The copy also appears in the parts/labour tables' empty states; the
    // editor panel's own instance is the one inside the load-error block.
    expect(
      (await screen.findAllByText("Line items load from the workshop's server. They could not be read just now."))
        .length
    ).toBeGreaterThan(0)
    expect(screen.getByTestId('state-error-retry')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add line/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Save line/ })).toBeNull()
  })

  it('mounts the editor once the fetch succeeds', async () => {
    wire.estimateRows = [SENT]
    wire.fetchLines = () => Promise.resolve({ rows: [LINE] })
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByText('Edit line items')
    expect(await screen.findByRole('button', { name: /Add line/ })).toBeInTheDocument()
  })
})

describe('WorkshopEstimate — one line editor per state (Vercel review, PR 316)', () => {
  it('a draft gets «Edit draft lines» alone — never the second full-replace editor', async () => {
    wire.estimateRows = [DRAFT]
    wire.fetchLines = () => Promise.resolve({ rows: [LINE] })
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    expect(await screen.findByText('Edit draft lines')).toBeInTheDocument()
    expect(screen.queryByText('Edit line items')).toBeNull()
  })

  it('a sent estimate gets «Edit line items» alone', async () => {
    wire.estimateRows = [SENT]
    wire.fetchLines = () => Promise.resolve({ rows: [LINE] })
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    expect(await screen.findByText('Edit line items')).toBeInTheDocument()
    expect(screen.queryByText('Edit draft lines')).toBeNull()
  })
})
