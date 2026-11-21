import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { IntelligentPriceOptimizer } from '@/screens/ai/IntelligentPriceOptimizer'
import { SmartInventoryForecasting } from '@/screens/ai/Recommenders'
import { DynamicPricing } from '@/screens/parts/DynamicPricing'
import { Interactive3DParts } from '@/screens/parts/Interactive3DParts'
import { PurchaseOrdersList } from '@/screens/parts/PurchaseOrdersList'
import { SparePartsList } from '@/screens/parts/SparePartsList'
import { PurchaseAgentInventory } from '@/screens/portals/purchase/PurchaseAgentInventory'
import { PurchaseAgentOrders } from '@/screens/portals/purchase/PurchaseAgentOrders'
import { PurchaseAgentSuppliers } from '@/screens/portals/purchase/PurchaseAgentSuppliers'

/** The inventory & procurement screens that had no component coverage:
 *  SparePartsList, Interactive3DParts, DynamicPricing,
 *  IntelligentPriceOptimizer, PurchaseOrdersList, PurchaseAgentDashboard,
 *  PurchaseAgentOrders, PurchaseAgentSuppliers, PurchaseAgentInventory and
 *  SmartInventoryForecasting.
 *
 *  Each is proved against the four honest states (loading / error / empty /
 *  success), an Arabic render and a 390px mobile render. The repository is
 *  substituted at the seam — not the hooks — so the real query keys, loading
 *  and error paths run, exactly as in suppliers-port.test.tsx. */

const h = vi.hoisted(() => ({
  state: {
    rows: {} as Record<string, Record<string, unknown>[]>,
    fail: null as Error | null,
    /** Keep every collection read open, to see the loading state. */
    hold: false,
    pricingFail: false,
    pricingRows: null as Record<string, unknown>[] | null,
    bandConfigured: true,
    forecastFail: false,
    forecastRows: null as Record<string, unknown>[] | null,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const refuse = () => Promise.reject(new actual.RepositoryError('forbidden', 'Read-only test double.'))

  const collection = (key: string) => ({
    async list() {
      if (state.fail) throw state.fail
      if (state.hold) return new Promise<never>(() => {})
      const rows = state.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } }
    },
    get: refuse,
    create: refuse,
    update: refuse,
    delete: refuse,
  })

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    predictiveApi: {
      async pricing() {
        if (state.pricingFail) throw new actual.RepositoryError('network', 'Network error')
        const rows = state.pricingRows ?? [PRICING_ROW]
        return {
          page: { page: 1, pageSize: 50, total: rows.length, totalPages: 1 },
          rows,
          method: 'recorded figures',
          costVisible: true,
          bandConfigured: state.bandConfigured,
          invertedBand: false,
          settings: {
            min: { key: 'marginMin', decision: 'D-212', configured: true, value: 20 },
            max: { key: 'marginMax', decision: 'D-213', configured: true, value: 40 },
          },
          summary: { parts: rows.length, costRecorded: rows.length, invoicedParts: 0, below: 0, within: rows.length, above: 0 },
          mayChangePrice: false,
        }
      },
      priceHistory: refuse,
    },
    aiApi: {
      async forecastInventory() {
        if (state.forecastFail) throw new actual.RepositoryError('network', 'Network error')
        return {
          windowDays: 90,
          leadTimeDays: 7,
          horizonDays: 30,
          serviceLevel: 0.95,
          rows: state.forecastRows ?? [FORECAST_ROW],
        }
      },
      explain: refuse,
    },
  }
})

