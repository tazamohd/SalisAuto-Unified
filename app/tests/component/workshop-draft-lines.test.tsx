import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'

/** The draft estimate's live line editor (P1-1, C2).
 *
 *  A draft holds the lines it is given: three labour lines and two parts
 *  picked from inventory (name, price and stock from the catalog, the SKU
 *  carried on the line), plus a failed inspection item raised as a line — and
 *  saving is the full-replace `PATCH /estimates/:id`, after which the totals
 *  the screen prints are the server's. The editor exists only while the
 *  estimate is a draft; once it is sent the tables are the record. */

const h = vi.hoisted(() => ({
  replaced: [] as unknown[][],
  serverLines: [] as Record<string, unknown>[],
  rows: {} as Record<string, Record<string, unknown>[]>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => h.rows[key] ?? []
  const collection = (key: string) => ({
    async list() {
      return { rows: rows(key), page: { page: 1, pageSize: 200, total: rows(key).length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rows(key).find((r: { _id?: string; id?: string }) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update() {
      return {}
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
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchEstimateLines: async () => ({ rows: h.serverLines }),
    replaceEstimateLines: async (ref: string, lines: unknown) => {
      h.replaced.push([ref, lines])
      return {}
    },
  }
})

/** The default board the editor is tested against; a test overrides one
 *  collection by rewriting `h.rows[key]` before it renders. */
function defaultRows(): Record<string, Record<string, unknown>[]> {
  return {
    jobs: [
      { _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium', stage: 'estimate' },
    ],
    estimates: [
      { _id: 'E1', id: 'EST-9001', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '0 SAR', status: 'draft', jobCardId: 'J1', subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
    ],
    inspectionFindings: [
      { _id: 'F1', jobCardId: 'J1', category: 'brakes', item: 'Brake pads worn', severity: 'attention', estimateLineId: null },
    ],
    cannedJobs: [],
    parts: [
      { _id: 'P1', name: 'Brake Pads (Front)', sku: 'BP-FR-220', stock: 18, price: '310 SAR', priceHalalas: 31_000 },
      { _id: 'P2', name: 'Oil Filter (Toyota)', sku: 'OF-TY-118', stock: 142, price: '45 SAR', priceHalalas: 4_500 },
    ],
  }
}

beforeEach(() => {
  h.replaced = []
  h.serverLines = []
  h.rows = defaultRows()
})

async function addLabour(user: ReturnType<typeof userEvent.setup>, index: number, desc: string, hours: string, rate: string) {
  await user.click(screen.getAllByRole('button', { name: 'Add labour line' })[0]!)
  const row = screen.getAllByLabelText('Description')[index]!
  await user.type(row, desc)
  await user.type(screen.getAllByLabelText('Hours')[index]!, hours)
  await user.type(screen.getAllByLabelText('Rate (SAR)')[index]!, rate)
}

async function addPart(user: ReturnType<typeof userEvent.setup>, index: number, sku: string) {
  await user.click(screen.getAllByRole('button', { name: 'Add part line' })[0]!)
  await user.selectOptions(screen.getAllByLabelText('From inventory')[index]!, sku)
}

describe('WorkshopEstimate — the draft line editor', () => {
  it('holds 3 labour lines and 2 inventory parts, saves them through the full-replace PATCH', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor', route: '/workshop-estimate?id=A1B2C3D4' })

    await screen.findByText('Edit draft lines')

    /* Three labour lines. */
    await addLabour(user, 0, 'Diagnostics', '1.5', '150')
    await addLabour(user, 1, 'Brake repair', '2', '180')
    await addLabour(user, 2, 'Inspection', '1', '170')
    /* Two parts, picked from inventory — description and price arrive with
     * the SKU, and the line says which part it is. */
    await addPart(user, 0, 'BP-FR-220')
    await addPart(user, 1, 'OF-TY-118')

    await user.click(screen.getByRole('button', { name: 'Save lines' }))

    await waitFor(() => expect(h.replaced).toHaveLength(1))
    const [ref, lines] = h.replaced[0]! as [string, { kind: string; description: string; qty: number; unitPriceHalalas: number; partSku?: string }[]]
    expect(ref).toBe('E1')
    expect(lines).toHaveLength(5)
    expect(lines.filter((line) => line.kind === 'labour')).toHaveLength(3)
    const parts = lines.filter((line) => line.kind === 'part')
    expect(parts).toMatchObject([
      { description: 'Brake Pads (Front)', qty: 1, unitPriceHalalas: 31_000, partSku: 'BP-FR-220' },
      { description: 'Oil Filter (Toyota)', qty: 1, unitPriceHalalas: 4_500, partSku: 'OF-TY-118' },
    ])
    expect(screen.getByText('Lines saved')).toBeInTheDocument()
  })

  it('raises a failed inspection item as a line, and labels a typed part as non-stock', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor', route: '/workshop-estimate?id=A1B2C3D4' })

    await screen.findByText('Edit draft lines')
    /* The finding the button will raise is named under it — in the board's
     * recommended group and in the editor's own list, so "named" is a count. */
    expect(screen.getAllByText('Brake pads worn').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Add recommended from inspection' }))
    /* A raised line starts unpriced — the finding says WHAT, the desk prices
     * it — and an unpriced line cannot be saved, which is the toast's job. */
    await user.type(screen.getAllByLabelText('Unit Price')[0]!, '95')

    /* A part line left on free text carries the non-stock label, and its SKU
     * stays off the wire. The raised finding is a part with no SKU yet, so it
     * wears the label too until someone picks one. */
    await user.click(screen.getByRole('button', { name: 'Add part line' }))
    await user.type(screen.getAllByLabelText('Description')[1]!, 'Bulb — non-stock')
    await user.type(screen.getAllByLabelText('Unit Price')[1]!, '12')

    expect(screen.getAllByText('Non-stock')).toHaveLength(2)
    /* The finding became the first line (a part, editable into labour). */
    expect((screen.getAllByLabelText('Description')[0] as HTMLInputElement).value).toBe('Brake pads worn')

    await user.click(screen.getByRole('button', { name: 'Save lines' }))
    await waitFor(() => expect(h.replaced).toHaveLength(1))
    const [, lines] = h.replaced[0]! as [string, { description: string; partSku?: string }[]]
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatchObject({ description: 'Brake pads worn', kind: 'part' })
    expect(lines[0]).not.toHaveProperty('partSku')
    expect(lines[1]).toMatchObject({ description: 'Bulb — non-stock' })
    expect(lines[1]).not.toHaveProperty('partSku')
  })

  it('keeps the Arabic of a bilingual line description through a quantity-only edit, and drops it once the English changes', async () => {
    h.serverLines = [
      { id: 'L1', description: 'Oil change', descriptionAr: 'تغيير الزيت', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      { id: 'L2', description: 'Wheel alignment', descriptionAr: 'ضبط الزوايا', kind: 'labour', qty: 1, unitPriceHalalas: 15_000 },
    ]
    const user = userEvent.setup()
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor', route: '/workshop-estimate?id=A1B2C3D4' })

    await screen.findByText('Edit draft lines')
    await waitFor(() => expect(screen.getAllByLabelText('Hours')).toHaveLength(2))
    const hours = screen.getAllByLabelText('Hours')[0]!
    await user.clear(hours)
    await user.type(hours, '2')
    await user.type(screen.getAllByLabelText('Description')[1]!, ' (4 wheels)')
    await user.click(screen.getByRole('button', { name: 'Save lines' }))

    await waitFor(() => expect(h.replaced).toHaveLength(1))
    const lines = h.replaced[0]![1] as Record<string, unknown>[]
    expect(lines[0]).toMatchObject({ description: 'Oil change', descriptionAr: 'تغيير الزيت', qty: 2 })
    expect(lines[1]).toMatchObject({ description: 'Wheel alignment (4 wheels)' })
    expect(lines[1]).not.toHaveProperty('descriptionAr')
  })

  it('is gone once the estimate is sent — the tables are the record', async () => {
    /* The sent estimate: the same card, put forward. The mock's rows are
     * hoisted state, so the swap happens before the first render. */
    const { WorkshopEstimate } = await import('@/screens/workshop/WorkshopEstimate')
    h.rows.estimates = [
      { _id: 'E1', id: 'EST-9001', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '0 SAR', status: 'sent', jobCardId: 'J1', subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
    ]
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor', route: '/workshop-estimate?id=A1B2C3D4' })

    await screen.findByText('EST-9001')
    expect(screen.queryByText('Edit draft lines')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add part line' })).not.toBeInTheDocument()
  })
})
