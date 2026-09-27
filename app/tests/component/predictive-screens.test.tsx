import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Pack AJ (BLK-013 wave 2): the pricing screens and the Routing Optimizer
 *  gap. (The forecasting and recommendation screens are batch 8's
 *  `Recommenders.tsx`, tested with it.) Each pricing screen reads a server
 *  aggregate through `predictiveApi`, which is null on a fixture build — so it
 *  is pinned twice: with no API it names the endpoint instead of inventing a
 *  price, and with one it renders what the server returned, including "not
 *  configured" with the decision id when a parameter is unset. A price change
 *  goes through the ordinary collection update. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get predictiveApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const setting = (key: string, decision: string, value: unknown = null) => ({ key, decision, configured: value !== null, value })

describe('fixture build: every screen names its endpoint instead of inventing figures', () => {
  it.each([
    ['DynamicPricing', '@/screens/parts/DynamicPricing', 'predictive/pricing'],
    ['IntelligentPriceOptimizer', '@/screens/ai/IntelligentPriceOptimizer', 'predictive/pricing'],
  ])('%s', async (name, path, endpoint) => {
    const mod = (await import(path)) as Record<string, () => JSX.Element>
    const Screen = mod[name]!
    renderWithProviders(<Screen />, { role: 'owner' })
    expect(await screen.findByText(endpoint)).toBeInTheDocument()
  })
})

describe('Routing Optimizer', () => {
  it('stays an honest gap and says why: no location is recorded and no maps service is connected', async () => {
    const { RoutingOptimizer } = await import('@/screens/ai/RoutingOptimizer')
    renderWithProviders(<RoutingOptimizer />, { role: 'owner' })
    expect(screen.getByText(/no geocoding or maps service is connected/)).toBeInTheDocument()
    expect(screen.getByText('routes')).toBeInTheDocument()
    expect(screen.queryByText(/Distance Saved/)).toBeNull()
  })
})

const forecastSettings = (configured: boolean) => ({
  method: setting('forecast.method', 'D-200', configured ? 'moving_average' : null),
  window: setting('forecast.windowWeeks', 'D-201', configured ? 3 : null),
  alpha: setting('forecast.smoothingAlphaPct', 'D-202'),
  horizon: setting('forecast.horizonDays', 'D-203', configured ? 30 : null),
  leadTime: setting('procurement.reorderLeadTimeDays', 'D-030', configured ? 14 : null),
})

const page = (total: number) => ({ page: 1, pageSize: 50, total, totalPages: 1 })

const pricingReport = (overrides: Record<string, unknown> = {}) => ({
  method: 'm', costVisible: true, bandConfigured: true, invertedBand: false,
  settings: { min: setting('pricing.targetMarginMinBps', 'D-212', 2500), max: setting('pricing.targetMarginMaxBps', 'D-213', 3500) },
  summary: { parts: 212, costRecorded: 200, invoicedParts: 50, below: 12, within: 100, above: 88 },
  mayChangePrice: true,
  page: page(1),
  rows: [
    { _id: '01JPARTULID00000000000001', sku: 'AJ-PR-LO', name: 'Wiper blade', version: 2, priceHalalas: 7000, costHalalas: 6000, marginBps: 1428,
      invoiced: { lines: 3, qty: 3, minUnitPriceHalalas: 6500, maxUnitPriceHalalas: 7000, lastUnitPriceHalalas: 7000, lastInvoicedAt: '2026-09-01T00:00:00.000Z' },
      position: 'below', suggestedPriceHalalas: 8000 },
  ],
  ...overrides,
})

describe('Dynamic Pricing', () => {
  it('shows cost, sell and margin with the server’s counts, and withholds cost from a hidden role', async () => {
    live.api = { pricing: async () => pricingReport() }
    const { DynamicPricing } = await import('@/screens/parts/DynamicPricing')
    const { unmount } = renderWithProviders(<DynamicPricing />, { role: 'parts' })
    expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
    expect(screen.getByText('14.28%')).toBeInTheDocument()
    expect(screen.getByText('Below band')).toBeInTheDocument()
    expect(screen.getByText('212')).toBeInTheDocument()
    unmount()

    live.api = { pricing: async () => pricingReport({ costVisible: false, rows: [{ ...pricingReport().rows[0], costHalalas: null, marginBps: null, position: null }] }) }
    renderWithProviders(<DynamicPricing />, { role: 'advisor' })
    expect(await screen.findByText('Cost and margin are not shown to your role.')).toBeInTheDocument()
    expect(screen.queryByText('Margin', { selector: 'th' })).toBeNull()
  })
})

describe('Intelligent Price Optimizer', () => {
  it('suggests nothing until the band is configured', async () => {
    live.api = { pricing: async () => pricingReport({ bandConfigured: false, settings: { min: setting('pricing.targetMarginMinBps', 'D-212'), max: setting('pricing.targetMarginMaxBps', 'D-213') } }) }
    const { IntelligentPriceOptimizer } = await import('@/screens/ai/IntelligentPriceOptimizer')
    renderWithProviders(<IntelligentPriceOptimizer />, { role: 'parts' })
    expect(await screen.findByText('No suggestions until the target margin band is configured')).toBeInTheDocument()
    expect(screen.getByText('D-212')).toBeInTheDocument()
  })

  it('applies a suggestion only through a person’s part update', async () => {
    const { repository } = await import('@/data/repository')
    const update = vi.spyOn(repository.parts, 'update').mockResolvedValue({} as never)
    live.api = { pricing: async () => pricingReport() }
    const { IntelligentPriceOptimizer } = await import('@/screens/ai/IntelligentPriceOptimizer')
    renderWithProviders(<IntelligentPriceOptimizer />, { role: 'parts' })
    expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Update price · AJ-PR-LO' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('New sell price (SAR)')).toHaveValue('80')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save price' }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const [id, patch, options] = update.mock.calls[0]!
    expect(id).toBe('01JPARTULID00000000000001')
    expect(patch).toEqual({ priceHalalas: 8000 })
    expect(options).toMatchObject({ version: 2 })
  })
})