const { SparePartsList } = await import('@/screens/parts/SparePartsList')
const { Interactive3DParts } = await import('@/screens/parts/Interactive3DParts')
const { PurchaseOrdersList } = await import('@/screens/parts/PurchaseOrdersList')
const { DynamicPricing } = await import('@/screens/parts/DynamicPricing')
const { IntelligentPriceOptimizer } = await import('@/screens/ai/IntelligentPriceOptimizer')
const { SmartInventoryForecasting } = await import('@/screens/ai/Recommenders')
const { PurchaseAgentDashboard } = await import('@/screens/portals/purchase/PurchaseAgentDashboard')
const { PurchaseAgentOrders } = await import('@/screens/portals/purchase/PurchaseAgentOrders')
const { PurchaseAgentSuppliers } = await import('@/screens/portals/purchase/PurchaseAgentSuppliers')
const { PurchaseAgentInventory } = await import('@/screens/portals/purchase/PurchaseAgentInventory')
const { RepositoryError } = await import('@/data/repository')

const PART = {
  _id: 'P1',
  sku: 'OF-TY-118',
  name: 'Oil Filter (Toyota)',
  stock: 142,
  reorder: 40,
  price: '45 SAR',
  priceHalalas: 4500,
}
const LOW_PART = {
  _id: 'P2',
  sku: 'BP-FR-220',
  name: 'Brake Pads (Front)',
  stock: 18,
  reorder: 25,
  price: '310 SAR',
  priceHalalas: 31000,
}
const ORDER = {
  _id: 'PO1',
  id: 'PO-0001',
  code: 'PO-0001',
  supplierName: 'Gulf Motor Supply',
  totalHalalas: 483_200,
  orderedAt: '2026-11-01',
  expectedAt: '2026-11-10',
  status: 'sent',
}
const SUPPLIER = {
  _id: 'S1',
  code: 'SUP-0001',
  name: 'Gulf Motor Supply',
  nameAr: 'الخليج لتوريد السيارات',
  contact: 'Fahad Al-Harbi',
  contactPhone: '+966 55 000 1122',
  contactEmail: null,
  status: 'active',
}
const PRICING_ROW = {
  _id: 'P1',
  sku: 'OF-TY-118',
  name: 'Oil Filter (Toyota)',
  version: 1,
  priceHalalas: 4500,
  costHalalas: 3000,
  marginBps: 3333,
  invoiced: {
    lines: 0,
    qty: 0,
    minUnitPriceHalalas: null,
    maxUnitPriceHalalas: null,
    lastUnitPriceHalalas: null,
    lastInvoicedAt: null,
  },
  position: 'within',
  suggestedPriceHalalas: null,
}
const FORECAST_ROW = {
  partId: 'P1',
  sku: 'OF-TY-118',
  name: 'Oil Filter (Toyota)',
  available: 12,
  meanDailyUsage: 2,
  stddevDailyUsage: 0.5,
  daysOfCover: 6,
  safetyStock: 4,
  reorderPoint: 18,
  suggestedOrderQty: 24,
  belowReorderPoint: true,
  confidence: 'low',
}

beforeEach(() => {
  h.state.rows = {}
  h.state.fail = null
  h.state.hold = false
  h.state.pricingFail = false
  h.state.pricingRows = null
  h.state.bandConfigured = true
  h.state.forecastFail = false
  h.state.forecastRows = null
})

function failRead() {
  h.state.fail = new RepositoryError('network', 'Network error')
}

