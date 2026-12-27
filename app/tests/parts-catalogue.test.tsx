import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { PartsCatalogue } from '@/screens/parts/PartsCatalogue'

/** The Parts Catalogue screen on the TecDoc boundary (`/parts-catalogue`).
 *
 *  Live mode is faked at the repository seam, so what is proved is what the
 *  screen shows for the two answers the server can give in this build: the
 *  status in the server's words with the missing credential fields named, and
 *  a lookup refused with the server's reason — in the reader's language, never
 *  a copy kept here — plus a mock answer labelled as one.
 */
const h = vi.hoisted(() => ({
  status: vi.fn(),
  search: vi.fn(),
  lookups: vi.fn(),
  references: vi.fn(),
  partsList: vi.fn(),
}))

const STATUS = {
  providerKey: 'tecdoc',
  transport: 'unconfigured',
  configured: false,
  integrationStatus: 'not_connected',
  credentialKeys: ['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'],
  missingCredentialKeys: ['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'],
  detail: {
    en: 'The parts catalogue is not available. This workshop has not saved its TecAlliance credentials.',
    ar: 'كتالوج قطع الغيار غير متاح. لم تحفظ هذه الورشة بيانات اعتماد TecAlliance.',
  },
  integrationCenterRoute: '/system-integrations',
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      parts: { ...actual.repository.parts, list: h.partsList },
    },
    partsCatalogApi: {
      status: h.status,
      search: h.search,
      lookups: h.lookups,
      references: h.references,
      addReference: vi.fn(),
      removeReference: vi.fn(),
    },
  }
})

const { PartsCatalogue } = await import('@/screens/parts/PartsCatalogue')
const { RepositoryError } = await import('@/data/repository')

beforeEach(() => {
  h.status.mockReset().mockResolvedValue(STATUS)
  h.lookups.mockReset().mockResolvedValue({ lookups: [], total: 0 })
  h.references.mockReset().mockResolvedValue({ partId: 'P1', references: [] })
  h.partsList.mockReset().mockResolvedValue({ rows: [], page: { page: 1, pageSize: 8, total: 0, totalPages: 1 } })
  h.search.mockReset()
})

describe('PartsCatalogue', () => {
  it('shows the status in the server’s words with the missing fields named, and a way to the Integration Center', async () => {
    renderWithProviders(<PartsCatalogue />, { role: 'parts', route: '/parts-catalogue' })
    expect(await screen.findByText(STATUS.detail.en)).toBeInTheDocument()
    expect(screen.getByText('Not connected')).toBeInTheDocument()
    expect(screen.getByText('TECDOC_API_KEY, TECDOC_PROVIDER_ID')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the Integration Center' })).toHaveAttribute('href', '/system-integrations')
    expect(await screen.findByText('No catalogue lookups have been made yet.')).toBeInTheDocument()
  })

  it('renders a refused lookup with the server’s reason, in Arabic when the reader is', async () => {
    h.search.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'The parts catalogue is not available.', {
        status: 503,
        messages: { en: 'Refused in English.', ar: 'مرفوض بالعربية.' },
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<PartsCatalogue />, { role: 'parts', language: 'ar', route: '/parts-catalogue' })
    await screen.findByText(STATUS.detail.ar)
    const input = screen.getByLabelText('رقم أو نص')
    await user.type(input, '0986494104')
    await user.click(screen.getByRole('button', { name: 'ابحث في الكتالوج' }))
    expect(await screen.findByText('مرفوض بالعربية.')).toBeInTheDocument()
    expect(h.search).toHaveBeenCalledWith({ q: '0986494104', type: 'article_number', limit: 25 })
    expect(screen.queryByText('Refused in English.')).not.toBeInTheDocument()
  })

  it('labels a mock answer as one and never reads it as results', async () => {
    h.search.mockResolvedValue({
      providerKey: 'tecdoc',
      query: 'GDB1728',
      searchType: 'article_number',
      articles: [],
      total: 0,
      source: 'mock',
      mock: true,
      fetchedAt: '2026-11-07T08:00:00.000Z',
      cached: false,
      lookupId: '01JLOOKUPAAAAAAAAAAAAAAAAA',
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsCatalogue />, { role: 'manager', route: '/parts-catalogue' })
    await screen.findByText(STATUS.detail.en)
    await user.type(screen.getByLabelText('Number or text'), 'GDB1728')
    await user.click(screen.getByRole('button', { name: 'Search the catalogue' }))
    const alert = await screen.findByText('No catalogue was consulted')
    expect(alert).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('Mock — no catalogue consulted').length).toBeGreaterThan(0))
    expect(screen.getByText('No articles were returned for this query.')).toBeInTheDocument()
  })

  it('lets a reader without the edit grant see references but not record them', async () => {
    h.partsList.mockResolvedValue({
      rows: [{ _id: 'P1', sku: 'OF-TY-118', name: 'Oil Filter (Toyota)', stock: 4, reorder: 2, price: '45' }],
      page: { page: 1, pageSize: 8, total: 1, totalPages: 1 },
    })
    const user = userEvent.setup()
    renderWithProviders(<PartsCatalogue />, { role: 'technician', route: '/parts-catalogue' })
    await screen.findByText(STATUS.detail.en)
    await user.type(screen.getByLabelText('Find a part by name or SKU'), 'oil')
    const pick = await screen.findByRole('button', { name: /OF-TY-118/ })
    await user.click(pick)
    expect(await screen.findByText('No catalogue references are recorded on this part yet.')).toBeInTheDocument()
    expect(screen.getByText('Your role can read references but not record them.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Record reference' })).not.toBeInTheDocument()
    expect(h.references).toHaveBeenCalledWith('P1')
    expect(screen.getByText('Selected part', { exact: false })).toBeInTheDocument()
  })

  it('does not force an Arabic date left-to-right, which would scramble it', async () => {
    h.lookups.mockResolvedValue({
      lookups: [{ id: 'L1', query: 'GDB1728', searchType: 'article_number', resultCount: 0, source: 'live', mock: false, cached: false, fetchedAt: '2026-07-15T09:00:00.000Z' }],
      total: 1,
    })
    renderWithProviders(<PartsCatalogue />, { role: 'parts', language: 'ar', route: '/parts-catalogue' })
    const date = await screen.findByText(/يوليو/)
    expect(date.closest('[dir="ltr"]')).toBeNull()
  })
})
