import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { acceptFixtureWrites } from '../helpers/fixture-writes'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ContractManagement } from '@/screens/accounting/ContractManagement'
import { EnvironmentalCompliance } from '@/screens/compliance/EnvironmentalCompliance'
import { EquipmentCalibration } from '@/screens/compliance/EquipmentCalibration'
import { ISOQualityManagement } from '@/screens/compliance/ISOQualityManagement'
import { SafetyIncidents } from '@/screens/compliance/SafetyIncidents'

/** The five compliance registers besides Compliance Management (BLK-013 wave
 *  2, pack AF): ISO Quality Management, Environmental Compliance, Safety
 *  Incidents, Equipment Calibration and Contract Management. Each was an
 *  honest `GapCard`.
 *
 *  Per screen, what is pinned:
 *    - a record is created through the screen's own form and appears;
 *    - the lifecycle buttons are the transition table's moves from the row's
 *      status, and a move is a real write (the fixture repository performs it;
 *      the server enforces the same table, proven in
 *      server/tests/compliance-registers.test.ts);
 *    - with no API, the headline figures are a note naming the endpoint —
 *      never counted from the rows this build holds;
 *    - live, the figures are the server's, and an unconfigured organization
 *      decision is named rather than filled in;
 *    - a role without the module's grant gets no write controls.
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

beforeEach(() => {
  live.api = null
  /* The fixture repository refuses writes (D1); these cases walk the form to
   * the stored row, so the server's part is stood in for here. */
  for (const key of [
    'qualityNonconformities',
    'wasteDisposals',
    'safetyIncidents',
    'calibrationEquipment',
    'contracts',
  ] as const) {
    acceptFixtureWrites(key)
  }
})

function rowOf(text: string): HTMLElement {
  const tr = screen.getByText(text).closest('tr')
  if (!tr) throw new Error(`expected a table row for ${text}`)
  return tr
}

describe('ISOQualityManagement', () => {
  it('raises a nonconformity through the form and walks it one legal step', async () => {
    const user = userEvent.setup()
    const { ISOQualityManagement } = await import('@/screens/compliance/ISOQualityManagement')
    renderWithProviders(<ISOQualityManagement />, { role: 'qc' })

    await user.click(await screen.findByRole('button', { name: /Report Non-Conformance/ }))
    await user.type(screen.getByLabelText(/^Nonconformity/), 'Brake bleed skipped')
    await user.click(screen.getByRole('button', { name: /Raise Nonconformity/ }))
    await screen.findByText('Brake bleed skipped')

    /* raised → investigating only. */
    expect(within(rowOf('Brake bleed skipped')).getByRole('button', { name: /Investigate/ })).toBeInTheDocument()
    expect(within(rowOf('Brake bleed skipped')).queryByRole('button', { name: /Verify/ })).toBeNull()
    await user.click(within(rowOf('Brake bleed skipped')).getByRole('button', { name: /Investigate/ }))
    await waitFor(() => expect(within(rowOf('Brake bleed skipped')).getByText('Investigating')).toBeInTheDocument())
    expect(within(rowOf('Brake bleed skipped')).getByRole('button', { name: /Start Action/ })).toBeInTheDocument()
  })

  it('fixture build names the aggregate; live build shows the server figures and no score', async () => {
    const { ISOQualityManagement } = await import('@/screens/compliance/ISOQualityManagement')
    const first = renderWithProviders(<ISOQualityManagement />, { role: 'qc' })
    expect(await screen.findByText('Totals are computed by the server')).toBeInTheDocument()
    first.unmount()

    live.api = {
      qualitySummary: async () => ({
        today: '2026-09-26',
        nonconformities: { total: 57, open: 12, awaitingClosure: 3, overdue: 4, closedThisMonth: 9, openCritical: 1 },
        calibration: {
          dueSoon: { configured: false, days: null, decision: 'D-070' },
          counts: { total: 0, inUse: 0, valid: 0, due_soon: 0, overdue: 0, failed: 0, never_calibrated: 0, no_interval: 0, out_of_service: 0, retired: 0 },
        },
        complianceScoreTracked: false,
      }),
    }
    renderWithProviders(<ISOQualityManagement />, { role: 'qc' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText(/No compliance score is shown/)).toBeInTheDocument()
  })

  it('gives a technician no write controls', async () => {
    const { ISOQualityManagement } = await import('@/screens/compliance/ISOQualityManagement')
    renderWithProviders(<ISOQualityManagement />, { role: 'technician' })
    expect(await screen.findByText('ISO Quality Management')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Report Non-Conformance/ })).toBeNull()
  })
})

