import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { repository, type PayablesSummary } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { can as roleCan } from '@/data/rbac'
import { billActions } from '@/screens/accounting/supplier-bill-actions'
import { AccountsPayable } from '@/screens/accounting/AccountsPayable'
import { SupplierBillDetail } from '@/screens/accounting/SupplierBillDetail'
import { renderWithProviders } from '../helpers/render'

/** RAC9 — the owner may post a supplier bill and saw no Post, because the
 *  screens gated every action on `accounting:e`, which the owner does not
 *  hold. The actions drawn are held here to the server's gates, per role and
 *  per bill state, on the board and on the bill form. The server's half is
 *  `server/tests/supplier-bill-owner-posting.test.ts`. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return true
    },
    get payablesApi() {
      return live.api
    },
  }
})

type Authority = PayablesSummary['authority']

const ACCOUNTANT: Authority = { ceilingHalalas: 2_500_000, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true, authoredDraftIds: [] }
const OWNER: Authority = { ceilingHalalas: null, canCreate: false, canEdit: false, canPost: true, canPay: true, canVoid: true, authoredDraftIds: [] }
const MANAGER: Authority = { ceilingHalalas: 5_000_000, canCreate: false, canEdit: false, canPost: false, canPay: true, canVoid: false, authoredDraftIds: [] }
const SUPERADMIN: Authority = { ceilingHalalas: null, canCreate: false, canEdit: false, canPost: false, canPay: false, canVoid: false, authoredDraftIds: [] }

const summary = (authority: Authority): PayablesSummary => ({
  asOf: '2031-06-30',
  openCount: 0,
  outstandingHalalas: 0,
  overdueHalalas: 0,
  dueNext7DaysHalalas: 0,
  buckets: [],
  authority,
})

let n = 0
/** The reported bill, 40.00 net and 6.00 VAT, in the state asked for. */
async function seedBill(status: string): Promise<{ code: string; id: string }> {
  const code = `BILL-2031-${9000 + ++n}`
  seedFixtureRows(repository.supplierBills, [
    {
      id: code,
      code,
      supplierId: '01JSUPPLIERXXXXXXXXXXXXXX1',
      supplier: 'Gulf Parts Trading',
      supplierBillNumber: `RAC9-${n}`,
      supplierVatNumber: '300000000000003',
      billDate: '2031-05-01',
      dueDate: '2031-07-10',
      purchaseOrderId: null,
      purchaseOrderCode: null,
      expenseAccountCode: '6000',
      status,
      netHalalas: 4_000,
      vatHalalas: 600,
      grossHalalas: 4_600,
      paidHalalas: status === 'paid' ? 4_600 : status === 'partially_paid' ? 1_000 : 0,
      balanceHalalas: status === 'paid' ? 0 : status === 'partially_paid' ? 3_600 : 4_600,
      accrualClearedHalalas: 0,
      net: '40 SAR',
      vat: '6 SAR',
      gross: '46 SAR',
      balance: '46 SAR',
      postedAt: null,
      voidedAt: null,
      voidReason: null,
      notes: null,
    },
  ] as never)
  const row = await repository.supplierBills.get(code)
  return { code, id: row._id as string }
}

const drawn = (code: string) =>
  ['Post', 'Record payment', 'Void'].filter((label) => screen.queryByRole('button', { name: `${label} ${code}` }))

beforeEach(() => {
  live.api = null
})

const CASES = [
  { role: 'owner', authority: OWNER, states: { draft: ['Post'], posted: ['Record payment', 'Void'], partially_paid: ['Record payment'], paid: [], void: [] } },
  { role: 'accountant', authority: ACCOUNTANT, states: { draft: ['Post', 'Void'], posted: ['Record payment', 'Void'], partially_paid: ['Record payment'], paid: [], void: [] } },
  { role: 'manager', authority: MANAGER, states: { draft: [], posted: ['Record payment'], partially_paid: ['Record payment'], paid: [], void: [] } },
  { role: 'superadmin', authority: SUPERADMIN, states: { draft: [], posted: [], partially_paid: [], paid: [], void: [] } },
] as const

