import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { repository, type Collection, type CollectionKey, type PayablesSummary } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen (build-registry.mjs reads this exact form). */
import { AccountsPayable } from '@/screens/accounting/AccountsPayable'

/** RAC9 — the input VAT a supplier bill is offered before anyone types it, on
 *  the form that records the bill, and the warning when it is zero.
 *
 *  The figures are pinned in `tests/unit/supplier-bill-vat.test.ts`; this is
 *  the form: what the VAT field shows as the net, the VAT number and the
 *  linked order change, what wins once the user types, the warning's two
 *  causes, and — the point of it — what is sent to the server. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get payablesApi() {
      return live.api
    },
  }
})

const SUMMARY: PayablesSummary = {
  asOf: '2031-06-30',
  openCount: 0,
  outstandingHalalas: 0,
  overdueHalalas: 0,
  dueNext7DaysHalalas: 0,
  buckets: [],
  authority: { ceilingHalalas: 2_500_000, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
}

const VAT = '300000000000003'

/* A received order with mixed rates on its lines: SAR 1,000.00 net and
 * SAR 120.00 of VAT, where the standard rate would be SAR 150.00. */
const WHOLE_ORDER = { code: 'PO-2031-0077', amount: '1,120 SAR', status: 'received', subtotalHalalas: 100_000, taxHalalas: 12_000, totalHalalas: 112_000 }

function collectionOf(key: 'suppliers' | 'purchaseOrders'): Collection<Record<string, unknown>> {
  return (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key]
}

function seed<TRow extends Record<string, unknown>>(key: 'suppliers' | 'purchaseOrders', rows: readonly TRow[]): TRow[] {
  return seedFixtureRows(collectionOf(key) as Collection<TRow>, rows)
}

/* The fixture store outlives a test: what one test seeded, the next must not
 * see — two suppliers of one name would make the option ambiguous. */
function unseed(key: 'suppliers' | 'purchaseOrders'): void {
  removeFixtureRows(collectionOf(key), () => true)
}

/* Opens the form and picks the supplier. Its option appears only once the
 * suppliers have loaded, and a select set to a value it has no option for
 * keeps nothing — so the option is waited for. */
async function openBillForm(supplier: { name: string }) {
  live.isLive = true
  live.api = { summary: vi.fn(async () => SUMMARY), create: vi.fn(async () => ({ code: 'BILL-2031-0900' })) }
  renderWithProviders(<AccountsPayable />, { role: 'accountant' })
  /* The button stays disabled until the server's summary has said the role
   * may record bills. */
  const record = await screen.findByRole('button', { name: 'New bill' })
  await waitFor(() => expect(record).not.toBeDisabled())
  fireEvent.click(record)
  const dialog = await screen.findByRole('dialog')
  const supplierOption = (await within(dialog).findByRole('option', { name: supplier.name })) as HTMLOptionElement
  fireEvent.change(within(dialog).getByLabelText('Supplier'), { target: { value: supplierOption.value } })
  fireEvent.change(within(dialog).getByLabelText('Supplier bill no.'), { target: { value: 'GP-801' } })
  return dialog
}

const vatField = (dialog: HTMLElement) => within(dialog).getByLabelText('VAT (SAR)') as HTMLInputElement

const ZERO_WARNING = 'Input VAT is zero: nothing on this bill will be claimed back.'

beforeEach(() => {
  live.isLive = false
  live.api = null
  unseed('suppliers')
  unseed('purchaseOrders')
})

