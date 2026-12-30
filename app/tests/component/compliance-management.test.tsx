import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { acceptFixtureWrites } from '../helpers/fixture-writes'
import { repository } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'

/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ComplianceManagement } from '@/screens/compliance/ComplianceManagement'

/** Compliance Management (BLK-013 wave 2, pack AF) — was an honest `GapCard`.
 *
 *  It now records obligations in `complianceObligations` and shows an overview
 *  of the other registers from their server aggregates. What these cases pin:
 *    - an obligation is created through the form and appears in the register;
 *    - the lifecycle buttons are exactly the transition table's moves from the
 *      row's status, and a move is a real write;
 *    - on a build with no API the overview is a note, never figures counted
 *      from the rows this build holds;
 *    - live, the overview shows each register's server figure, and only the
 *      registers the role may view;
 *    - a role without `compliance` gets no create or lifecycle controls.
 */

const live = vi.hoisted(() => ({ api: null as Record<string, () => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get complianceReports() {
      return live.api
    },
  }
})

const COMPLIANCE = {
  today: '2026-09-26',
  obligations: { total: 40, open: 20, inProgress: 5, met: 12, waived: 3, overdue: 7 },
  waste: {
    month: '2026-09',
    pendingCollection: 2,
    awaitingManifest: 4,
    confirmed: 30,
    collectedThisMonth: 6,
    costThisMonthHalalas: 1_840_000,
    thisMonth: [],
    limits: { configured: false, decision: 'D-071' },
  },
}
const SAFETY = {
  today: '2026-09-26',
  year: 2026,
  total: 9,
  thisYear: 5,
  injuriesThisYear: 1,
  open: 2,
  underInvestigation: 1,
  lastOccurredAt: '2026-09-20T09:00:00.000Z',
  daysSinceLast: 6,
  recordableTracked: false,
}

beforeEach(() => {
  live.api = null
  /* The fixture repository refuses writes (D1); these cases walk the form to
   * the stored row, so the server's part is stood in for here. */
  acceptFixtureWrites('complianceObligations')
})

describe('ComplianceManagement — fixture refusal (D1)', () => {
  /* The cases above stand in for the server; these pin what the fixture
   * build itself does with a write — refuse it, and show nothing as saved. */
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps an obligation create open and reports the fixture refusal', async () => {
    const user = userEvent.setup()
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Obligation/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(screen.getByLabelText(/^Obligation/), 'Civil Defense certificate')
    await user.type(screen.getByLabelText(/Regulator or Standard/), 'Civil Defense')
    await user.click(screen.getByRole('button', { name: /Record Obligation/ }))

    expect(await within(dialog).findAllByText(/This build shows demo data/)).not.toHaveLength(0)
    expect(screen.queryByText('Obligation recorded')).toBeNull()
    expect(screen.queryByText('Civil Defense certificate')).toBeNull()
  })

  it('offers only legal moves and leaves an open obligation open when the fixture refuses', async () => {
    const [obligation] = seedFixtureRows(repository.complianceObligations, [{
      id: 'OBL-TEST-1',
      code: 'OBL-TEST-1',
      title: 'Municipal licence',
      regulator: 'MOMRAH',
      reference: null,
      category: 'licence',
      ownerName: null,
      dueDate: null,
      status: 'open',
      metAt: null,
      evidenceNote: null,
      notes: null,
    }])
    try {
      const user = userEvent.setup()
      const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
      renderWithProviders(<ComplianceManagement />, { role: 'owner' })
      await screen.findByText('Municipal licence')

      const row = () => {
        const tr = screen.getByText('Municipal licence').closest('tr')
        if (!tr) throw new Error('expected a row')
        return tr
      }
      /* open → in_progress | met | waived; no Reopen from open. */
      expect(within(row()).getByRole('button', { name: /Start Work/ })).toBeInTheDocument()
      expect(within(row()).getByRole('button', { name: /Mark Met/ })).toBeInTheDocument()
      expect(within(row()).getByRole('button', { name: /Waive/ })).toBeInTheDocument()
      expect(within(row()).queryByRole('button', { name: /Reopen/ })).toBeNull()

      await user.click(within(row()).getByRole('button', { name: /Mark Met/ }))
      expect(await screen.findByText('Could not update the status')).toBeInTheDocument()
      expect(screen.getByText(/This build shows demo data/)).toBeInTheDocument()
      expect(within(row()).getByText('Open')).toBeInTheDocument()
      expect(within(row()).getByRole('button', { name: /Mark Met/ })).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.complianceObligations, (row) => row._id === obligation._id)
    }
  })
})

