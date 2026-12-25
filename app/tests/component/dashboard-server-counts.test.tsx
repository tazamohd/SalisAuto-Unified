import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { Dashboard } from '@/screens/Dashboard'
import { repository } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import * as T from '@/data/generated/tables'
import { useSession } from '@/providers/SessionProvider'
import { renderWithProviders } from '../helpers/render'
import { forEachLanguage } from './_helpers/renderScreen'

/** D-Dashboard — the role boards' figures are the server's counts.
 *
 *  Every figure on a role board used to be `.filter(...).length` over the rows
 *  the browser happened to be holding: page 1 of a paged API, twenty-five
 *  rows. A workshop with three hundred job cards reported the twenty-five on
 *  its first page, and nothing on the screen said so.
 *
 *  This suite seeds MORE ROWS THAN ONE PAGE HOLDS and asserts that the figure
 *  is the server's count over the whole set — a figure that came out above
 *  the page size cannot be a count of the rows the browser was holding. The
 *  server's default page is twenty-five rows (packages/contract/src/envelope.ts),
 *  and the role boards name their own page size, so the seeded collection is
 *  genuinely paged: the list read holds one page and the figure holds the
 *  server's total.
 *
 *  The role switch is proven inside ONE mount: the all-access `test` account
 *  acts as another role, and the board that comes up must show its OWN
 *  figures, not the previous role's. */

const PAGE = 25
const SEEDED_JOBS = 30
const SEEDED_ESTIMATES = 30
/** Drafts are decided on too (SAL-D2), so they count as awaiting approval. */
const SEEDED_DRAFT_ESTIMATES = 4

/** The technician's own job counts come from the technician portal's server
 *  answer (4.3.1), not from the collection the browser holds. The portal API
 *  is live-only, so the fixture build has no server to ask — the mock below
 *  stands in for it. */
const live = vi.hoisted(() => ({
  portal: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get portalApi() {
      return live.portal
    },
  }
})

/** The seeded rows, on top of the design fixture the repository ships. */
const FIXTURE_JOBS = T.JOBS
const FIXTURE_ESTIMATES = T.ESTIMATES

const EXPECTED_TOTAL_JOBS = FIXTURE_JOBS.length + SEEDED_JOBS
const EXPECTED_ACTIVE_JOBS =
  FIXTURE_JOBS.filter((j) => j.st !== 'delivered' && j.st !== 'cancelled').length + SEEDED_JOBS
const EXPECTED_IN_PROGRESS =
  FIXTURE_JOBS.filter((j) => j.st === 'in_progress').length + SEEDED_JOBS
const EXPECTED_PENDING_ESTIMATES =
  FIXTURE_ESTIMATES.filter((e) => e.status === 'sent' || e.status === 'draft').length +
  SEEDED_ESTIMATES +
  SEEDED_DRAFT_ESTIMATES

beforeAll(() => {
  live.portal = {
    technicianJobSummary: async () => ({
      technicianId: 'tech-1',
      assigned: 57,
      total: 72,
      byStatus: { pending: 27, in_progress: 30, completed: 5, delivered: 7, cancelled: 3 },
      excludedStatuses: ['completed', 'delivered', 'cancelled'],
    }),
  }
  seedFixtureRows(
    repository.jobs,
    Array.from({ length: SEEDED_JOBS }, (_, i) => ({
      id: `SEED-JOB-${String(i).padStart(2, '0')}`,
      cust: 'Seeded Customer',
      veh: 'Seeded Vehicle',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
    })),
  )
  seedFixtureRows(
    repository.estimates,
    Array.from({ length: SEEDED_ESTIMATES }, (_, i) => ({
      id: `SEED-EST-${String(i).padStart(2, '0')}`,
      cust: 'Seeded Customer',
      veh: 'Seeded Vehicle',
      amount: '1,000 SAR',
      status: 'sent',
    })),
  )
  seedFixtureRows(
    repository.estimates,
    Array.from({ length: SEEDED_DRAFT_ESTIMATES }, (_, i) => ({
      id: `SEED-DRAFT-${String(i).padStart(2, '0')}`,
      cust: 'Seeded Customer',
      veh: 'Seeded Vehicle',
      amount: '1,000 SAR',
      status: 'draft',
    })),
  )
})

