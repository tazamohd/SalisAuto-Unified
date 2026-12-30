import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { ServiceTemplates } from '@/screens/workshop-ops/ServiceTemplates'

/** Service Templates (BLK-013 wave 2 · pack AC). Reads the canned-job catalogue
 *  — a canned job IS a reusable service template — rather than a second table,
 *  and says so on the screen. Usage per template is not recorded and must not
 *  be shown. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return {
    ...mod,
    get opsApi() {
      return live.api
    },
  }
})

/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(key: CollectionKey, row: Record<string, unknown>) {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key], [row])
}

beforeEach(() => {
  live.api = null
})

describe('ServiceTemplates', () => {
  it('fixture build: empty catalogue, the canned-job explanation, and no invented usage', async () => {
    const { ServiceTemplates } = await import('@/screens/workshop-ops/ServiceTemplates')
    const { container } = renderWithProviders(<ServiceTemplates />, { role: 'advisor' })
    expect(await screen.findByText('No service templates yet')).toBeInTheDocument()
    expect(screen.getByText(/Service templates are the canned-job catalogue/)).toBeInTheDocument()
    for (const fabricated of ['Times Used', 'Most Used', 'Usage']) expect(container.textContent).not.toContain(fabricated)
  })

  it('lists a real canned job with its server-computed price', async () => {
    seed('cannedJobs', {
      name: '40k km major service',
      nameAr: null,
      category: 'maintenance',
      description: null,
      active: true,
      priceHalalas: 184000,
      lineCount: 6,
    })
    const { ServiceTemplates } = await import('@/screens/workshop-ops/ServiceTemplates')
    renderWithProviders(<ServiceTemplates />, { role: 'advisor' })
    expect((await screen.findAllByText('40k km major service')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('1,840.00 SAR').length).toBeGreaterThan(0)
  })

  it('live build: the tiles are the server’s counts', async () => {
    live.api = {
      serviceTemplateSummary: async () => ({
        templates: 48,
        active: 44,
        inactive: 4,
        withoutLines: 0,
        byCategory: [{ category: 'maintenance', templates: 30 }],
        usageTracked: false,
      }),
    }
    const { ServiceTemplates } = await import('@/screens/workshop-ops/ServiceTemplates')
    renderWithProviders(<ServiceTemplates />, { role: 'advisor' })
    expect(await screen.findByText('48')).toBeInTheDocument()
    expect(screen.getByText('44')).toBeInTheDocument()
  })

  it('shows the error state when the catalogue cannot be read', async () => {
    const spy = vi.spyOn(repository.cannedJobs, 'list').mockRejectedValue(new RepositoryError('internal', 'Catalogue unavailable'))
    const { ServiceTemplates } = await import('@/screens/workshop-ops/ServiceTemplates')
    renderWithProviders(<ServiceTemplates />, { role: 'advisor' })
    expect(await screen.findByText('Catalogue unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
