import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Integrations } from '@/screens/crm/tasks-agents'
import { SYS_INTEGRATIONS } from '@/data/generated/tables'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Integrations. The screen reads the `integrations` collection and renders one
 *  card per connector, naming each in the language under test — `name` in
 *  English, `ar` in Arabic — with its category and status badge. The connected
 *  count is deliberately "Health unknown" with no API: a build that never
 *  authenticated may not report a connected figure, not even zero. */

const FIRST = SYS_INTEGRATIONS[0]

describe('Integrations', () => {
  it('renders the integrations heading, a connector and the health state, in English and Arabic', async () => {
    await forEachLanguage(
      Integrations,
      async ({ dir, t, label, language }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* Data from the `integrations` collection: the first connector, named in
         * the language under test, with its category beside it. */
        const connector = await screen.findByText(language === 'ar' ? FIRST.ar : FIRST.name)
        expect(connector, label).toBeInTheDocument()
        expect(screen.getAllByText(t(FIRST.cat)).length, label).toBeGreaterThan(0)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Integrations'))

        /* The runtime health this build is entitled to claim. */
        expect(screen.getByText(t('Health unknown')), label).toBeInTheDocument()

        /* Nothing failed. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByRole('button', { name: new RegExp(t('Retry'), 'i') }), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
