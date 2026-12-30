import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { Templates } from '@/screens/admin/Templates'

/** Templates (BLK-013). Was a gap naming a collection that did not exist; it
 *  now reads `documentTemplates`. These pin the four states, that the screen
 *  says plainly nothing prints from a template yet, that a role without
 *  `admin:c` gets no create button, and that none of the old fixture gallery
 *  ("Tax Invoice", invented last-edit dates) comes back. */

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
  seedFixtureRows((repository as unknown as Seedable).documentTemplates, [patch])[0]

beforeEach(() => {
  live.api = null
})

describe('Templates', () => {
  it('shows the empty state and says messages are not sent from templates yet', async () => {
    const { Templates } = await import('@/screens/admin/Templates')
    const { container } = renderWithProviders(<Templates />, { role: 'owner' })
    expect(await screen.findByText('No templates yet')).toBeInTheDocument()
    expect(screen.getByText(/Messages \(SMS, WhatsApp, email\) are not sent from them yet/)).toBeInTheDocument()
    // The empty editor beside the list says what goes there, not that a filter hid something.
    expect(screen.getByText('A template you create opens here for editing.')).toBeInTheDocument()
    expect(screen.queryByText('Nothing matches the current filters.')).toBeNull()
    for (const gone of ['Tax Invoice', 'Service Estimate', 'Job Card Print', 'Last edited']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('offers ready-made invoice, quotation and job-order wording in both languages to a role that may create', async () => {
    const { STARTER_TEMPLATES } = await import('@contract')
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    const card = (await screen.findByRole('heading', { name: 'Ready-made templates' })).closest('div')!.parentElement!
    for (const starter of STARTER_TEMPLATES) expect(within(card).getByText(starter.name)).toBeInTheDocument()
    expect(within(card).getAllByRole('button', { name: /^Add: / })).toHaveLength(6)
    expect(within(card).getByRole('button', { name: 'Add: Invoice · English' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Add: Estimate · Arabic' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Add: Job Card · English' })).toBeInTheDocument()
  })

  it('marks a starter already on the list as added, and says how many bracketed parts are left to fill in', async () => {
    const { STARTER_TEMPLATES } = await import('@contract')
    const starter = STARTER_TEMPLATES.find((s) => s.key === 'invoice-en')!
    seed({ name: starter.name, kind: starter.kind, locale: starter.locale, body: starter.body, status: 'draft', placeholders: [] })
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    expect(await screen.findByText('Added')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add: Invoice · English' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Add: / })).toHaveLength(5)
    expect(screen.getByRole('note')).toHaveTextContent(/Parts in square brackets still to replace with your own terms: 8$/)
  })

  it('finds a starter stored past the first page of templates, so it is not offered twice', async () => {
    const { STARTER_TEMPLATES } = await import('@contract')
    const starter = STARTER_TEMPLATES.find((s) => s.key === 'estimate-en')!
    const first = { id: 't-1', name: 'A first-page template', kind: 'sms', locale: 'en', body: 'Hello', status: 'draft', placeholders: [] }
    const later = { id: 't-2', name: starter.name, kind: starter.kind, locale: starter.locale, body: starter.body, status: 'draft', placeholders: [] }
    /* Page 1 as the list asks for it holds only `first`; the whole-collection
     * read (which names its page) also returns the starter. */
    const list = vi
      .spyOn((repository as unknown as Writable).documentTemplates, 'list')
      .mockImplementation(async (query) =>
        (query as { page?: number } | undefined)?.page === undefined
          ? { rows: [first], page: { page: 1, pageSize: 200, total: 201, totalPages: 2 } }
          : { rows: [first, later], page: { page: 1, pageSize: 200, total: 201, totalPages: 2 } },
      )
    try {
      const { Templates } = await import('@/screens/admin/Templates')
      renderWithProviders(<Templates />, { role: 'owner' })
      expect(await screen.findByText('Added')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Add: Estimate · English' })).toBeNull()
      expect(screen.getAllByRole('button', { name: /^Add: / })).toHaveLength(5)
    } finally {
      list.mockRestore()
    }
  })

  it('does not offer ready-made templates to a role that may not create one', async () => {
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'manager' })
    /* The list has loaded once its count is on screen. */
    expect(await screen.findByText('Templates on record:', { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New template/ })).toBeNull()
    expect(screen.queryByText('Ready-made templates')).toBeNull()
  })

  it('lists a real template with the placeholders it uses', async () => {
    seed({
      name: 'Ready for pickup',
      kind: 'sms',
      locale: 'en',
      body: 'Hi {{customer.name}}, {{vehicle.plate}} is ready',
      status: 'active',
      placeholders: ['customer.name', 'vehicle.plate'],
    })
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    /* Once in the list, once as the open template's heading (SettingsTemplates board). */
    expect(await screen.findAllByText('Ready for pickup')).toHaveLength(2)
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Ready for pickup')
    expect(screen.getByText('customer.name')).toBeInTheDocument()
    expect(screen.getByText('vehicle.plate')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New template/ })).toBeInTheDocument()
  })

  it('SAL-01-created-template-without-derived-placeholders-renders', async () => {
    /* `placeholders` is computed by the server from the stored text; a row that
     * never went through the server must not crash the table. */
    seed({
      name: 'Plain reminder',
      kind: 'sms',
      locale: 'en',
      body: 'Your car is ready for pickup',
      status: 'active',
    })
    const user = userEvent.setup()
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    /* The board draws the name twice — the list row and, once it is open, the
     * editor's heading — so each is asked for in its own place. */
    const row = await screen.findByRole('button', { name: /^Plain reminder/ })
    expect(row.closest('ul')).not.toBeNull()
    await user.click(row)
    expect(row).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { level: 2, name: 'Plain reminder' })).toBeInTheDocument()
    /* No `placeholders` key at all: the editor says so instead of crashing. */
    const placeholders = screen.getByRole('heading', { level: 3, name: 'Placeholders' }).parentElement as HTMLElement
    expect(within(placeholders).getByText('This template uses no placeholders.')).toBeInTheDocument()
  })

  it('offers no create button to a role that may only view', async () => {
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'manager' })
    await screen.findByText('Templates on record:')
    expect(screen.queryByRole('button', { name: /New template/ })).not.toBeInTheDocument()
  })

  it('renders the error state when the collection fails', async () => {
    const spy = vi
      .spyOn((repository as unknown as Writable).documentTemplates, 'list')
      .mockRejectedValue(new Error('templates unavailable'))
    const { Templates } = await import('@/screens/admin/Templates')
    renderWithProviders(<Templates />, { role: 'owner' })
    expect(await screen.findByText('templates unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
