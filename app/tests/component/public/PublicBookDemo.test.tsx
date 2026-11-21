import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { PublicBookDemo } from '@/screens/public/BookDemo'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Public portal · Book a Demo (/public-portal/book-demo). A Tier C
 *  lead-capture page: it submits to the real `POST /public/leads` (F-025) and,
 *  in a build with no API, says online requests have not launched rather than
 *  firing the fake "Demo booked" toast it used to.
 *
 *  Nothing here reads a collection — the page's own data is the slot catalogue
 *  it offers and the fields it collects — so the content asserted is the
 *  labelled time-slot control with the screen's own TIME_OPTIONS inside it.
 *
 *  Asserted in both directions: the heading, the sub-line, the time-slot
 *  options, the submit action, and that no error summary is showing. */

describe('PublicBookDemo', () => {
  it('renders the heading, the demo form and its time slots, in English and Arabic', async () => {
    await forEachLanguage(PublicBookDemo, async ({ dir, t, label }) => {
      expect(document.documentElement.dir, label).toBe(dir)

      /* The page's own heading and sub-line, in the language under test. */
      expect(headingText(), label).toContain(t('Book a Demo'))
      expect(
        screen.getByText(t('Pick a date and time and we will walk you through the platform live')),
        label,
      ).toBeInTheDocument()

      /* Data: the slot catalogue the page offers, inside the Preferred Time
       * select, plus its own placeholder option. */
      const form = screen.getByRole('form', { name: t('Book a demo form') })
      const slots = within(form).getByRole('combobox')
      expect(within(slots).getByRole('option', { name: t('Select a time slot') }), label).toBeInTheDocument()
      expect(within(slots).getByRole('option', { name: t('Morning') }), label).toBeInTheDocument()
      expect(within(slots).getByRole('option', { name: t('Evening') }), label).toBeInTheDocument()
      expect(within(form).getByRole('button', { name: t('Book Demo') }), label).toBeInTheDocument()

      /* Untouched form: no validation summary, no failure notice, no retry. */
      expect(screen.queryByRole('alert'), label).toBeNull()
      expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
    })
  })
})
