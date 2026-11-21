import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BranchStockResponse, BranchStockRow } from '@contract'
import { Inventory, type MovementApi, type MovementInput } from '@/screens/feature/Inventory'
import { shelfIsLow, transferSources } from '@/screens/feature/inventory/branch-stock'
import type { BranchStockApi, BranchStockFilter } from '@/screens/feature/inventory/transport'
import { renderWithProviders } from './helpers/render'
import { expectNoDeveloperText } from './helpers/server-gap'

/** The "By Branch" tab (2030-XBS): parts down the side, every branch's shelf
 *  across, and a transfer that names its source and destination by picking,
 *  not by typing an id. The transports are injected; the real ones are the
 *  server's to prove (`server/tests/branch-stock.test.ts`). */

const RIYADH = '01JAAAAAAAAAAAAAAAAAAABR01'
const JEDDAH = '01JAAAAAAAAAAAAAAAAAAABR02'

function row(over: Partial<BranchStockRow> = {}): BranchStockRow {
  return {
    partId: '01JPART00000000000000000A1',
    sku: 'BRK-PAD-01',
    name: 'Front brake pads',
    reorderLevel: 4,
    totalOnHand: 12,
    reserved: 0,
    homeBranchId: null,
    byBranch: { [RIYADH]: 9, [JEDDAH]: 3 },
    unallocated: 0,
    ...over,
  }
}

function response(rows: BranchStockRow[], viewerBranchId: string | null = null): BranchStockResponse {
  return {
    branches: [
      { id: RIYADH, name: 'Riyadh Main', nameAr: 'الرياض الرئيسي', isMain: true },
      { id: JEDDAH, name: 'Jeddah Branch', nameAr: 'فرع جدة', isMain: false },
    ],
    rows,
    total: rows.length,
    limit: 50,
    offset: 0,
    viewerBranchId,
  }
}

function fakeBranchStock(body: BranchStockResponse | Error) {
  const calls: BranchStockFilter[] = []
  const api: BranchStockApi = {
    async list(filter) {
      calls.push(filter)
      if (body instanceof Error) throw body
      return body
    },
  }
  return { api, calls }
}

function fakeMovements() {
  const recorded: { ref: string; input: MovementInput }[] = []
  const api: MovementApi = {
    async list() {
      return []
    },
    async record(ref, input) {
      recorded.push({ ref, input })
      return []
    },
    async reserve() {},
    async release() {},
  }
  return { api, recorded }
}

async function openBranchTab(
  branchStockApi: BranchStockApi | null,
  options: { role?: 'owner' | 'parts' | 'advisor'; movements?: MovementApi; language?: 'en' | 'ar' } = {},
) {
  const user = userEvent.setup()
  renderWithProviders(<Inventory api={options.movements ?? null} branchStockApi={branchStockApi} />, {
    role: options.role ?? 'owner',
    language: options.language,
  })
  await user.click(screen.getByRole('tab', { name: options.language === 'ar' ? /حسب الفرع/ : /by branch/i }))
  return user
}

describe('transferSources', () => {
  const branches = response([]).branches

  it('offers a branch-scoped account only its own shelf, and only when it holds some', () => {
    expect(transferSources(row(), branches, JEDDAH)).toEqual([{ value: JEDDAH, branchId: JEDDAH, available: 3 }])
    expect(transferSources(row({ byBranch: { [RIYADH]: 9 } }), branches, JEDDAH)).toEqual([])
  })

  it('offers a branch-scoped account nothing for a part that belongs to one branch', () => {
    expect(transferSources(row({ homeBranchId: JEDDAH }), branches, JEDDAH)).toEqual([])
  })

  it('offers an organization-wide account every stocked shelf and the unallocated stock', () => {
    const sources = transferSources(row({ unallocated: 2 }), branches, null)
    expect(sources.map((source) => [source.branchId, source.available])).toEqual([
      [RIYADH, 9],
      [JEDDAH, 3],
      [null, 2],
    ])
  })
})

describe('shelfIsLow', () => {
  it('marks a shelf at or below the reorder point that still holds some', () => {
    expect(shelfIsLow(row(), 3)).toBe(true)
    expect(shelfIsLow(row(), 4)).toBe(true)
    expect(shelfIsLow(row(), 5)).toBe(false)
    expect(shelfIsLow(row(), 0)).toBe(false)
    expect(shelfIsLow(row(), undefined)).toBe(false)
  })
})

