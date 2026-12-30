import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { FleetPortal } from '@/screens/registry/FleetPortal'
import { greetingBeforeName } from '@/lib/greeting'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

const live = vi.hoisted(() => ({ api: null as Record<string, () => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  get fleetPortalApi() {
    return live.api
  },
}))

const overview = {
  fleet: { id: 'F1', name: 'Sample Fleet', autoApprovalLimitHalalas: 150_000 },
  budget: {
    monthlyBudgetHalalas: 3_000_000,
    spentHalalas: 1_000_000,
    pendingHalalas: 0,
    committedHalalas: 1_000_000,
    remainingHalalas: 2_000_000,
    overBudget: false,
  },
  awaiting: [
    {
      estimateId: 'E1',
      code: 'EST-0001',
      vehicleLabel: 'Sample Vehicle',
      plate: null,
      complaint: null,
      customerName: 'Sample Driver',
      subtotalHalalas: 345_000,
      discountHalalas: 0,
      taxHalalas: 51_750,
      totalHalalas: 396_750,
      overLimitHalalas: 246_750,
      notes: null,
      lines: [{ description: 'Compressor', descriptionAr: null, qty: 1, unitPriceHalalas: 345_000, totalHalalas: 345_000 }],
      questions: [],
      openQuestions: 0,
      photoIds: [],
    },
  ],
  answers: [],
  inWorkshop: [],
  statement: { totalHalalas: 0, overdueHalalas: 0, overdueDays: 0, invoices: [] },
  groupVisits: [],
}

/** Fleet portal at 390px: the phone header, the estimate awaiting a decision
 *  first with a full-width Send, then the rest in one column. */
describe('FleetPortal on a phone', () => {
  it('draws the phone header and a full-width decision, in both languages', async () => {
    setViewportWidth(390)
    live.api = { fleetOverview: async () => overview }
    await forEachLanguage(
      FleetPortal,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Vehicle'), label).toBeInTheDocument()
        expect(headingText(), label).toContain(t(greetingBeforeName(new Date())))
        // The phone board's order: the decision, the budget, the cars, the invoices.
        expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent), label).toEqual([
          t('Awaiting your approval'),
          `${t('Monthly budget')}30,000.00 SAR`,
          `${t('In the workshop now')}0`,
          t('Invoices'),
        ])
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.getByRole('button', { name: t('Send') }).className, label).toContain('w-full')
        expect(screen.getByText(t('No fleet vehicles are in the workshop')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the not-connected regions on the demo build', async () => {
    setViewportWidth(390)
    live.api = null
    await forEachLanguage(
      FleetPortal,
      async ({ t, label }) => {
        expect(await screen.findByRole('heading', { level: 2, name: t('Awaiting your approval') }), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Fleet portal'))
      },
      { role: OWNER },
    )
  })
})