/** The figure on a role board's tile — the mono number inside the tile that
 *  carries the label. Waits for the tile, so a figure that arrives with its
 *  query is read once it is there. */
async function figureOf(label: string): Promise<string> {
  const tiles = await screen.findAllByRole('group', { name: label })
  const value = tiles[0].querySelector('span[dir="ltr"]')
  return (value?.textContent ?? '').trim()
}

/** The session, so a test can act as another role without a second mount. */
let session: ReturnType<typeof useSession> | undefined
function SessionProbe() {
  session = useSession()
  return null
}

describe('Dashboard — the role figures are the server\'s counts', () => {
  it('counts every job card and every pending estimate, not the page the browser holds', async () => {
    renderWithProviders(<Dashboard />, { role: 'manager' })

    await screen.findByText('Active Jobs')
    expect(await figureOf('Active Jobs')).toBe(String(EXPECTED_ACTIVE_JOBS))
    expect(await figureOf('Estimates Awaiting Approval')).toBe(String(EXPECTED_PENDING_ESTIMATES))

    // Above one page of rows: a figure counted from the rows the browser was
    // holding could not be.
    expect(Number(await figureOf('Active Jobs'))).toBeGreaterThan(PAGE)
    expect(Number(await figureOf('Estimates Awaiting Approval'))).toBeGreaterThan(PAGE)
  })

  it('counts drafts as awaiting approval on the advisor board, as the approvals inbox does', async () => {
    renderWithProviders(<Dashboard />, { role: 'advisor' })

    expect(await figureOf('Pending Estimates')).toBe(String(EXPECTED_PENDING_ESTIMATES))
  })

  it('counts the technician\'s own job cards, not the page', async () => {
    renderWithProviders(<Dashboard />, { role: 'technician' })

    await screen.findAllByText('My Jobs')
    /* "My Jobs" is the technician's assigned count (4.3.1): the server's own
     * answer, the same one the technician's portal board shows. */
    expect(await figureOf('My Jobs')).toBe('57')
    expect(await figureOf('In Progress')).toBe(String(EXPECTED_IN_PROGRESS))
    // Above one page of rows: a figure counted from the rows the browser was
    // holding could not be.
    expect(Number(await figureOf('My Jobs'))).toBeGreaterThan(PAGE)
  })

  it('counts every part below its reorder level and every part, from the whole set', async () => {
    renderWithProviders(<Dashboard />, { role: 'parts' })

    await screen.findByText('Low Stock Items')
    expect(await figureOf('Total Parts')).toBe(String(T.PARTS.length))
    expect(await figureOf('Low Stock Items')).toBe(
      String(T.PARTS.filter((p) => p.stock <= p.reorder).length),
    )
  })

  it('re-reads the figures when the acting role changes in the same mount', async () => {
    renderWithProviders(
      <>
        <SessionProbe />
        <Dashboard />
      </>,
      { role: 'test' },
    )
    // The all-access account sees the workshop board.
    await screen.findByText('Workshop pipeline')

    await act(async () => {
      const result = await session?.switchRole('manager')
      expect(result?.ok).toBe(true)
    })
    await screen.findByText('Active Jobs')
    expect(await figureOf('Active Jobs')).toBe(String(EXPECTED_ACTIVE_JOBS))

    // Another role, same mount: the previous board's figures are gone and the
    // new board counts its own collections.
    await act(async () => {
      const result = await session?.switchRole('parts')
      expect(result?.ok).toBe(true)
    })
    await screen.findByText('Low Stock Items')
    expect(screen.queryByText('Active Jobs')).toBeNull()
    expect(await figureOf('Total Parts')).toBe(String(T.PARTS.length))
  })

  it('shows the same figure in Arabic as in English', async () => {
    await forEachLanguage(
      Dashboard,
      async ({ t }) => {
        await screen.findByText(t('Active Jobs'))
        expect(await figureOf(t('Active Jobs'))).toBe(String(EXPECTED_ACTIVE_JOBS))
      },
      { role: 'manager' },
    )
  })
})
