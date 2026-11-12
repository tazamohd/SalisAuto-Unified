import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, seedFixtureRows, type PayablesSummary } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Action-level RBAC on mutation controls (S3-3).
 *
 *  These screens perform mutations, and until S3-3 rendered their mutation
 *  controls to every role that could open the screen. Each test pins the house
 *  convention (`Inventory.tsx`, `Invoices.tsx`): the control renders for a role
 *  the matrix grants the action to, and is *absent* — hidden, not disabled —
 *  for a role that holds the screen's `v` but not the action. The denied roles
 *  here can all open the screen (`canScreen` passes), so what is being pinned
 *  is the action-level check, not the route gate. The server re-checks every
 *  request regardless; this only decides what the screen offers. */

const live = vi.hoisted(() => ({
  isLive: false,
  payables: null as Record<string, ReturnType<typeof vi.fn>> | null,
  ai: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get payablesApi() {
      return live.payables
    },
    get aiApi() {
      return live.ai
    },
  }
})

beforeEach(() => {
  live.isLive = false
  live.payables = null
  live.ai = null
})

/* ------------------------------ AccountsPayable: accounting c and e ------ */

const SUMMARY: PayablesSummary = {
  asOf: '2031-06-30',
  openCount: 1,
  outstandingHalalas: 115_000,
  overdueHalalas: 0,
  dueNext7DaysHalalas: 0,
  buckets: [
    { bucket: 'current', count: 1, balanceHalalas: 115_000 },
    { bucket: 'd1_30', count: 0, balanceHalalas: 0 },
    { bucket: 'd31_60', count: 0, balanceHalalas: 0 },
    { bucket: 'd61_90', count: 0, balanceHalalas: 0 },
    { bucket: 'd90_plus', count: 0, balanceHalalas: 0 },
  ],
  authority: { ceilingHalalas: null, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
}

function seedBill(code: string): void {
  seedFixtureRows(repository.supplierBills, [
    {
      id: code,
      code,
      supplierId: '01JSUPPLIERXXXXXXXXXXXXXX1',
      supplier: 'Gulf Parts Trading',
      supplierBillNumber: 'N-' + code,
      supplierVatNumber: '300000000000003',
      billDate: '2031-05-01',
      dueDate: '2031-06-10',
      purchaseOrderId: null,
      purchaseOrderCode: null,
      expenseAccountCode: '6000',
      netHalalas: 100_000,
      vatHalalas: 15_000,
      grossHalalas: 115_000,
      paidHalalas: 0,
      balanceHalalas: 115_000,
      accrualClearedHalalas: 0,
      net: 'SAR 1,000',
      vat: 'SAR 150',
      gross: 'SAR 1,150',
      balance: 'SAR 1,150',
      status: 'draft',
      postedAt: null,
      voidedAt: null,
      voidReason: null,
      notes: null,
    },
  ])
}

describe('AccountsPayable — action-level RBAC', () => {
  it('accountant (accounting:vcedax) sees New bill and the row actions', async () => {
    seedBill('BILL-S33-0001')
    live.isLive = true
    live.payables = { summary: vi.fn(async () => SUMMARY) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    expect(await screen.findByText('BILL-S33-0001')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Post BILL-S33-0001' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New bill/ })).toBeInTheDocument()
  })

  it('manager (accounting:vx, view and export only) sees neither, even with a permissive server authority', async () => {
    seedBill('BILL-S33-0002')
    live.isLive = true
    live.payables = { summary: vi.fn(async () => SUMMARY) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'manager' })

    expect(await screen.findByText('BILL-S33-0002')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Post BILL-S33-0002' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Record payment/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /New bill/ })).toBeNull()
  })
})

/* -------------- DataImportExport: admin c to import, module x to export -- */

describe('DataImportExport — action-level RBAC', () => {
  it('owner (admin:vcedax) sees the import controls and the export buttons', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderWithProviders(<DataImportExport />, { role: 'owner' })

    expect(await screen.findByText('Import from CSV')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Check file/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument()
    expect(screen.getByText('Export to CSV')).toBeInTheDocument()
  })

  it('manager (admin:v, no create) sees no import card at all', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderWithProviders(<DataImportExport />, { role: 'manager' })

    expect(await screen.findByText('Export to CSV')).toBeInTheDocument()
    expect(screen.queryByText('Import from CSV')).toBeNull()
    expect(screen.queryByRole('button', { name: /Check file/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull()
  })

  it('superadmin (admin:vcedax but no x on customers, vehicles or inventory) gets import without export', async () => {
    const { DataImportExport } = await import('@/screens/admin/DataImportExport')
    renderWithProviders(<DataImportExport />, { role: 'superadmin' })

    expect(await screen.findByText('Import from CSV')).toBeInTheDocument()
    expect(screen.queryByText('Export to CSV')).toBeNull()
  })
})

/* ------------------------------------------- ModelSettings: aiadmin e ---- */

function aiSettings() {
  return {
    enabled: false,
    pdplOptIn: false,
    consentAt: null,
    consentBy: null,
    subProcessor: 'Anthropic, PBC',
    subProcessorRegion: 'United States',
    model: 'claude-opus-5',
    monthlyTokenBudget: 200000,
    tokensUsedThisMonth: 150,
    automationEnabled: false,
    providerConfigured: true,
  }
}

describe('ModelSettings — action-level RBAC', () => {
  it('owner (aiadmin:vcedax) sees both switches and the budget save', async () => {
    live.ai = {
      settings: vi.fn(async () => aiSettings()),
      outputs: vi.fn(async () => ({ data: [] })),
    }
    const { ModelSettings } = await import('@/screens/ai/ModelSettings')
    renderWithProviders(<ModelSettings />, { role: 'owner' })

    expect(await screen.findByRole('switch', { name: 'AI features for this organization' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Automation (kill switch)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save budget/ })).toBeInTheDocument()
  })

  it('manager (ai:vce but no aiadmin) sees the facts read-only, with no switch and no save', async () => {
    live.ai = {
      settings: vi.fn(async () => aiSettings()),
      outputs: vi.fn(async () => ({ data: [] })),
    }
    const { ModelSettings } = await import('@/screens/ai/ModelSettings')
    renderWithProviders(<ModelSettings />, { role: 'manager' })

    expect(await screen.findByText('Tokens used this month')).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'AI features for this organization' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'Automation (kill switch)' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Save budget/ })).toBeNull()
  })
})

/* -------------------------------------- WorkshopInspection: jobcards e --- */

describe('WorkshopInspection — action-level RBAC', () => {
  it('technician (jobcards:ve) gets the verdict controls', async () => {
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })

    await screen.findByRole('heading', { name: /Vehicle Inspection/ })
    expect(screen.getAllByRole('radio', { name: 'Pass' }).length).toBeGreaterThan(0)
  })

  it('technician (jobcards:ve) gets the OK verdict controls under the checklist heading', async () => {
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })

    await screen.findByRole('heading', { name: 'Multi-point inspection' })
    expect(screen.getAllByRole('radio', { name: 'OK' }).length).toBeGreaterThan(0)
  })

  it('accountant (jobcards:vx, no edit) sees the checklist with no verdict controls and no submit', async () => {
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'accountant' })

    await screen.findByRole('heading', { name: /Vehicle Inspection/ })
    expect(screen.getByText(/Engine & Transmission/)).toBeInTheDocument()
    expect(screen.queryAllByRole('radio', { name: 'Pass' })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /Submit Inspection/ })).toBeNull()
  })

  it('accountant (jobcards:vx, no edit) sees the checklist with no OK controls and no Build estimate', async () => {
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'accountant' })

    await screen.findByRole('heading', { name: 'Multi-point inspection' })
    expect(screen.getByText('Engine & Transmission')).toBeInTheDocument()
    expect(screen.queryAllByRole('radio', { name: 'OK' })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /Build estimate/ })).toBeNull()
  })
})
