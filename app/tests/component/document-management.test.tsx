import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { DocumentManagement } from '@/screens/admin/DocumentManagement'

/** Document Management (BLK-013). Reads `documents`; uploads and downloads go
 *  through the live-only `adminRemainderApi`. On a fixture build the screen
 *  must say those need the API rather than offering a button that cannot
 *  work, and a document row must never show where its bytes live. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get adminRemainderApi() {
      return live.api
    },
  }
})

type Writable = Record<CollectionKey, { list: (...args: unknown[]) => Promise<unknown> }>
/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
type Seedable = Record<CollectionKey, Collection<Record<string, unknown>>>
const seed = (patch: Record<string, unknown>) =>
  seedFixtureRows((repository as unknown as Seedable).documents, [patch])[0]

beforeEach(() => {
  live.api = null
})

describe('DocumentManagement', () => {
  it('shows the empty state, and on a fixture build says upload needs the API', async () => {
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    renderWithProviders(<DocumentManagement />, { role: 'owner' })
    expect(await screen.findByText('No documents yet')).toBeInTheDocument()
    expect(screen.getByText(/Uploading and downloading need the API/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download document' })).not.toBeInTheDocument()
  })

  it('lists a real document with its size and link, and never a storage path', async () => {
    seed({
      title: 'Istimara scan',
      category: 'registration',
      entityType: 'vehicle',
      entityId: '01JVEHICLE0000000000000001',
      fileName: 'istimara.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      sha256: 'a'.repeat(64),
      uploadedBy: null,
      uploadedAt: '2026-09-20T10:00:00.000Z',
      url: 'documents/01JDOC/file',
    })
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    const { container } = renderWithProviders(<DocumentManagement />, { role: 'owner' })
    expect(await screen.findByText('Istimara scan')).toBeInTheDocument()
    expect(screen.getByText(/istimara\.pdf · 2 KB/)).toBeInTheDocument()
    expect(screen.getByText('01JVEHICLE0000000000000001')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/storageKey|var\/documents/)
  })

  it('offers download when the API is live, and no upload to a view-only role', async () => {
    live.api = {}
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    renderWithProviders(<DocumentManagement />, { role: 'manager' })
    expect((await screen.findAllByRole('button', { name: 'Download document' })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Upload document/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/Uploading and downloading need the API/)).not.toBeInTheDocument()
  })

  it('renders the error state when the collection fails', async () => {
    const spy = vi
      .spyOn((repository as unknown as Writable).documents, 'list')
      .mockRejectedValue(new Error('documents unavailable'))
    const { DocumentManagement } = await import('@/screens/admin/DocumentManagement')
    renderWithProviders(<DocumentManagement />, { role: 'owner' })
    expect(await screen.findByText('documents unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
