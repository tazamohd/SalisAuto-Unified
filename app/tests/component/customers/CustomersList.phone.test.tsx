import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { CustomersList } from '@/screens/crm/CustomersList'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Customers at 390px: search above the list, one card per customer with its own
 *  Open button, no table. */
describe('CustomersList on a phone', () => {
  it('puts search first and gives each customer card an Open button, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      CustomersList,
      async ({ t, label }) => {
        expect(await screen.findByText('+966 55 210 4471'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Customers'))
        expect(screen.queryByRole('table'), label).toBeNull()
        const search = screen.getByRole('searchbox')
        const firstOpen = screen.getAllByRole('button', { name: new RegExp(t('Open')) })[0]!
        expect(search.compareDocumentPosition(firstOpen) & Node.DOCUMENT_POSITION_FOLLOWING, label).toBeTruthy()
        expect(screen.getByRole('button', { name: new RegExp(t('New Customer')) }), label).toBeInTheDocument()
        expect(screen.getByText(t('Total Customers')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the empty state when the search matches nobody', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      CustomersList,
      async ({ t, label }) => {
        const search = await screen.findByRole('searchbox')
        fireEvent.change(search, { target: { value: 'no-such-customer-zzz' } })
        expect(await screen.findByText(t('No customers found')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
