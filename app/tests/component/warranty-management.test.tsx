import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WarrantyManagement } from '@/screens/accounting/WarrantyManagement'
import { renderWithProviders } from '../helpers/render'
import { removeFixtureRows, repository, seedFixtureRows } from '@/data/repository'

/** Equipment warranties (BLK-004) use the generic `equipmentWarranties`
 *  collection. Runtime fixture writes refuse (D1); the lifecycle case arranges
 *  its row through the test-only seeding seam and proves a refused update does
 *  not change the status shown. */
describe('WarrantyManagement (fixture build)', () => {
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

    expect(await within(dialog).findAllByText(/This build reads demo data/)).not.toHaveLength(0)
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
      expect(screen.getByText(/This build reads demo data/)).toBeInTheDocument()
      expect(within(row).getByText('Active')).toBeInTheDocument()
      expect(within(row).getByRole('button', { name: /Mark as Claimed/ })).toBeInTheDocument()
      expect(screen.queryByText('Warranty marked as claimed')).toBeNull()
    } finally {
      removeFixtureRows(repository.equipmentWarranties, (row) => row._id === warranty._id)
    }
  })

  it('hides New Warranty, Edit and Mark as Claimed from a role with no accounting edit grant', async () => {
    renderWithProviders(<WarrantyManagement />, { role: 'technician' })
    expect(await screen.findByRole('heading', { name: 'Warranty Management' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Warranty/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Edit$/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mark as Claimed/ })).toBeNull()
  })
})
