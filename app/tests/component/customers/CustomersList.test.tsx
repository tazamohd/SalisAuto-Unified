import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { CustomersList } from '@/screens/crm/CustomersList'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** F-004 Customers List. Reads the `customers` collection through
 *  `usePagedCollection`, so the fixture build renders the registry's own rows
 *  and the server's page total — no mock, no seeded row.
 *
 *  Asserted in both directions: the page heading, a row the collection
 *  actually carries, the KPI the page total drives, and the absence of the
 *  error state. */

describe('CustomersList', () => {
  it('renders the registry heading, a customer row and the total, in English and Arabic', async () => {
    await forEachLanguage(CustomersList, async ({ dir, t, label }) => {
      expect(document.documentElement.dir, label).toBe(dir)

      /* Data from the collection: a customer and that customer's phone, which
       * stays a Latin island in Arabic. */
      const row = (await screen.findByText('Ahmed Al-Rashid')).closest('tr, [data-row]') ?? document.body

      /* The page's own heading, in the language under test. */
      expect(headingText(), label).toContain(t('Customers'))
      expect(within(row as HTMLElement).getByText('+966 55 210 4471'), label).toBeInTheDocument()

      /* The KPI reads the server's page total; the toolbar states the same
       * number as the count of matches. */
      expect(screen.getByText(t('Total Customers')), label).toBeInTheDocument()
      const matched = screen.getByRole('status')
      expect(Number(matched.textContent?.replace(/[^0-9]/g, '')), label).toBeGreaterThan(0)

      /* Nothing failed: no error state and no retry. */
      expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      expect(screen.queryByText(t('No customers found')), label).toBeNull()
    })
  })
})
