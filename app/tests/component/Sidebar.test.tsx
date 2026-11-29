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

  /* The lean sidebar (option B, #259) draws each link on one 44px line in the
   * reading language. The tooltip used to carry the *other* language's name —
   * which put «لوحة التحكم» into the English sidebar, flagged by the live
   * audit (L4) — so it now speaks the reading language too, and its value is
   * naming the pages folded into the link as tabs. These two cases pin that
   * each session reads the sidebar wholly in its own language. Only the group
   * links are read: the wordmark and branch links sit in the same nav. */
  const groupLinks = (container: HTMLElement) => [...container.querySelectorAll('nav [id^="nav-group-"] a')]
  const ARABIC = /[؀-ۿ]/
  const LATIN = /[A-Za-z]/

  it('reads wholly in English in an English session, tooltips included (live-audit L4)', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner' })
    const links = groupLinks(container)
    expect(links.length).toBeGreaterThan(0)

    for (const link of links) {
      expect(link.querySelector('span[lang]')?.getAttribute('lang')).toBe('en')
      expect(link.getAttribute('title') ?? '', link.textContent ?? '').not.toMatch(ARABIC)
      expect(link.getAttribute('title') ?? '').toMatch(LATIN)
    }
  })

  it('reads wholly in Arabic in an Arabic session, tooltips included', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner', language: 'ar' })
    const links = groupLinks(container)
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      expect(link.querySelector('span[lang]')?.getAttribute('lang')).toBe('ar')
      expect(link.getAttribute('title') ?? '', link.textContent ?? '').toMatch(ARABIC)
    }
  })

  it('names the rail in both languages for assistive tech', () => {
    renderWithProviders(<Sidebar />, { role: 'owner' })
    const rail = screen.getByRole('navigation')
    const name = rail.getAttribute('aria-label') ?? ''
    expect(name).toContain('Main navigation')
    expect(name).toContain(arabic('Main navigation'))
  })

  it('heads the rail with the reversed logo, named once for assistive tech', () => {
    const { container } = renderWithProviders(<Sidebar />, { role: 'owner', language: 'ar' })
    const logos = [...container.querySelectorAll('img[alt="SALIS AUTO"]')]
    expect(logos).toHaveLength(1)
    expect(logos[0].getAttribute('src')).toBe('/assets/logo-reversed-white.png')
    expect(logos[0].closest('a')?.getAttribute('href')).toBe('/dashboard')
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
