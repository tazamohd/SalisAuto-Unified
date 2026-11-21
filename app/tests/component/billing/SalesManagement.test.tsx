import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { SalesManagement } from '@/screens/accounting/SalesManagement'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** V5-10 Sales Management. The invoice list reads the `invoices` collection,
 *  so the fixture build renders the registry's own rows — no mock and no
 *  seeded row. The period KPIs and the sales targets beside them are server
 *  aggregates (`GET /invoices/summary`, `GET /sales-targets`), absent on a
 *  build with no API, which is the screen's own position rather than a gap:
 *  it never adds up the page of rows it happens to hold.
 *
 *  Asserted in both directions: the page heading, an invoice the collection
 *  actually carries with that invoice's own total, and the absence of the
 *  error state. */

describe('SalesManagement', () => {
  it('renders the heading, an invoice row and that invoice’s total, in English and Arabic', async () => {
    await forEachLanguage(SalesManagement, async ({ dir, t, label }) => {
      expect(document.documentElement.dir, label).toBe(dir)

      /* Data from the collection: INV-2026-0142 at «1,840 SAR», which the
       * screen reads through `invoiceMoney` into halalas and renders in the
       * app's one money shape. The code, the customer and the amount are LTR
       * islands, so they read the same in Arabic; the customer name and the
       * status both come through the dictionary, so they are asserted with
       * `t()`.
       *
       * Awaited first: the screen renders `Loading` — which carries no page
       * heading — until the collection resolves. */
      const row = (await screen.findByText('INV-2026-0142')).closest('tr, [data-row]')

      /* The page's own heading, in the language under test. */
      expect(headingText(), label).toContain(t('Sales Management'))

      expect(row, label).not.toBeNull()
      expect(within(row as HTMLElement).getByText('1,840.00 SAR'), label).toBeInTheDocument()
      expect(within(row as HTMLElement).getByText(t('Ahmed Al-Rashid')), label).toBeInTheDocument()
      expect(within(row as HTMLElement).getByText(t('unpaid')), label).toBeInTheDocument()

      /* Nothing failed: no error state, no retry, and the table is not empty. */
      expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      expect(screen.queryByText(t('No sales match the filter')), label).toBeNull()
    })
  })

  it('says the sales targets are the server’s, and invents no period total', async () => {
    await forEachLanguage(SalesManagement, async ({ t, label }) => {
      /* `salesTargetsApi` is null here, so the targets panel keeps its heading
       * and says where a target lives instead of showing an empty table. */
      expect(await screen.findByText(t('Sales Targets')), label).toBeInTheDocument()
      expect(
        screen.getByText(
          t(
            'Sales targets are stored by the server. This build has no API configured, so none is shown and none can be recorded.',
          ),
        ),
        label,
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: t('New Target') }), label).toBeNull()

      /* The KPIs read `GET /invoices/summary`, absent on this build, so each
       * one holds an em dash rather than a client-side sum of the rows above. */
      expect(screen.getByText(t('Total Sales')), label).toBeInTheDocument()
      expect(screen.getAllByText('—').length, label).toBeGreaterThan(0)
    })
  })
})
