import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkspaceSelection } from '@/screens/auth/WorkspaceSelection'
import { OWNER, forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Workspace selection (/workspace-selection). The screen reads the real
 *  `branches` collection (GET /branches, F-017) rather than the three
 *  fabricated workspaces it used to show.
 *
 *  The design bundle carries no branches, so the fixture collection is empty
 *  BY DESIGN (`mock.ts`: "The bundle carries no branches") — the screen
 *  therefore renders its own empty state, and that text is what this test
 *  asserts on beside the heading, as the screen's answered-but-empty read.
 *
 *  Asserted in both directions: the heading, the sub-line, the empty-state
 *  title and description, the disabled Continue, and no error state. */

describe('WorkspaceSelection', () => {
  it('renders the heading and the answered-but-empty branch list, in English and Arabic', async () => {
    await forEachLanguage(
      WorkspaceSelection,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        const empty = await screen.findByText(t('No workspaces yet'))
        expect(headingText(), label).toContain(t('Workspace Selection'))
        expect(screen.getByText(t('Select a workspace to continue')), label).toBeInTheDocument()

        /* Data from the collection: an answered read of zero branches, which
         * the screen states rather than inventing a workspace for. */
        expect(empty, label).toBeInTheDocument()
        expect(screen.getByText(t('No branches are set up on this account yet.')), label).toBeInTheDocument()

        /* Nothing to continue with, so the action stays disabled. */
        expect(screen.getByRole('button', { name: t('Continue') }), label).toBeDisabled()

        /* Nothing failed: no error state and no retry. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