describe('Record a supplier bill — the input VAT it is offered (RAC9)', () => {
  it('a net with no VAT number yet offers nothing, and says that nothing will be claimed', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)
    expect(vat.value).toBe('')
    /* No net yet: nothing to warn about. */
    expect(screen.queryByText(ZERO_WARNING)).not.toBeInTheDocument()

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    expect(vat.value).toBe('')
    expect(screen.getByText(ZERO_WARNING)).toBeInTheDocument()
    expect(
      screen.getByText(
        'The supplier’s VAT number is missing, so the standard 15% was not filled in. Add it if the tax invoice carries VAT — input tax is claimable only against a valid tax invoice.',
      ),
    ).toBeInTheDocument()
    /* Not a block: a zero-rated bill can still be recorded. */
    expect(within(dialog).getByRole('button', { name: 'Record bill' })).not.toBeDisabled()
  })

  it('the supplier’s VAT number fills in the standard 15% of the net, exactly', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '333.33' } })
    expect(vat.value).toBe('')
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    /* SAR 333.33 × 15% = 49.9995: rounded once, half-up, to SAR 50.00. */
    expect(vat.value).toBe('50.00')
    expect(screen.getByText('The standard 15% of the net. Confirm it against the supplier’s tax invoice.')).toBeInTheDocument()
    expect(screen.queryByText(ZERO_WARNING)).not.toBeInTheDocument()

    /* And it follows the net while nobody has typed the field. */
    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    expect(vat.value).toBe('150.00')
  })

  it('a bill for the whole purchase order carries the order’s own VAT, not the standard rate', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    seed('purchaseOrders', [{ ...WHOLE_ORDER, supplierId: supplier._id }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    const order = await within(dialog).findByRole('option', { name: 'PO-2031-0077 — 1,120 SAR' })
    fireEvent.change(within(dialog).getByLabelText('Purchase order (optional)'), {
      target: { value: (order as HTMLOptionElement).value },
    })
    expect(vat.value).toBe('120.00')
    expect(screen.getByText('Carried from the purchase order’s VAT. Confirm it against the supplier’s tax invoice.')).toBeInTheDocument()
    /* No VAT number typed, and the bill now carries VAT: the form asks for
     * one, as it did before. */
    expect(screen.getByText('A bill that carries VAT needs the supplier’s 15-digit VAT number.')).toBeInTheDocument()
    expect(screen.queryByText(ZERO_WARNING)).not.toBeInTheDocument()
  })

  it('a bill for part of that order is offered the standard rate, never a share of the order’s VAT', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    seed('purchaseOrders', [{ ...WHOLE_ORDER, supplierId: supplier._id }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)

    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '500.00' } })
    const order = await within(dialog).findByRole('option', { name: 'PO-2031-0077 — 1,120 SAR' })
    fireEvent.change(within(dialog).getByLabelText('Purchase order (optional)'), {
      target: { value: (order as HTMLOptionElement).value },
    })
    expect(vat.value).toBe('75.00')
    expect(screen.getByText('The standard 15% of the net. Confirm it against the supplier’s tax invoice.')).toBeInTheDocument()
  })

  it('whatever the user types wins, and keeps winning when the net changes', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    expect(vat.value).toBe('150.00')

    fireEvent.change(vat, { target: { value: '100.00' } })
    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '2000.00' } })
    expect(vat.value).toBe('100.00')
    expect(screen.queryByText(/Confirm it against the supplier’s tax invoice/)).not.toBeInTheDocument()
    expect(screen.queryByText(ZERO_WARNING)).not.toBeInTheDocument()
  })

  it('a VAT typed as zero is the user’s call, warned about and still recordable', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)
    const vat = vatField(dialog)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    expect(vat.value).toBe('150.00')
    fireEvent.change(vat, { target: { value: '0.00' } })

    expect(screen.getByText(ZERO_WARNING)).toBeInTheDocument()
    expect(
      screen.getByText('The bill carries no VAT. Leave it at zero only if the supplier’s tax invoice charges none.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Record bill' })).not.toBeDisabled()
  })

  it.each(['abc', '12abc', '1234,50'])('refuses "%s" as the net or the VAT, and says so', async (typed) => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)
    const record = within(dialog).getByRole('button', { name: 'Record bill' })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    fireEvent.change(vatField(dialog), { target: { value: typed } })
    expect(record).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter an amount such as 6500.00.')
    fireEvent.change(vatField(dialog), { target: { value: '150.00' } })
    expect(record).toBeEnabled()
    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: typed } })
    expect(record).toBeDisabled()
  })

  it('records the figure the form shows: the default is what the server receives', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    seed('purchaseOrders', [{ ...WHOLE_ORDER, supplierId: supplier._id }])
    const dialog = await openBillForm(supplier)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    const order = await within(dialog).findByRole('option', { name: 'PO-2031-0077 — 1,120 SAR' })
    fireEvent.change(within(dialog).getByLabelText('Purchase order (optional)'), {
      target: { value: (order as HTMLOptionElement).value },
    })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    expect(vatField(dialog).value).toBe('120.00')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Record bill' }))
    await waitFor(() => expect(live.api?.create).toHaveBeenCalledTimes(1))
    const [input, idempotencyKey] = live.api!.create.mock.calls[0] as [Record<string, unknown>, string | undefined]
    expect(input).toMatchObject({
      supplierId: supplier._id,
      supplierBillNumber: 'GP-801',
      netHalalas: 100_000,
      vatHalalas: 12_000,
      supplierVatNumber: VAT,
      purchaseOrderId: (order as HTMLOptionElement).value,
      expenseAccountCode: '6000',
    })
    expect(idempotencyKey).toEqual(expect.any(String))
  })

  it('takes a VAT number typed in Arabic digits, and records it as ASCII', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '1000.00' } })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: '٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣' } })
    expect(vatField(dialog).value).toBe('150.00')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Record bill' }))
    await waitFor(() => expect(live.api?.create).toHaveBeenCalledTimes(1))
    expect(live.api!.create.mock.calls[0]![0]).toMatchObject({ vatHalalas: 15_000, supplierVatNumber: VAT })
  })

  it('records the standard rate the same way, when no order is linked', async () => {
    const [supplier] = seed('suppliers', [{ code: 'SUP-0001', name: 'Gulf Parts Trading' }])
    const dialog = await openBillForm(supplier)

    fireEvent.change(within(dialog).getByLabelText('Net (SAR)'), { target: { value: '333.33' } })
    fireEvent.change(within(dialog).getByLabelText('Supplier VAT number'), { target: { value: VAT } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record bill' }))
    await waitFor(() => expect(live.api?.create).toHaveBeenCalledTimes(1))
    expect((live.api!.create.mock.calls[0] as [Record<string, unknown>])[0]).toMatchObject({
      netHalalas: 33_333,
      vatHalalas: 5_000,
      supplierVatNumber: VAT,
    })
  })
})
