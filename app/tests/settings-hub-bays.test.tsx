import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import { SCREEN_ENTRIES } from '@/routes'
import { renderWithProviders } from './helpers/render'

const { SettingsHubCards } = await import('@/screens/admin/settings-hub')

/** The settings hub's bays card (S2).
 *
 *  The hub drew one "Branches & bays" card, and it opened the branch
 *  directory, so the bay board - the screen that shows which bay is free -
 *  could not be reached from the hub at all. The bay count sat on a line
 *  that went somewhere else.
 *
 *  The link is asserted against the route table rather than against a
 *  hand-typed path: the card is only right if the path it carries is the
 *  one the app really serves for the bay screen. */
describe('The settings hub cards', () => {
  it('links the bays card to the bay board', async () => {
    renderWithProviders(<SettingsHubCards />, { role: 'owner' })

    const title = await screen.findByText('Bays')
    expect(title.closest('a')).toHaveAttribute('href', '/service-bay-dashboard')
  })

  it('keeps the branch card on the branch directory', async () => {
    renderWithProviders(<SettingsHubCards />, { role: 'owner' })

    const title = await screen.findByText('Branches')
    expect(title.closest('a')).toHaveAttribute('href', '/branches')
  })

  it('links to the path the app really serves for the bay screen', () => {
    const route = SPEC_SCREENS.find((entry) => entry.route === '/service-bay-dashboard')
    expect(route?.name).toBe('Service-Bay-Dashboard')
    /* And the screen behind that name is implemented, so the link lands on
     *  the bay board rather than on a "coming soon" page. */
    expect(SCREEN_ENTRIES['Service-Bay-Dashboard']).toBeDefined()
  })
})