describe('the By Branch tab', () => {
  it('shows each branch as a column with its shelf quantity, and no price', async () => {
    const { api } = fakeBranchStock(response([row()]))
    await openBranchTab(api)
    const table = await screen.findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Riyadh Main' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Jeddah Branch' })).toBeInTheDocument()
    const cells = within(table).getAllByRole('cell').map((cell) => cell.textContent)
    expect(cells).toEqual(expect.arrayContaining(['Front brake pads', 'BRK-PAD-01', '9', '3', '12']))
    expect(within(table).queryByRole('columnheader', { name: /price|cost/i })).not.toBeInTheDocument()
  })

  it('names the branches in Arabic when the app is in Arabic', async () => {
    const { api } = fakeBranchStock(response([row()]))
    await openBranchTab(api, { language: 'ar' })
    const table = await screen.findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'فرع جدة' })).toBeInTheDocument()
  })

  it('asks the server for low parts only when the filter is on', async () => {
    const { api, calls } = fakeBranchStock(response([row()]))
    const user = await openBranchTab(api)
    await screen.findByRole('table')
    await user.click(screen.getByRole('checkbox', { name: /only parts low somewhere/i }))
    await waitFor(() => expect(calls.at(-1)).toMatchObject({ low: true, offset: 0 }))
  })

  it('says why it is empty when the request fails', async () => {
    const { api } = fakeBranchStock(new Error('boom'))
    await openBranchTab(api)
    expect(await screen.findByText(/couldn't load stock by branch/i)).toBeInTheDocument()
  })

  it('explains that it needs the API when there is no transport', async () => {
    await openBranchTab(null)
    expect(await screen.findByText('Stock by branch needs the live server')).toBeInTheDocument()
    expectNoDeveloperText()
  })

  it('offers no transfer to a role that may not move stock', async () => {
    const { api } = fakeBranchStock(response([row()]))
    await openBranchTab(api, { role: 'advisor', movements: fakeMovements().api })
    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: /^transfer/i })).not.toBeInTheDocument()
  })
})

describe('transferring from the By Branch tab', () => {
  it('sends a transfer from the viewer’s own shelf to the branch picked', async () => {
    const { api } = fakeBranchStock(response([row()], JEDDAH))
    const movements = fakeMovements()
    const user = await openBranchTab(api, { role: 'parts', movements: movements.api })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: /transfer — front brake pads/i }))
    const dialog = await screen.findByRole('dialog')

    await user.selectOptions(within(dialog).getByLabelText(/^to/i), RIYADH)
    await user.type(within(dialog).getByLabelText(/quantity transferred/i), '2')
    await user.type(within(dialog).getByLabelText(/reason/i), 'Riyadh ran out')
    await user.click(within(dialog).getByRole('button', { name: /^transfer$/i }))

    await waitFor(() => expect(movements.recorded).toHaveLength(1))
    // A branch-scoped account does not name its source: the server uses its own branch.
    expect(movements.recorded[0]).toEqual({
      ref: '01JPART00000000000000000A1',
      input: { type: 'transfer', qty: 2, toBranchId: RIYADH, reason: 'Riyadh ran out' },
    })
  })

  it('refuses more than the source shelf holds before asking the server', async () => {
    const { api } = fakeBranchStock(response([row()], JEDDAH))
    const movements = fakeMovements()
    const user = await openBranchTab(api, { role: 'parts', movements: movements.api })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: /transfer — front brake pads/i }))
    const dialog = await screen.findByRole('dialog')

    await user.selectOptions(within(dialog).getByLabelText(/^to/i), RIYADH)
    await user.type(within(dialog).getByLabelText(/quantity transferred/i), '4')
    await user.type(within(dialog).getByLabelText(/reason/i), 'Too many')
    await user.click(within(dialog).getByRole('button', { name: /^transfer$/i }))

    expect(await within(dialog).findByText(/only this many can be taken from here: 3/i)).toBeInTheDocument()
    expect(movements.recorded).toHaveLength(0)
  })

  it('lets an organization-wide account allocate unallocated stock', async () => {
    const { api } = fakeBranchStock(response([row({ byBranch: {}, unallocated: 5, totalOnHand: 5 })]))
    const movements = fakeMovements()
    const user = await openBranchTab(api, { role: 'owner', movements: movements.api })
    await screen.findByRole('table')
    await user.click(screen.getByRole('button', { name: /transfer — front brake pads/i }))
    const dialog = await screen.findByRole('dialog')

    await user.selectOptions(within(dialog).getByLabelText(/^to/i), JEDDAH)
    await user.type(within(dialog).getByLabelText(/quantity transferred/i), '5')
    await user.type(within(dialog).getByLabelText(/reason/i), 'Stock Jeddah')
    await user.click(within(dialog).getByRole('button', { name: /^transfer$/i }))

    await waitFor(() => expect(movements.recorded).toHaveLength(1))
    expect(movements.recorded[0]!.input).toMatchObject({ fromBranchId: null, toBranchId: JEDDAH, qty: 5 })
  })
})