describe('EnvironmentalCompliance', () => {
  it('adds a disposal record through the form and offers only collect or cancel', async () => {
    const user = userEvent.setup()
    const { EnvironmentalCompliance } = await import('@/screens/compliance/EnvironmentalCompliance')
    renderWithProviders(<EnvironmentalCompliance />, { role: 'manager' })

    await user.click(await screen.findByRole('button', { name: /Add Disposal Record/ }))
    await user.type(screen.getByLabelText(/^Quantity/), '240')
    await user.type(screen.getByLabelText(/^Carrier\s*\*?$/), 'Gulf Oil Recovery')
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Add Disposal Record/ }))
    await screen.findByText('Gulf Oil Recovery')

    const row = rowOf('Gulf Oil Recovery')
    expect(within(row).getByText('Pending Collection')).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: /Mark Collected/ })).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: /Cancel/ })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /Confirm Disposal/ })).toBeNull()
  })

  it('live build: names the unconfigured permit limits (D-071) instead of assuming one', async () => {
    live.api = {
      complianceSummary: async () => ({
        today: '2026-09-26',
        obligations: { total: 0, open: 0, inProgress: 0, met: 0, waived: 0, overdue: 0 },
        waste: {
          month: '2026-09',
          pendingCollection: 1,
          awaitingManifest: 2,
          confirmed: 5,
          collectedThisMonth: 3,
          costThisMonthHalalas: 35_000,
          thisMonth: [
            { wasteType: 'used_oil', unit: 'litre', quantity: 400, recycledQuantity: 400, limit: null, overLimit: null },
          ],
          limits: { configured: false, decision: 'D-071' },
        },
      }),
    }
    const { EnvironmentalCompliance } = await import('@/screens/compliance/EnvironmentalCompliance')
    renderWithProviders(<EnvironmentalCompliance />, { role: 'manager' })
    expect(await screen.findByText('350 SAR')).toBeInTheDocument()
    expect(screen.getByText('D-071')).toBeInTheDocument()
    /* 400 litres collected, all of it recycled — two figures, same number. */
    expect(screen.getAllByText('400')).toHaveLength(2)
    expect(screen.queryByText('Over permit limit')).toBeNull()
  })
})

describe('SafetyIncidents', () => {
  it('reports an incident through the form and moves it to investigating', async () => {
    const user = userEvent.setup()
    const { SafetyIncidents } = await import('@/screens/compliance/SafetyIncidents')
    renderWithProviders(<SafetyIncidents />, { role: 'manager' })

    await user.click(await screen.findByRole('button', { name: /Report Incident/ }))
    await user.type(screen.getByLabelText(/^Date/), '2026-09-01')
    await user.type(screen.getByLabelText(/^Time/), '09:30')
    await user.type(screen.getByLabelText(/What Happened/), 'Coolant spill near the lift')
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Report Incident/ }))
    await screen.findByText('Coolant spill near the lift')

    const row = () => rowOf('Coolant spill near the lift')
    expect(within(row()).queryByRole('button', { name: /Close/ })).toBeNull()
    await user.click(within(row()).getByRole('button', { name: /Investigate/ }))
    await waitFor(() => expect(within(row()).getByText('Investigating')).toBeInTheDocument())
  })

  it('live build: says "none on record" rather than counting days from nowhere', async () => {
    live.api = {
      safetySummary: async () => ({
        today: '2026-09-26',
        year: 2026,
        total: 0,
        thisYear: 0,
        injuriesThisYear: 0,
        open: 0,
        underInvestigation: 0,
        lastOccurredAt: null,
        daysSinceLast: null,
        recordableTracked: false,
      }),
    }
    const { SafetyIncidents } = await import('@/screens/compliance/SafetyIncidents')
    renderWithProviders(<SafetyIncidents />, { role: 'hr' })
    expect(await screen.findByText('None on record')).toBeInTheDocument()
    /* HR reads the log but does not write it. */
    expect(screen.queryByRole('button', { name: /Report Incident/ })).toBeNull()
  })
})

