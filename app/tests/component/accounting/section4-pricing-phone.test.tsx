import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { DynamicPricing } from '@/screens/parts/DynamicPricing'
import { IntelligentPriceOptimizer } from '@/screens/ai/IntelligentPriceOptimizer'
import { renderScreen } from '../_helpers/renderScreen'

/** Phone layouts for the two pricing screens in Section 4.
 *
 *  These two are the section's exception. They mount `PredictivePage`, which
 *  owns the page frame and already draws a compact header on a phone, so what
 *  their own `useIsMobile()` branch changes is the row of figures above the
 *  table: four (Dynamic Pricing) or three (the Optimizer) `KpiCard` tiles side
 *  by side, which at 390px leave about 95px each — narrower than their own
 *  labels. The phone pins the same figures as a `MobileTotals` grid instead.
 *
 *  Those figures only exist once `predictiveApi` returns a report, and it is
 *  null on a fixture build, so this file mocks it the way
 *  `tests/component/predictive-screens.test.tsx` does. The counts asserted here
 *  are the server's own `summary`, passed through untouched — this is a layout
 *  test, and no price or margin is computed on either side of the branch. */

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

const PHONE = 390
const DESKTOP = 1280

/** One part, priced below the band — enough for either screen to draw a table
 *  row, so the figures above it are the ones under test rather than an empty
 *  state. */
const report = () => ({
  method: 'm',
  costVisible: true,
  bandConfigured: true,
  invertedBand: false,
  settings: {
    min: { key: 'pricing.targetMarginMinBps', decision: 'D-212', configured: true, value: 2500 },
    max: { key: 'pricing.targetMarginMaxBps', decision: 'D-213', configured: true, value: 3500 },
  },
  summary: { parts: 212, costRecorded: 200, invoicedParts: 50, below: 12, within: 100, above: 88 },
  mayChangePrice: true,
  page: { page: 1, pageSize: 50, total: 1, totalPages: 1 },
  rows: [
    {
      _id: '01JPARTULID00000000000001',
      sku: 'AJ-PR-LO',
      name: 'Wiper blade',
      version: 2,
      priceHalalas: 7000,
      costHalalas: 6000,
      marginBps: 1428,
      invoiced: {
        lines: 3,
        qty: 3,
        minUnitPriceHalalas: 6500,
        maxUnitPriceHalalas: 7000,
        lastUnitPriceHalalas: 7000,
        lastInvoicedAt: '2026-09-01T00:00:00.000Z',
      },
      position: 'below',
      suggestedPriceHalalas: 8000,
    },
  ],
})

beforeEach(() => {
  live.api = { pricing: async () => report() }
})
afterEach(() => {
  live.api = null
  setViewportWidth(DESKTOP)
})

/** The pinned grid, by the label `MobileTotals` puts on its group. */
const totals = () => screen.queryByRole('group', { name: 'Totals' })

describe('Section 4 phone layouts · pricing', () => {
  for (const { name, Screen, route, figure } of [
    { name: 'DynamicPricing', Screen: DynamicPricing, route: '/dynamic-pricing', figure: '212' },
    {
      name: 'IntelligentPriceOptimizer',
      Screen: IntelligentPriceOptimizer,
      route: '/intelligent-price-optimizer',
      figure: '88',
    },
  ] as const) {
    describe(name, () => {
      it(`pins the server's figures above the table at ${PHONE}px`, async () => {
        setViewportWidth(PHONE)
        renderScreen(Screen, { role: 'parts', route })
        expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
        const group = totals()
        expect(group, 'pinned totals').not.toBeNull()
        expect(group?.textContent, "the server's own count").toContain(figure)
      })

      it(`leaves the tiles alone at ${DESKTOP}px`, async () => {
        setViewportWidth(DESKTOP)
        renderScreen(Screen, { role: 'parts', route })
        expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
        expect(totals(), 'no pinned totals on desktop').toBeNull()
        expect(screen.getByText(figure), 'the same count, in a tile').toBeInTheDocument()
      })
    })
  }
})
