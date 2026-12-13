import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WarrantyManagement } from '@/screens/accounting/WarrantyManagement'
import { renderWithProviders } from '../helpers/render'
import { acceptFixtureWrites } from '../helpers/fixture-writes'
import { repository } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'

/** Equipment warranties (BLK-004) — the screen no longer reads the fabricated
 *  `MOCK_WARRANTIES` array; it reads and writes `equipmentWarranties`
 *  (`GET/POST/PATCH/DELETE /equipment-warranties`), a plain generic
 *  collection with no bespoke router behind it. Unlike `CampaignFormModal`'s
 *  Send action — which needs a live messaging provider the fixture build
 *  cannot supply — create, edit and the claim transition here are all a
 *  field write the fixture repository genuinely performs, so this suite
 *  proves real behaviour rather than a documented refusal.
 *
 *  The fixture is session-scoped and mutating across tests in this file
 *  (`tests/unit/repository-fixture.test.ts`'s own discipline), so each case
 *  below works on a uniquely-named record of its own rather than asserting
 *  an absolute row count. */
describe('WarrantyManagement (fixture build) — fixture refusal (D1)', () => {
  /* The cases above stand in for the server; these pin what the fixture
   * build itself does with a write — refuse it, and show nothing as saved. */
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps the create form open and shows the fixture refusal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /New Warranty/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(screen.getByLabelText(/Item/), 'Frame Straightener Rig')
    await user.type(screen.getByLabelText(/Provider/), 'ChassisPro SA')
    await user.type(screen.getByLabelText(/Start Date/), '2026-01-01')
    await user.type(screen.getByLabelText(/End Date/), '2028-01-01')
    await user.click(screen.getByRole('button', { name: /Create Warranty/ }))

    expect(await within(dialog).findAllByText(/This build shows demo data/)).not.toHaveLength(0)
    expect(screen.queryByText('Warranty created')).toBeNull()
    expect(screen.queryByText('Frame Straightener Rig')).toBeNull()
  })

  it('reports a refused claim without changing the active warranty', async () => {
    const [warranty] = seedFixtureRows(repository.equipmentWarranties, [{
      id: 'W-TEST-1',
      warrantyNumber: 'W-TEST-1',
      itemName: 'Undercarriage Hoist',
      provider: 'HoistWorks Inc',
      coverage: 'full',
      start: '2025-06-01',
      end: '2027-06-01',
      status: 'active',
      claimedAt: null,
      claimNotes: null,
      notes: null,
    }])
    try {
      const user = userEvent.setup()
      renderWithProviders(<WarrantyManagement />, { role: 'accountant' })
      const item = await screen.findByText('Undercarriage Hoist')
      const row = item.closest('tr')
      if (!row) throw new Error('expected a table row for the seeded warranty')
      await user.click(within(row).getByRole('button', { name: /Mark as Claimed/ }))

      expect(await screen.findByText('Could not update warranty')).toBeInTheDocument()
      expect(screen.getByText(/This build shows demo data/)).toBeInTheDocument()
      expect(within(row).getByText('Active')).toBeInTheDocument()
      expect(within(row).getByRole('button', { name: /Mark as Claimed/ })).toBeInTheDocument()
      expect(screen.queryByText('Warranty marked as claimed')).toBeNull()
    } finally {
      removeFixtureRows(repository.equipmentWarranties, (row) => row._id === warranty._id)
    }
  })
})