describe('supplier bill actions, per role and state', () => {
  for (const { role, authority, states } of CASES) {
    for (const [status, expected] of Object.entries(states)) {
      it(`${role} · ${status}: ${expected.join(', ') || 'no action'}, on the board and the form alike`, async () => {
        const { code } = await seedBill(status)
        const read = vi.fn(async () => summary(authority))
        live.api = { summary: read }
        for (const route of ['/accounts-payable', `/accounts-payable?bill=${code}`]) {
          read.mockClear()
          const view = renderWithProviders(<AccountsPayable />, { role, route })
          expect((await screen.findAllByText(code)).length).toBeGreaterThan(0)
          await waitFor(() => expect(read).toHaveBeenCalled())
          await waitFor(() => expect(drawn(code)).toEqual(expected))
          await waitFor(() => {
            for (const label of expected) expect(screen.getByRole('button', { name: `${label} ${code}` })).toBeEnabled()
          })
          view.unmount()
        }
      })
    }
  }

  it('disables Post for whoever recorded the bill, and says why in words', async () => {
    const { code, id } = await seedBill('draft')
    live.api = { summary: vi.fn(async () => summary({ ...ACCOUNTANT, authoredDraftIds: [id] })) }
    for (const route of ['/accounts-payable', `/accounts-payable?bill=${code}`]) {
      const view = renderWithProviders(<AccountsPayable />, { role: 'accountant', route })
      expect(await screen.findByText('You recorded or edited this bill, so someone else must post it.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Post ${code}` })).toBeDisabled()
      view.unmount()
    }
  })
})

const ROLE_REFUSAL = 'Your role cannot post bills'

describe('while the standing is not known', () => {
  it('disables Post on the form as still being checked, not as a role refusal', async () => {
    const { code } = await seedBill('draft')
    live.api = { summary: vi.fn(() => new Promise(() => {})) }
    renderWithProviders(<AccountsPayable />, { role: 'owner', route: `/accounts-payable?bill=${code}` })
    const post = await screen.findByRole('button', { name: `Post ${code}` })
    expect(post).toBeDisabled()
    expect(post).toHaveAttribute('title', 'Checking what you can do with this bill...')
    expect(screen.queryByTestId('state-error')).toBeNull()
  })

  it('does not call New bill a role refusal either, before or after the check fails', async () => {
    let fail: (cause: Error) => void = () => {}
    live.api = { summary: vi.fn(() => new Promise((_resolve, reject) => (fail = reject))) }
    renderWithProviders(<AccountsPayable />, { role: 'accountant', route: '/accounts-payable' })
    const button = await screen.findByRole('button', { name: /New bill/ })
    expect(button).toHaveAttribute('title', 'Checking what you can do here...')
    fail(new Error('The server could not be reached.'))
    await waitFor(() => expect(button).toHaveAttribute('title', 'What you can do here could not be checked. Try again.'))
    expect(button).toBeDisabled()
  })

  it('says the check failed, and a retry that works enables Post', async () => {
    const { code } = await seedBill('draft')
    const read = vi.fn(async () => summary(OWNER))
    read.mockRejectedValueOnce(new Error('The server could not be reached.'))
    live.api = { summary: read }
    renderWithProviders(<AccountsPayable />, { role: 'owner', route: `/accounts-payable?bill=${code}` })
    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    const post = screen.getByRole('button', { name: `Post ${code}` })
    expect(post).toBeDisabled()
    expect(post).toHaveAttribute('title', 'What you can do with this bill could not be checked. Try again.')
    expect(post).not.toHaveAttribute('title', ROLE_REFUSAL)

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.getByRole('button', { name: `Post ${code}` })).toBeEnabled())
    expect(screen.queryByTestId('state-error')).toBeNull()
    expect(read).toHaveBeenCalledTimes(2)
  })
})

describe('while support is acting as the owner', () => {
  it('disables Record payment with that reason in words, and leaves Void available', async () => {
    const { code } = await seedBill('posted')
    live.api = { summary: vi.fn(async () => summary({ ...OWNER, canPay: false, payBlockedByImpersonation: true })) }
    for (const route of ['/accounts-payable', `/accounts-payable?bill=${code}`]) {
      const view = renderWithProviders(<AccountsPayable />, { role: 'owner', route })
      expect(
        await screen.findByText('Supplier payments cannot be recorded while acting as another user. End the impersonation first.'),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Record payment ${code}` })).toBeDisabled()
      expect(screen.getByRole('button', { name: `Void ${code}` })).toBeEnabled()
      view.unmount()
    }
  })
})

describe('the bill record page', () => {
  it('sends the owner of a draft on to posting, and offers a view-only role nothing', async () => {
    const { code, id } = await seedBill('draft')
    live.api = { summary: vi.fn(), payments: vi.fn(async () => ({ rows: [] })) }
    const view = renderWithProviders(<SupplierBillDetail />, { role: 'owner', route: `/supplier-bill-detail?id=${code}` })
    expect(await screen.findByRole('link', { name: /Go to posting/ })).toHaveAttribute('href', `/accounts-payable?bill=${id}`)
    view.unmount()
    renderWithProviders(<SupplierBillDetail />, { role: 'superadmin', route: `/supplier-bill-detail?id=${code}` })
    expect((await screen.findAllByText(code)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /Go to/ })).toBeNull()
  })
})

describe('billActions', () => {
  const bill = { _id: 'b1', status: 'draft' as const, grossHalalas: 4_600, paidHalalas: 0 }
  const accountant = (module: string, action: 'v' | 'c' | 'e' | 'a') => roleCan(module, action, 'accountant')

  it('blocks a draft above the ceiling, and one above the value received', () => {
    const authority = { ...ACCOUNTANT, ceilingHalalas: 4_599 }
    expect(billActions({ bill, can: accountant, authority }).post).toEqual({ block: 'ceiling' })
    expect(billActions({ bill, can: accountant, authority: ACCOUNTANT, overBilled: true }).post).toEqual({ block: 'over billed' })
  })

  it('blocks payment once the running paid total reaches the ceiling, and not before', () => {
    const authority = { ...ACCOUNTANT, ceilingHalalas: 1_000 }
    const at = (paidHalalas: number) =>
      billActions({ bill: { ...bill, status: 'partially_paid', paidHalalas }, can: accountant, authority }).pay
    expect(at(999)).toEqual({ block: null })
    expect(at(1_000)).toEqual({ block: 'ceiling' })
  })

  it('offers nothing to post without accounting:a, whatever the server reports', () => {
    const manager = (module: string, action: 'v' | 'c' | 'e' | 'a') => roleCan(module, action, 'manager')
    expect(billActions({ bill, can: manager, authority: OWNER }).post).toBeNull()
  })
})
