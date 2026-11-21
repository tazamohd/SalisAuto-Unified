import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { FindGarage } from '@/screens/public/FindGarage'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Find a garage (/find-a-garage). The visitor's first step: the registered
 *  workshops on a map, read from `GET /public/garages`.
 *
 *  `publicApi` is null in a build with no API, so there is no directory to
 *  search: the screen says exactly that and offers its city picker anyway —
 *  the five cities are the screen's own catalogue, and Riyadh is the origin it
 *  starts on, which is the data asserted here BECAUSE the garage list cannot
 *  be answered in the fixture build.
 *
 *  Asserted in both directions: the heading, the no-API notice, the city
 *  group with Riyadh pressed, and no error state. */

describe('FindGarage', () => {
  it('renders the heading, the no-API notice and the city picker, in English and Arabic', async () => {
    await forEachLanguage(FindGarage, async ({ dir, t, label }) => {
      expect(document.documentElement.dir, label).toBe(dir)

      /* The page's own heading and eyebrow, in the language under test. */
      expect(headingText(), label).toContain(t('Find a Garage'))
      expect(screen.getByText(t('For car owners')), label).toBeInTheDocument()

      /* Data: the city catalogue the screen carries, with the origin it opens
       * on pressed — and the honest reason the directory itself is empty. */
      const cities = screen.getByRole('group', { name: t('City') })
      expect(within(cities).getByRole('button', { name: t('Riyadh') }), label).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(within(cities).getByRole('button', { name: t('Jeddah') }), label).toHaveAttribute(
        'aria-pressed',
        'false',
      )
      expect(
        screen.getByText(
          t('This build has no API configured, so the directory cannot be searched. Set VITE_API_URL to find a garage.'),
        ),
        label,
      ).toBeInTheDocument()

      /* Nothing failed: no error state and no retry. */
      expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
    })
  })
})
