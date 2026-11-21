import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ProfileCompletion } from '@/screens/auth/ProfileCompletion'
import { OWNER, forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Complete your profile (/profile-completion). The one field an account may
 *  edit about itself is its display name, and the screen prefills it from the
 *  session: with no API behind it the signed-in role's own persona is the only
 *  name there is, so the owner's `Abdullah Al-Salis` / `عبدالله السالس` is the
 *  screen's own data in each direction, and the avatar carries its initial.
 *
 *  Asserted in both directions: the heading, the prefilled name field with its
 *  label, the fixture build's own "cannot be saved" notice, and no error state. */

describe('ProfileCompletion', () => {
  it('renders the heading, the session-prefilled name and the no-API notice, in English and Arabic', async () => {
    await forEachLanguage(
      ProfileCompletion,
      async ({ dir, t, label, language }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Complete Your Profile'))

        /* Data: the field label and the value the session prefilled into it —
         * the owner persona's name, which has its own Arabic rendering. */
        const name = await screen.findByLabelText(t('Full Name'))
        const persona = language === 'ar' ? 'عبدالله السالس' : 'Abdullah Al-Salis'
        expect(name, label).toHaveValue(persona)

        /* This build has no account to save to, and the screen says so rather
         * than pretending the name was stored. */
        expect(
          screen.getByText(t('This build has no API configured, so the name cannot be saved to an account.')),
          label,
        ).toBeInTheDocument()

        /* Nothing failed: no error state and no retry. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
