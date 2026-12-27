import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AccountsPayable } from '@/screens/accounting/AccountsPayable'
import { SupplierBillDetail } from '@/screens/accounting/SupplierBillDetail'
import { supplierBillRights } from '@/screens/accounting/supplier-bill-rights'
import { RepositoryError, repository, type Collection, type CollectionKey, type PayablesSummary } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import type { RoleId } from '@/data/types'
import { can } from '@/data/rbac'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** RAC9: each action on a supplier bill is offered on its own right.
 *
 *  The owner holds `accounting:vax`: may approve, may not edit. The server
 *  accepts their Post; the screens hid it behind `accounting:e`, so a bill the
 *  accountant recorded could never be posted by anybody but a second
 *  accountant, and its VAT never reached the return. */

const live = vi.hoisted(() => ({
  isLive: true,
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

/** The authority `GET /accounting/payables/summary` reports for each role. */
const AUTHORITY: Record<'owner' | 'accountant' | 'manager', PayablesSummary['authority']> = {
  owner: { ceilingHalalas: null, canCreate: false, canEdit: false, canPost: true, canPay: true, canVoid: true },
  accountant: { ceilingHalalas: 2_500_000, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
  manager: { ceilingHalalas: 1_500_000, canCreate: false, canEdit: false, canPost: false, canPay: false, canVoid: false },
}

function summaryFor(role: keyof typeof AUTHORITY): PayablesSummary {
  return {
    asOf: '2031-06-30',
    openCount: 0,
    outstandingHalalas: 0,
    overdueHalalas: 0,
    dueNext7DaysHalalas: 0,
    buckets: [],
    authority: AUTHORITY[role],
  }
}

let n = 0
function seedBill(status: 'draft' | 'posted' = 'draft', over: Record<string, unknown> = {}): string {
  const code = `BILL-2031-${String(9000 + ++n)}`
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).supplierBills, [
    {
      id: code,
      code,
      supplierId: '01JSUPPLIERXXXXXXXXXXXXXX1',
      supplier: 'Gulf Parts Trading',
      supplierVatNumber: '300000000000003',
      supplierBillNumber: `RAC9-${n}`,
      billDate: '2031-05-01',
      dueDate: '2031-06-10',
      purchaseOrderId: null,
      purchaseOrderCode: null,
      expenseAccountCode: '6000',
      status,
      netHalalas: 4_000,
      vatHalalas: 600,
      grossHalalas: 4_600,
      paidHalalas: 0,
      balanceHalalas: 4_600,
      accrualClearedHalalas: 0,
      net: '40 SAR',
      vat: '6 SAR',
      gross: '46 SAR',
      balance: '46 SAR',
      postedAt: null,
      voidedAt: null,
      voidReason: null,
      notes: null,
      ...over,
    },
  ])
  return code
}

function serve(role: keyof typeof AUTHORITY, extra: Record<string, ReturnType<typeof vi.fn>> = {}) {
  live.api = { summary: vi.fn(async () => summaryFor(role)), payments: vi.fn(async () => ({ rows: [] })), ...extra }
}

const LIST = '/accounts-payable'
const form = (code: string) => `${LIST}?bill=${code}`

beforeEach(() => {
  live.isLive = true
  live.api = null
})

describe('supplierBillRights', () => {
  const rights = (role: RoleId, status: 'draft' | 'posted' | 'partially_paid' | 'paid' | 'void') =>
    supplierBillRights((module, action) => can(module, action, role), { status })

  it('gives each role exactly what the server checks, per status', () => {
    expect(rights('owner', 'draft')).toEqual({ post: true, void: false, pay: false, any: true })
    expect(rights('owner', 'posted')).toEqual({ post: false, void: true, pay: true, any: true })
    expect(rights('accountant', 'draft')).toEqual({ post: true, void: true, pay: false, any: true })
    expect(rights('accountant', 'partially_paid')).toEqual({ post: false, void: false, pay: true, any: true })
    expect(rights('manager', 'draft').any).toBe(false)
    expect(rights('owner', 'paid').any).toBe(false)
    expect(rights('accountant', 'void').any).toBe(false)
  })
})

describe('the owner posts a bill the accountant recorded', () => {
  it('from the list', async () => {
    const code = seedBill()
    const post = vi.fn(async () => ({ code, status: 'posted' }))
    serve('owner', { post })
    renderWithProviders(<AccountsPayable />, { role: 'owner', route: LIST })

    fireEvent.click(await screen.findByRole('button', { name: `Post ${code}` }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Post bill' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    /* Voiding a draft is an edit, which the owner does not hold. */
    expect(screen.queryByRole('button', { name: `Void ${code}` })).toBeNull()
  })

  it('from the bill, in Arabic, on a phone', async () => {
    setViewportWidth(390)
    const code = seedBill()
    const post = vi.fn(async () => ({ code, status: 'posted' }))
    serve('owner', { post })
    renderWithProviders(<AccountsPayable />, { role: 'owner', route: form(code), language: 'ar' })

    const button = await screen.findByRole('button', { name: `${arabic('Post')} ${code}` })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: arabic('Post bill') }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('button', { name: `${arabic('Void')} ${code}` })).toBeNull()
  })

  it('may void and pay a posted bill, on the bill as in the list', async () => {
    const code = seedBill('posted')
    serve('owner')
    renderWithProviders(<AccountsPayable />, { role: 'owner', route: form(code) })
    expect(await screen.findByRole('button', { name: `Void ${code}` })).toBeEnabled()
    expect(await screen.findByRole('button', { name: `Record payment ${code}` })).toBeEnabled()
    expect(screen.queryByRole('button', { name: `Post ${code}` })).toBeNull()
  })
})

describe('the other roles', () => {
  it('the manager, view and export only, sees no action in the list or on the bill', async () => {
    const code = seedBill()
    serve('manager')
    const list = renderWithProviders(<AccountsPayable />, { role: 'manager', route: LIST })
    expect(await screen.findByText(code)).toBeInTheDocument()
    await waitFor(() => expect(live.api!.summary).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: `Post ${code}` })).toBeNull()
    expect(screen.queryByRole('button', { name: `Void ${code}` })).toBeNull()
    list.unmount()

    renderWithProviders(<AccountsPayable />, { role: 'manager', route: form(code) })
    expect(await screen.findByText('Vendor bill')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `Post ${code}` })).toBeNull()
    expect(screen.queryByRole('button', { name: `Void ${code}` })).toBeNull()
  })

  it('the accountant still sees Post and Void on a draft, and Post stays disabled above their ceiling', async () => {
    const code = seedBill()
    const large = seedBill('draft', { netHalalas: 2_600_000, vatHalalas: 0, grossHalalas: 2_600_000, balanceHalalas: 2_600_000 })
    serve('accountant')
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: LIST })
    expect(await screen.findByRole('button', { name: `Post ${code}` })).toBeEnabled()
    expect(screen.getByRole('button', { name: `Void ${code}` })).toBeEnabled()
    const above = screen.getByRole('button', { name: `Post ${large}` })
    expect(above).toBeDisabled()
    expect(above.getAttribute('title')).toContain('25,000.00 SAR')
  })

  it('shows the recorder the server’s own refusal, in the reader’s language', async () => {
    const code = seedBill()
    const messages = {
      en: 'The person who edited this bill cannot also post it.',
      ar: 'لا يمكن لمن عدّل هذه الفاتورة أن يرحّلها أيضًا. يجب أن يرحّلها شخص آخر.',
    }
    const post = vi.fn(async () => {
      throw new RepositoryError('forbidden', messages.en, { status: 403, messages })
    })
    serve('accountant', { post })
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: form(code), language: 'ar' })
    const button = await screen.findByRole('button', { name: `${arabic('Post')} ${code}` })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: arabic('Post bill') }))
    expect(await within(dialog).findByText(messages.ar)).toBeInTheDocument()
  })
})

