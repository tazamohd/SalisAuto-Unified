import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { JournalEntries } from '@/screens/accounting/Accounting'

/** The Journal Entries screen searches on the server.
 *
 *  The ledger is a paged API: `GET /accounting/journal-entries` answers 25
 *  rows a page, and the screen used to sieve page one in the browser — so an
 *  entry past row 25 could neither be seen nor found by searching, and the
 *  accounts behind a posting were never searched at all. The search now runs
 *  on the server, where it reaches the entry's code, its document, its
 *  narration and the accounts its lines hit.
 *
 *  This file mocks the repository **as the server behaves**: `list` honours
 *  `q`, `page` and `pageSize`, and reports the real `page.total`. The ledger
 *  holds 30 entries and the one the search must find is the 30th — off the
 *  first page. */

const ENTRIES = 30
const pad = (n: number) => String(n).padStart(2, '0')

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  listCalls: [] as { key: string; query: Record<string, unknown> }[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const matches = (row: Record<string, unknown>, q: string) => {
    const needle = q.toLowerCase()
    return Object.entries(row).some(
      ([k, v]) =>
        !k.startsWith('_') &&
        (typeof v === 'string' || typeof v === 'number') &&
        String(v).toLowerCase().includes(needle),
    )
  }

  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.listCalls.push({ key, query })
      const pageSize = typeof query.pageSize === 'number' ? query.pageSize : 25
      let rows = (h.rows[key] ?? []).slice()
      if (typeof query.q === 'string' && query.q) rows = rows.filter((r) => matches(r, query.q))
      for (const [field, value] of Object.entries((query.filter ?? {}) as Record<string, unknown>)) {
        rows = rows.filter((r) => r[field] === value)
      }
      const total = rows.length
      const page = typeof query.page === 'number' ? query.page : 1
      return {
        rows: rows.slice((page - 1) * pageSize, page * pageSize),
        page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', `No ${key} "${id}".`)
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      return patch
    },
    async delete() {},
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
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { JournalEntries } = await import('@/screens/accounting/Accounting')

beforeEach(() => {
  h.listCalls = []
  h.rows = {
    journalEntries: Array.from({ length: ENTRIES }, (_, i) => {
      const n = i + 1
      return {
        _id: `JE${pad(n)}`,
        id: `JE-2026-${pad(n)}`,
        date: 'Jul 21, 2026',
        ref: `INV-2026-${pad(n)}`,
        narration: `Deepnarration ${pad(n)}`,
        debit: 'SAR 100',
        credit: 'SAR 100',
        status: 'posted',
      }
    }),
  }
})

describe('DEF-008: the Journal Entries screen searches and pages on the server', () => {
  it('sends the term to the server as q and finds the entry past the first page', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JournalEntries />, { role: 'accountant', route: '/accounting/journal-entries' })
    await screen.findByText('JE-2026-01')
    expect(screen.queryByText('JE-2026-30')).toBeNull()

    await user.type(screen.getByRole('searchbox', { name: /search/i }), 'deepnarration 30')

    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'journalEntries',
        query: expect.objectContaining({ q: 'deepnarration 30', page: 1, pageSize: 25 }),
      }),
    )
    expect(await screen.findByText('JE-2026-30')).toBeInTheDocument()
    expect(screen.queryByText('JE-2026-01')).toBeNull()
  })

  it('counts the matches it found rather than passing the whole ledger verdict', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JournalEntries />, { role: 'accountant', route: '/accounting/journal-entries' })
    await screen.findByText('JE-2026-01')
    expect(screen.getByText('Ledger is balanced')).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: /search/i }), 'deepnarration 30')
    expect(await screen.findByText('1 matching entries')).toBeInTheDocument()
    expect(screen.queryByText('Ledger is balanced')).toBeNull()
  })

  it('says so when nothing matches, rather than that the ledger is empty', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JournalEntries />, { role: 'accountant', route: '/accounting/journal-entries' })
    await screen.findByText('JE-2026-01')

    await user.type(screen.getByRole('searchbox', { name: /search/i }), 'nothing matches this')
    expect(await screen.findByText('No journal entries match the search')).toBeInTheDocument()
    expect(screen.queryByText('No journal entries yet')).toBeNull()
  })

  it('shows the real total and pages to the last entry', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JournalEntries />, { role: 'accountant', route: '/accounting/journal-entries' })
    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    expect(within(pager).getByText('1–25 of 30')).toBeInTheDocument()

    await user.click(within(pager).getByRole('button', { name: '2' }))
    expect(await screen.findByText('JE-2026-30')).toBeInTheDocument()
    expect(h.listCalls).toContainEqual({
      key: 'journalEntries',
      query: expect.objectContaining({ page: 2, pageSize: 25 }),
    })
  })

  it('starts again at the first page when the term changes', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JournalEntries />, { role: 'accountant', route: '/accounting/journal-entries' })
    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    await user.click(within(pager).getByRole('button', { name: '2' }))
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'journalEntries',
        query: expect.objectContaining({ page: 2 }),
      }),
    )

    await user.type(screen.getByRole('searchbox', { name: /search/i }), 'deepnarration 30')
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'journalEntries',
        query: expect.objectContaining({ q: 'deepnarration 30', page: 1 }),
      }),
    )
  })
})