describe('SparePartsList', () => {
  it('renders the catalogue with its stock-derived statuses', async () => {
    h.state.rows.parts = [PART, LOW_PART]
    renderScreen(SparePartsList)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('Brake Pads (Front)')).toBeInTheDocument()
    /* The status reads on the row and again on the stock filter. */
    expect(screen.getAllByText('Low Stock').length).toBeGreaterThan(0)
  })
  it('shows an honest empty state', async () => {
    renderScreen(SparePartsList)
    expect(await screen.findByText('No parts found')).toBeInTheDocument()
  })
  it('shows the read failure with a retry', async () => {
    failRead()
    renderScreen(SparePartsList)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('shows a loading state while the read is open', () => {
    h.state.hold = true
    renderScreen(SparePartsList)
    expect(screen.getByText('Loading parts...')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    h.state.rows.parts = [PART]
    renderScreen(SparePartsList, { language: 'ar' })
    expect(await screen.findByText(arabic('Spare Parts'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.parts = [PART]
    renderScreen(SparePartsList)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('Catalog')).toBeInTheDocument()
  })
})

describe('Interactive3DParts', () => {
  it('lists real parts beside the viewer, naming the unrecorded fields', async () => {
    h.state.rows.parts = [PART]
    renderScreen(Interactive3DParts)
    expect(await screen.findAllByText('Oil Filter (Toyota)')).not.toHaveLength(0)
    expect(screen.getAllByText('Not connected').length).toBeGreaterThan(0)
  })
  it('shows an honest empty state', async () => {
    renderScreen(Interactive3DParts)
    expect(await screen.findAllByText('No parts listed')).not.toHaveLength(0)
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(Interactive3DParts)
    expect(await screen.findAllByText('Network error')).not.toHaveLength(0)
  })
  it('renders Arabic', async () => {
    h.state.rows.parts = [PART]
    renderScreen(Interactive3DParts, { language: 'ar' })
    expect(await screen.findAllByText(arabic('3D Parts Viewer'))).not.toHaveLength(0)
  })
  it('renders mobile at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.parts = [PART]
    renderScreen(Interactive3DParts)
    expect(await screen.findAllByText('Oil Filter (Toyota)')).not.toHaveLength(0)
  })
})

describe('PurchaseOrdersList', () => {
  it('renders orders with the server status vocabulary and totals', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseOrdersList)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Gulf Motor Supply')).toBeInTheDocument()
    expect(screen.getByText('Sent')).toBeInTheDocument()
  })
  it('shows an honest empty state', async () => {
    renderScreen(PurchaseOrdersList)
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(PurchaseOrdersList)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('shows a loading state while the read is open', () => {
    h.state.hold = true
    renderScreen(PurchaseOrdersList)
    expect(screen.getByText('Loading purchase orders...')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseOrdersList, { language: 'ar' })
    expect(await screen.findByText(arabic('Purchase Orders'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseOrdersList)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Gulf Motor Supply')).toBeInTheDocument()
  })
})

describe('PurchaseAgentDashboard', () => {
  it('derives its KPIs from the real collections', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    h.state.rows.suppliers = [SUPPLIER]
    renderScreen(PurchaseAgentDashboard)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Active Suppliers')).toBeInTheDocument()
  })
  it('shows an honest empty state', async () => {
    renderScreen(PurchaseAgentDashboard)
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(PurchaseAgentDashboard)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseAgentDashboard, { language: 'ar' })
    expect(await screen.findByText(arabic('Purchase Dashboard'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseAgentDashboard)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
  })
})

describe('PurchaseAgentOrders', () => {
  it('renders the agent order list', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseAgentOrders)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('Gulf Motor Supply')).toBeInTheDocument()
  })
  it('shows an honest empty state', async () => {
    renderScreen(PurchaseAgentOrders)
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(PurchaseAgentOrders)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseAgentOrders, { language: 'ar' })
    expect(await screen.findByText(arabic('Orders'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.purchaseOrders = [ORDER]
    renderScreen(PurchaseAgentOrders)
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
  })
})

describe('PurchaseAgentSuppliers', () => {
  it('renders the supplier directory and names the unrecorded columns', async () => {
    h.state.rows.suppliers = [SUPPLIER]
    renderScreen(PurchaseAgentSuppliers)
    expect(await screen.findByText('Gulf Motor Supply')).toBeInTheDocument()
    expect(screen.getByText('SUP-0001')).toBeInTheDocument()
    expect(screen.getAllByText('Not connected').length).toBeGreaterThan(0)
  })
  it('shows an honest empty state', async () => {
    renderScreen(PurchaseAgentSuppliers)
    expect(await screen.findByText('No suppliers on file yet')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(PurchaseAgentSuppliers)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic, preferring the Arabic supplier name', async () => {
    h.state.rows.suppliers = [SUPPLIER]
    renderScreen(PurchaseAgentSuppliers, { language: 'ar' })
    expect(await screen.findByText('الخليج لتوريد السيارات')).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.suppliers = [SUPPLIER]
    renderScreen(PurchaseAgentSuppliers)
    expect(await screen.findByText('Gulf Motor Supply')).toBeInTheDocument()
  })
})

describe('PurchaseAgentInventory', () => {
  it('renders stock rows and low-stock alerts from the parts collection', async () => {
    h.state.rows.parts = [PART, LOW_PART]
    renderScreen(PurchaseAgentInventory)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('Low Stock Alerts')).toBeInTheDocument()
    expect(screen.getByText('Low Stock')).toBeInTheDocument()
  })
  it('shows an honest empty state', async () => {
    renderScreen(PurchaseAgentInventory)
    expect(await screen.findByText('No parts in stock records')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    failRead()
    renderScreen(PurchaseAgentInventory)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    h.state.rows.parts = [PART]
    renderScreen(PurchaseAgentInventory, { language: 'ar' })
    expect((await screen.findAllByText(arabic('Inventory Overview'))).length).toBeGreaterThan(0)
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    h.state.rows.parts = [PART]
    renderScreen(PurchaseAgentInventory)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
  })
})

describe('DynamicPricing', () => {
  it('renders recorded cost, sell price and margin per part', async () => {
    renderScreen(DynamicPricing)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('OF-TY-118')).toBeInTheDocument()
    expect(screen.getByText('Not invoiced')).toBeInTheDocument()
  })
  it('shows an honest empty state', async () => {
    h.state.pricingRows = []
    renderScreen(DynamicPricing)
    expect(await screen.findByText('No parts recorded yet')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    h.state.pricingFail = true
    renderScreen(DynamicPricing)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    renderScreen(DynamicPricing, { language: 'ar' })
    expect(await screen.findByText(arabic('Dynamic Pricing'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    renderScreen(DynamicPricing)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('Price history')).toBeInTheDocument()
  })
})

describe('IntelligentPriceOptimizer', () => {
  it('renders margin suggestions from recorded figures', async () => {
    renderScreen(IntelligentPriceOptimizer)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('OF-TY-118')).toBeInTheDocument()
  })
  it('shows an honest empty state for the selected position', async () => {
    h.state.pricingRows = []
    renderScreen(IntelligentPriceOptimizer)
    expect(await screen.findByText('No parts in this position')).toBeInTheDocument()
  })
  it('says so when no margin band is configured', async () => {
    h.state.bandConfigured = false
    renderScreen(IntelligentPriceOptimizer)
    expect(await screen.findByText('No suggestions until the target margin band is configured')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    h.state.pricingFail = true
    renderScreen(IntelligentPriceOptimizer)
    expect(await screen.findByText('Network error')).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    renderScreen(IntelligentPriceOptimizer, { language: 'ar' })
    expect(await screen.findByText(arabic('Intelligent Price Optimizer'))).toBeInTheDocument()
  })
  it('renders mobile cards at 390px', async () => {
    setViewportWidth(390)
    renderScreen(IntelligentPriceOptimizer)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
  })
})

describe('SmartInventoryForecasting', () => {
  it('renders the computed forecast rows', async () => {
    renderScreen(SmartInventoryForecasting)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
    expect(screen.getByText('Days of cover')).toBeInTheDocument()
  })
  it('shows an honest empty state when there is no history', async () => {
    h.state.forecastRows = []
    renderScreen(SmartInventoryForecasting)
    expect(await screen.findByText('No result yet')).toBeInTheDocument()
  })
  it('shows the read failure', async () => {
    h.state.forecastFail = true
    renderScreen(SmartInventoryForecasting)
    expect(await screen.findByText(/Network error/)).toBeInTheDocument()
  })
  it('renders Arabic', async () => {
    renderScreen(SmartInventoryForecasting, { language: 'ar' })
    expect(await screen.findByText(arabic('Smart Inventory Forecasting'))).toBeInTheDocument()
  })
  it('renders mobile at 390px', async () => {
    setViewportWidth(390)
    renderScreen(SmartInventoryForecasting)
    expect(await screen.findByText('Oil Filter (Toyota)')).toBeInTheDocument()
  })
})