describe('ComplianceManagement', () => {
  it('records an obligation through the form, and it appears in the register', async () => {
    const user = userEvent.setup()
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Obligation/ }))
    await user.type(screen.getByLabelText(/^Obligation/), 'Civil Defense certificate')
    await user.type(screen.getByLabelText(/Regulator or Standard/), 'Civil Defense')
    await user.click(screen.getByRole('button', { name: /Record Obligation/ }))

    expect(await screen.findByText('Civil Defense certificate')).toBeInTheDocument()
  })

  it('offers only the moves the transition table allows, and a move is a real write', async () => {
    const user = userEvent.setup()
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: /New Obligation/ }))
    await user.type(screen.getByLabelText(/^Obligation/), 'Municipal licence')
    await user.type(screen.getByLabelText(/Regulator or Standard/), 'MOMRAH')
    await user.click(screen.getByRole('button', { name: /Record Obligation/ }))
    await screen.findByText('Municipal licence')

    const row = () => {
      const tr = screen.getByText('Municipal licence').closest('tr')
      if (!tr) throw new Error('expected a row')
      return tr
    }
    /* open → in_progress | met | waived; no Reopen from open. */
    expect(within(row()).getByRole('button', { name: /Start Work/ })).toBeInTheDocument()
    expect(within(row()).getByRole('button', { name: /Mark Met/ })).toBeInTheDocument()
    expect(within(row()).getByRole('button', { name: /Waive/ })).toBeInTheDocument()
    expect(within(row()).queryByRole('button', { name: /Reopen/ })).toBeNull()

    await user.click(within(row()).getByRole('button', { name: /Mark Met/ }))
    await waitFor(() => expect(within(row()).getByText('Met')).toBeInTheDocument())
    /* met → open only. */
    expect(within(row()).getByRole('button', { name: /Reopen/ })).toBeInTheDocument()
    expect(within(row()).queryByRole('button', { name: /Waive/ })).toBeNull()
  })

  it('fixture build: explains the missing aggregates instead of counting the rows it holds', async () => {
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'owner' })
    expect(await screen.findByText('Totals are computed by the server')).toBeInTheDocument()
    expect(screen.queryByText('Days since last incident')).toBeNull()
  })

  it('live build: shows each register the role may view from its own server aggregate', async () => {
    live.api = {
      complianceSummary: async () => COMPLIANCE,
      safetySummary: async () => SAFETY,
      qualitySummary: async () => {
        throw new Error('manager has quality, but this test only checks the two it mocks')
      },
      contractsSummary: async () => {
        throw new Error('not reached for hr')
      },
      calibrationStatus: async () => {
        throw new Error('not reached')
      },
    }
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'owner' })

    /* 20 open + 5 in progress, and the server's overdue count. */
    expect(await screen.findByText('25')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('18,400 SAR')).toBeInTheDocument()
    expect(screen.getByText('Days since last incident')).toBeInTheDocument()
    expect(screen.getByText('6')).toBeInTheDocument()
    expect(screen.queryByText('Totals are computed by the server')).toBeNull()
  })

  it('hides create and lifecycle controls from a role without the compliance grant', async () => {
    const { ComplianceManagement } = await import('@/screens/compliance/ComplianceManagement')
    renderWithProviders(<ComplianceManagement />, { role: 'hr' })
    expect(await screen.findByText('Compliance Management')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Obligation/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mark Met/ })).toBeNull()
  })
})
