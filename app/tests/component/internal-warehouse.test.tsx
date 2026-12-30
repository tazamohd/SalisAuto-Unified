import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InternalWarehouse } from '@/screens/inventory/InternalWarehouse'
import { repository, type PartRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Internal Warehouse (BLK-004) — the screen no longer renders the hardcoded
 *  `ZONES` array whose capacity, utilisation and item counts were invented and
 *  whose four KPIs were then computed from that invention. It reads
 *  `warehouseZones` (`GET/PATCH /warehouse-zones`) and `parts`
 *  (`GET /inventory`), and every count and percentage on it is derived from the
 *  parts actually assigned to each zone.
 *
 *  That derivation is the thing worth proving, so these cases do not merely
 *  check that a percentage appears: they put real stock into a bay through the
 *  repository and assert the bay's numbers follow. A recorded item count would
 *  pass a "renders a percentage" test and fail these.
 *
 *  The fixture repository refuses every write, so stock is arranged through
 *  the test-only `seedFixtureRows` side door and every case removes what it
 *  seeded with `removeFixtureRows`. Seeding new rows rather than re-assigning a
 *  seeded part stays deliberate: the design-bundle fixture rows carry no id of
 *  their own (they predate the API), so they cannot be the subject of a generic
 *  update in this build.
 */

function addStock(part: {
  name: string
  sku: string
  stock: number
  zoneCode: string | null
}): string {
  const [created] = seedFixtureRows(repository.parts, [
    {
      name: part.name,
      sku: part.sku,
      stock: part.stock,
      reorder: 5,
      price: 'SAR 100',
      zoneCode: part.zoneCode,
    } as unknown as PartRow,
  ])
  const id = created._id
  if (!id) throw new Error('expected seedFixtureRows to assign an id')
  return id
}

async function rowFor(name: string): Promise<HTMLElement> {
  /* Scoped to the table: the success toast repeats the zone name for 5 s. */
  const cell = await within(await screen.findByRole('table')).findByText(name)
  const row = cell.closest('tr')
  if (!row) throw new Error(`expected a table row for ${name}`)
  return row
}

describe('InternalWarehouse (fixture build)', () => {
  it('derives each zone utilisation from the stock assigned to it', async () => {
    renderWithProviders(<InternalWarehouse />, { role: 'parts' })

    /* A1 Main Floor holds the oil filters (142) and the brake pads (18) — 160
     * of a recorded 500-unit capacity. */
    const mainFloor = await rowFor('Main Floor')
    expect(within(mainFloor).getByText('32%')).toBeInTheDocument()
    expect(within(mainFloor).getByText('160')).toBeInTheDocument()
    expect(within(mainFloor).getByText('500')).toBeInTheDocument()
    expect(within(mainFloor).getByText('2')).toBeInTheDocument()

    /* A2 Mezzanine holds the air filters (96) and spark plugs (12) of 200. */
    expect(within(await rowFor('Mezzanine')).getByText('54%')).toBeInTheDocument()

    /* An empty bay reads 0% and is not hidden — Golden Path 7 depends on the
     * Receiving bay being here whether or not stock is sitting in it. */
    expect(within(await rowFor('Receiving')).getByText('0%')).toBeInTheDocument()

    /* The KPI is the real totals over each other (268 of 1,100), not an average
     * of the per-zone percentages. */
    expect(screen.getByText('1100')).toBeInTheDocument()
    expect(screen.getByText('24%')).toBeInTheDocument()
  })

  it('follows the stock: putting units into an empty bay is what fills it', async () => {
    /* A4 Hazmat is empty and holds 50 units. */
    const id = addStock({ name: 'Coolant Drum', sku: 'CL-DR-500', stock: 25, zoneCode: 'A4' })
    try {
      renderWithProviders(<InternalWarehouse />, { role: 'parts' })
      const hazmat = await rowFor('Hazmat')
      expect(within(hazmat).getByText('50%')).toBeInTheDocument()
      expect(within(hazmat).getByText('25')).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.parts, (r) => r._id === id)
    }
  })

  it('shows a bay over its capacity as Full, a state nothing records', async () => {
    /* A6 Shipping holds 120 units; 150 in it is over capacity. */
    const id = addStock({ name: 'Pallet Of Filters', sku: 'PL-FL-001', stock: 150, zoneCode: 'A6' })
    try {
      renderWithProviders(<InternalWarehouse />, { role: 'parts' })
      const shipping = await rowFor('Shipping')
      expect(within(shipping).getByText('125%')).toBeInTheDocument()
      expect(within(shipping).getByText('Full')).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.parts, (r) => r._id === id)
    }
  })

  it('reports stock that is not put away instead of dropping it from the totals', async () => {
    const id = addStock({ name: 'Unracked Hoses', sku: 'UH-000-1', stock: 7, zoneCode: null })
    try {
      renderWithProviders(<InternalWarehouse />, { role: 'parts' })
      expect(await screen.findByText(/Not yet put away/)).toBeInTheDocument()
      expect(screen.getByText(/1 items · 7 units/)).toBeInTheDocument()
    } finally {
      removeFixtureRows(repository.parts, (r) => r._id === id)
    }
  })

  it('refuses the lifecycle move on the demo build rather than relabeling the bay', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InternalWarehouse />, { role: 'parts' })

    const hazmat = await rowFor('Hazmat')
    await user.click(within(hazmat).getByRole('button', { name: /Under Maintenance/ }))

    /* The fixture build refuses the status write, and the screen reports the
     * refusal instead of moving the label: the toast names the fix, the bay
     * stays Active, and the return action is never offered for it. */
    expect(await screen.findByText('Could not update zone')).toBeInTheDocument()
    expect(screen.getByText(/This build shows demo data\. Saving needs the workshop's server, which this build is not connected to\./)).toBeInTheDocument()
    expect(screen.queryByText('Zone under maintenance')).toBeNull()
    expect(within(await rowFor('Hazmat')).getByText('Active')).toBeInTheDocument()
    expect(within(await rowFor('Hazmat')).queryByRole('button', { name: /Return to Service/ })).toBeNull()
  })

  it('hides the lifecycle action from a role with only inventory view', async () => {
    renderWithProviders(<InternalWarehouse />, { role: 'technician' })
    expect(await screen.findByText('Main Floor')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Under Maintenance/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Return to Service/ })).toBeNull()
  })
})