describe('WarrantyManagement (fixture build)', () => {
  beforeEach(() => {
    /* The fixture repository refuses writes (D1); these cases walk the form to
     * the stored row, so the server's part is stood in for here. */
    acceptFixtureWrites('equipmentWarranties')
  })

  it('creates a warranty through the form, and it appears in the list', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /New Warranty/ }))
    await user.type(screen.getByLabelText(/Item/), 'Frame Straightener Rig')
    await user.type(screen.getByLabelText(/Provider/), 'ChassisPro SA')
    await user.type(screen.getByLabelText(/Start Date/), '2026-01-01')
    await user.type(screen.getByLabelText(/End Date/), '2028-01-01')
    await user.click(screen.getByRole('button', { name: /Create Warranty/ }))

    expect(await screen.findByText('Frame Straightener Rig')).toBeInTheDocument()
    expect(await screen.findByText('ChassisPro SA')).toBeInTheDocument()
  })

  it('marks an active warranty claimed, a real status write rather than an optimistic label', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /New Warranty/ }))
    await user.type(screen.getByLabelText(/Item/), 'Undercarriage Hoist')
    await user.type(screen.getByLabelText(/Provider/), 'HoistWorks Inc')
    await user.type(screen.getByLabelText(/Start Date/), '2025-06-01')
    await user.type(screen.getByLabelText(/End Date/), '2027-06-01')
    await user.click(screen.getByRole('button', { name: /Create Warranty/ }))
    await screen.findByText('Undercarriage Hoist')

    const row = screen.getByText('Undercarriage Hoist').closest('tr')
    if (!row) throw new Error('expected a table row for the created warranty')
    await user.click(within(row).getByRole('button', { name: /Mark as Claimed/ }))

    await waitFor(() => {
      const refreshedRow = screen.getByText('Undercarriage Hoist').closest('tr')
      if (!refreshedRow) throw new Error('row disappeared after claiming')
      expect(within(refreshedRow).getByText('Claimed')).toBeInTheDocument()
    })
    // The lifecycle move is real: the Claim action is gone once claimed.
    const claimedRow = screen.getByText('Undercarriage Hoist').closest('tr')
    if (!claimedRow) throw new Error('expected a table row after claiming')
    expect(within(claimedRow).queryByRole('button', { name: /Mark as Claimed/ })).toBeNull()
  })

  /* Both modals are mounted only while open, because a form takes its values
   * when it mounts. Kept alive between openings, Edit came up blank whatever
   * row it was tapped on, and a second New Warranty carried the last one's. */
  it('opens Edit on the record that was tapped, not on a blank form', async () => {
    const [warranty] = seedFixtureRows(repository.equipmentWarranties, [{
      id: 'W-TEST-2',
      warrantyNumber: 'W-TEST-2',
      itemName: 'Tyre Changer',
      provider: 'BlendWorks SA',
      coverage: 'extended',
      start: '2025-03-01',
      end: '2027-03-01',
      status: 'active',
      claimedAt: null,
      claimNotes: null,
      notes: null,
    }])
    try {
      const user = userEvent.setup()
      renderWithProviders(<WarrantyManagement />, { role: 'accountant' })
      const item = await screen.findByText('Tyre Changer')
      const row = item.closest('tr')
      if (!row) throw new Error('expected a table row for the seeded warranty')
      await user.click(within(row).getByRole('button', { name: /^Edit$/ }))

      const dialog = await screen.findByRole('dialog')
      expect(within(dialog).getByDisplayValue('Tyre Changer')).toBeInTheDocument()
      expect(within(dialog).getByDisplayValue('BlendWorks SA')).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.equipmentWarranties, (row) => row._id === warranty._id)
    }
  })

  it('opens New Warranty blank again once a warranty has been created', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /New Warranty/ }))
    fireEvent.change(screen.getByLabelText(/Item/), { target: { value: 'Bead Blender' } })
    fireEvent.change(screen.getByLabelText(/Provider/), { target: { value: 'BlendWorks SA' } })
    fireEvent.change(screen.getByLabelText(/Start Date/), { target: { value: '2026-01-01' } })
    fireEvent.change(screen.getByLabelText(/End Date/), { target: { value: '2028-01-01' } })
    await user.click(screen.getByRole('button', { name: /Create Warranty/ }))
    await screen.findByText('Bead Blender')

    await user.click(screen.getByRole('button', { name: /New Warranty/ }))
    expect(await screen.findByLabelText(/Item/)).toHaveValue('')
  })

  it('hides New Warranty, Edit and Mark as Claimed from a role with no accounting edit grant', async () => {
    renderWithProviders(<WarrantyManagement />, { role: 'technician' })
    expect(await screen.findByRole('heading', { name: 'Warranty Management' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Warranty/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Edit$/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mark as Claimed/ })).toBeNull()
  })
})
