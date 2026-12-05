import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Sales Guide (BLK-013). The org's own playbook (`salesPlaybookEntries`).
 *  A role that may only read sees published entries only; an editor also sees
 *  drafts, marked as such. No win rate, conversion or score appears anywhere —
 *  nothing records which advice closed which sale. */

type Writable = Record<CollectionKey, { list: (...args: unknown[]) => Promise<unknown> }>
/* The fixture collection refuses writes, so tests arrange entries through the
 * test-only `seedFixtureRows` side door instead. */
const seed = (patch: Record<string, unknown>) => seedFixtureRows(repository.salesPlaybookEntries, [patch as never])

describe('SalesGuide', () => {
  it('shows the empty state', async () => {
    const { SalesGuide } = await import('@/screens/integrations/SalesGuide')
    renderWithProviders(<SalesGuide />, { role: 'advisor' })
    expect(await screen.findByText('No guide entries yet')).toBeInTheDocument()
  })

  it('shows a reader published entries only, and an editor drafts too', async () => {
    seed({ title: 'Answer the price objection', category: 'objection', body: 'Split safety-critical from can-wait.', locale: 'en', position: 1, published: true, publishedAt: '2026-09-01T00:00:00.000Z' })
    seed({ title: 'Unfinished closing script', category: 'closing', body: 'Draft text.', locale: 'en', position: 2, published: false, publishedAt: null })

    const { SalesGuide } = await import('@/screens/integrations/SalesGuide')
    const reader = renderWithProviders(<SalesGuide />, { role: 'superadmin' })
    expect(await screen.findByText('Answer the price objection')).toBeInTheDocument()
    expect(screen.queryByText('Unfinished closing script')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New guide entry/ })).not.toBeInTheDocument()
    reader.unmount()

    const { container } = renderWithProviders(<SalesGuide />, { role: 'advisor' })
    expect(await screen.findByText('Unfinished closing script')).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New guide entry/ })).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/win rate|conversion|success score/i)
  })

  it('renders the error state when the collection fails', async () => {
    const spy = vi.spyOn((repository as unknown as Writable).salesPlaybookEntries, 'list').mockRejectedValue(new Error('guide unavailable'))
    const { SalesGuide } = await import('@/screens/integrations/SalesGuide')
    renderWithProviders(<SalesGuide />, { role: 'advisor' })
    expect(await screen.findByText('guide unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