describe('SupplierBillDetail leads to the bill’s actions', () => {
  it('links the owner to the same bill on Accounts payable, thumb-sized on a phone and in Arabic', async () => {
    setViewportWidth(390)
    const code = seedBill()
    serve('owner')
    renderWithProviders(<SupplierBillDetail />, { role: 'owner', route: `/supplier-bill-detail?id=${code}`, language: 'ar' })
    const link = await screen.findByRole('link', { name: arabic('Open in Accounts Payable') })
    expect(link).toHaveAttribute('href', form(code))
    expect(link).toHaveClass('min-h-11', 'w-full')
  })

  it('offers no link to a role with no action, nor on a bill with nothing left to do', async () => {
    const code = seedBill()
    serve('manager')
    const view = renderWithProviders(<SupplierBillDetail />, { role: 'manager', route: `/supplier-bill-detail?id=${code}` })
    expect((await screen.findAllByText(code)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Open in Accounts Payable' })).toBeNull()
    view.unmount()

    const paid = seedBill('posted', { status: 'paid', paidHalalas: 4_600, balanceHalalas: 0 })
    serve('owner')
    renderWithProviders(<SupplierBillDetail />, { role: 'owner', route: `/supplier-bill-detail?id=${paid}` })
    expect((await screen.findAllByText(paid)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Open in Accounts Payable' })).toBeNull()
  })
})