describe('EquipmentCalibration', () => {
  it('adds equipment with its own interval and takes it out of service', async () => {
    const user = userEvent.setup()
    const { EquipmentCalibration } = await import('@/screens/compliance/EquipmentCalibration')
    renderWithProviders(<EquipmentCalibration />, { role: 'qc' })

    await user.click(await screen.findByRole('button', { name: /Add Equipment/ }))
    await user.type(screen.getByLabelText(/^Equipment/), 'Tyre pressure gauge PG-7')
    await user.type(screen.getByLabelText(/Calibration Interval/), '180')
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /Add Equipment/ }))
    await screen.findByText('Tyre pressure gauge PG-7')

    const row = () => rowOf('Tyre pressure gauge PG-7')
    expect(within(row()).getByText('180')).toBeInTheDocument()
    await user.click(within(row()).getByRole('button', { name: /Take Out of Service/ }))
    await waitFor(() => expect(within(row()).getByRole('button', { name: /Return to Service/ })).toBeInTheDocument())
  })

  it('live build: derives next due from the server and names the due-soon decision (D-070)', async () => {
    live.api = {
      calibrationStatus: async () => ({
        today: '2026-09-26',
        dueSoon: { configured: false, days: null, decision: 'D-070' },
        counts: { total: 1, inUse: 1, valid: 0, due_soon: 0, overdue: 1, failed: 0, never_calibrated: 0, no_interval: 0, out_of_service: 0, retired: 0 },
        rows: [],
      }),
    }
    const { EquipmentCalibration } = await import('@/screens/compliance/EquipmentCalibration')
    renderWithProviders(<EquipmentCalibration />, { role: 'qc' })
    expect(await screen.findByText('D-070')).toBeInTheDocument()
    expect(screen.getByText('Not configured', { selector: 'p.text-xs' })).toBeInTheDocument()
  })
})

describe('ContractManagement', () => {
  it('drafts a contract with an other counterparty and activates it', async () => {
    const user = userEvent.setup()
    const { ContractManagement } = await import('@/screens/accounting/ContractManagement')
    renderWithProviders(<ContractManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /New Contract/ }))
    await user.type(screen.getByLabelText(/^Contract\s*\*?$/), 'Workshop lease 2026')
    await user.selectOptions(screen.getByLabelText(/^Counterparty\b/), 'other')
    await user.type(await screen.findByLabelText(/Counterparty Name/), 'Al-Rashid Properties')
    await user.type(screen.getByLabelText(/Start Date/), '2026-01-01')
    await user.click(screen.getByRole('button', { name: /Draft Contract/ }))
    await screen.findByText('Workshop lease 2026')

    const row = () => rowOf('Workshop lease 2026')
    expect(within(row()).getByText('Draft')).toBeInTheDocument()
    expect(within(row()).queryByRole('button', { name: /Terminate/ })).toBeNull()
    await user.click(within(row()).getByRole('button', { name: /Activate/ }))
    await waitFor(() => expect(within(row()).getByRole('button', { name: /Terminate/ })).toBeInTheDocument())
  })

  it('links to the fleet contracts rather than duplicating them, and gives owner read only', async () => {
    const { ContractManagement } = await import('@/screens/accounting/ContractManagement')
    renderWithProviders(<ContractManagement />, { role: 'owner' })
    expect(await screen.findByRole('link', { name: /Open Fleet Contracts/ })).toHaveAttribute('href', '/fleet-contract')
    expect(screen.queryByRole('button', { name: /New Contract/ })).toBeNull()
  })
})
