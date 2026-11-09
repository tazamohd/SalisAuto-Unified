import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Sidebar } from '@/components/shell/Sidebar'
import { arabic, renderWithProviders } from '../helpers/render'

/** The navigation rail, as the Workshop Flow canvas draws it.
 *
 *  The canvas artboard hard-codes three groups and twenty items, which is one
 *  role's view of the product. These tests exist to hold the line the port had
 *  to walk: take the artboard's *appearance*, keep the component's own
 *  role filtering, and show nothing the app cannot actually back with data. */
describe('Sidebar', () => {
  it('still hides what a role may not see, rather than disabling it', () => {
    const { container: ownerRail, unmount } = renderWithProviders(<Sidebar />, { role: 'owner' })
    const ownerGroups = ownerRail.querySelectorAll('nav [aria-expanded]').length
    unmount()

    const { container: techRail } = renderWithProviders(<Sidebar />, { role: 'technician' })
    const techGroups = techRail.querySelectorAll('nav [aria-expanded]').length

    // The artboard's twenty items are not hard-coded: a technician's rail is
    // genuinely shorter than an owner's.
    expect(ownerGroups).toBeGreaterThan(0)
    expect(techGroups).toBeGreaterThan(0)
    expect(techGroups).toBeLessThan(ownerGroups)
  })

  it('carries every item in both languages, the other one hidden from readers', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner' })
    const links = [...container.querySelectorAll('nav a')]
    expect(links.length).toBeGreaterThan(0)

    // Every item has a sub-label, in the language the session is not in, and
    // hidden so a reader does not voice the whole rail twice.
    for (const link of links) {
      const sub = link.querySelector('span[aria-hidden="true"][lang]')
      expect(sub).not.toBeNull()
      expect(sub?.getAttribute('lang')).toBe('ar')
    }
  })

  it('leads with Arabic in an Arabic session, and still shows the English', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner', language: 'ar' })
    const sub = container.querySelector('nav a span[aria-hidden="true"][lang]')
    // The toggle changes which language leads, not which one you get.
    expect(sub?.getAttribute('lang')).toBe('en')
  })

  it('names the rail in both languages for assistive tech', () => {
    renderWithProviders(<Sidebar />, { role: 'owner' })
    const rail = screen.getByRole('navigation')
    const name = rail.getAttribute('aria-label') ?? ''
    expect(name).toContain('Main navigation')
    expect(name).toContain(arabic('Main navigation'))
  })

  it('pins the wordmark LTR — "SALIS AUTO" is a name, not prose', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner', language: 'ar' })
    const wordmark = container.querySelector('span[dir="ltr"]')
    expect(wordmark?.textContent).toContain('SALIS')
    expect(wordmark?.textContent).toContain('AUTO')
  })

  it('collapses a group and brings it back', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner' })
    const firstGroup = container.querySelectorAll('nav [aria-expanded]')[0]
    const before = container.querySelectorAll('nav a').length

    expect(firstGroup.getAttribute('aria-expanded')).toBe('true')
    await user.click(firstGroup)
    expect(firstGroup.getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelectorAll('nav a').length).toBeLessThan(before)

    await user.click(firstGroup)
    expect(firstGroup.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelectorAll('nav a').length).toBe(before)
  })

  it('routes logout through the confirmation screen, not straight to login', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner' })
    const logout = [...container.querySelectorAll('a')].find((a) =>
      a.getAttribute('href')?.includes('logout')
    )
    expect(logout?.getAttribute('href')).toBe('/logout-confirmation')
  })

  it('draws no branch badge when no branch can be resolved', () => {
    // The artboard shows "Riyadh · Olaya branch" with a chevron. There is no
    // branch to resolve in this harness, and a placeholder branch name is the
    // kind of invention `check-no-fake` exists to stop — so nothing is drawn.
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner' })
    expect(container.querySelector('.bg-navy-raised')).toBeNull()
  })
})
