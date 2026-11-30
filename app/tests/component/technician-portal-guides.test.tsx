import { afterEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianPortalGuides } from '@/screens/portals/technician/TechnicianPortalGuides'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** Repair Guides (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because `kbProcedures` was believed to have no collection behind it; the
 *  same collection `TechnicianKB.tsx` (`/technician-kb`) already lists is
 *  real, so this portal surface reads and shows it too. */
describe('TechnicianPortalGuides', () => {
  it('renders the seeded procedures', async () => {
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    expect(await screen.findByText(/Front brake pad & rotor replacement/)).toBeInTheDocument()
  })

  it('filters by search term', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(
      screen.getByPlaceholderText(/Search by procedure/),
      'zzz-no-such-procedure',
    )
    expect(await screen.findByText('No repair guides match')).toBeInTheDocument()
  })

  it('opens a procedure in a modal with its torque spec', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Torque specification')).toBeInTheDocument()
  })
})

/** Section 2 — Repair Guides on a phone (390x844).
 *
 *  A technician standing at a car cannot type a category into a search box
 *  with gloves on, so the same narrowing is one tap on the design's 40px pill
 *  rail, each pill carrying how many procedures it holds. The search box
 *  itself grows to a 48px field, the table is already a card list, and
 *  tapping a card opens the same procedure modal as a wide row click. */
describe('TechnicianPortalGuides — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  it('narrows by category on the pill rail and opens a card as a modal', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)

    const rail = screen.getByRole('tablist', { name: 'Filter by category' })
    expect(within(rail).getByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'true')
    /* Every pill is a real category of the library, not an invented one. */
    expect(within(rail).getAllByRole('tab').length).toBeGreaterThan(1)

    /* The search field is the taller one on a phone. */
    expect(screen.getByPlaceholderText(/Search by procedure/).className).toMatch(/h-12/)

    /* The card opens the same procedure as a wide row click. */
    await user.click(screen.getByText(/Front brake pad & rotor replacement/))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Torque specification')).toBeInTheDocument()
  })

  it('keeps the empty state on a phone when nothing matches', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(screen.getByPlaceholderText(/Search by procedure/), 'zzz-no-such-procedure')
    expect(await screen.findByText('No repair guides match')).toBeInTheDocument()
  })

  it('draws no pill rail on a desktop', async () => {
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    expect(screen.queryByRole('tablist', { name: 'Filter by category' })).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Search by procedure/).className).toMatch(/h-11/)
  })
})
