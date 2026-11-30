import { afterEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianKB } from '@/screens/workshop/TechnicianKB'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The knowledge base is entirely real `kbProcedures` data — search, category
 *  filter and a modal that renders the loaded row. */
describe('TechnicianKB', () => {
  it('renders the seeded procedures', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    expect(await screen.findByText(/Front brake pad & rotor replacement/)).toBeInTheDocument()
  })

  it('filters by search term', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(
      screen.getByPlaceholderText(/Search by procedure/),
      'zzz-no-such-procedure'
    )
    expect(await screen.findByText('Nothing matches')).toBeInTheDocument()
  })

  it('selects a procedure and shows its torque spec, with the step checklist honestly not available', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const detail = await screen.findByRole('region', { name: 'Repair guide' })
    expect(within(detail).getByText('Torque specification')).toBeInTheDocument()
    // The table holds a step count only: the checklist is a not-available panel, never invented steps.
    expect(within(detail).getByRole('group', { name: 'Step checklist · Not available yet' })).toBeInTheDocument()
    expect(within(detail).queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is titled as the board draws it, with the service-bulletin chip translated', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Repair guide' })).toBeInTheDocument()
    await screen.findByText(/Front brake pad & rotor replacement/)
    expect(screen.getAllByText('TSB').length).toBeGreaterThan(0)
  })

  it('shows a step count only when one is recorded, never "undefined" or a zero', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const detail = await screen.findByRole('region', { name: 'Repair guide' })
    expect(within(detail).getByText('9')).toBeInTheDocument()
    expect(detail.textContent).not.toContain('undefined')
  })
})

/** Section 2 — the knowledge base on a phone (390x844).
 *
 *  The wide layout is guide-then-library, and with nothing chosen the guide
 *  panel is an empty state. Stacked on a phone that empty panel sits between
 *  the technician and the list, so the phone shows the library until a guide
 *  is picked and then the guide alone, with a way back. */
describe('TechnicianKB — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  it('shows the library first, then one guide with a way back', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<TechnicianKB />, { role: 'technician' })

    /* The library is the screen: no «Choose a guide» panel above it. */
    const row = await screen.findByText(/Front brake pad & rotor replacement/)
    expect(screen.getByRole('radiogroup', { name: 'Repair guides' })).toBeInTheDocument()
    expect(screen.queryByText('Choose a guide')).not.toBeInTheDocument()
    /* A 48px search field, not the desktop's 44px one. */
    expect(screen.getByPlaceholderText(/Search by procedure/).className).toMatch(/h-12/)

    await user.click(row)
    const detail = await screen.findByRole('region', { name: 'Repair guide' })
    expect(within(detail).getByText('Torque specification')).toBeInTheDocument()
    /* The guide replaces the library rather than sitting beside it. */
    expect(screen.queryByRole('radiogroup', { name: 'Repair guides' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Back to the library/ }))
    expect(await screen.findByRole('radiogroup', { name: 'Repair guides' })).toBeInTheDocument()
  })

  it('keeps both panels and the 44px field on a desktop', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    expect(screen.getByText('Choose a guide')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Back to the library/ })).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Search by procedure/).className).toMatch(/h-11/)
  })

  it('still shows the empty state on the phone library', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(screen.getByPlaceholderText(/Search by procedure/), 'zzz-no-such-procedure')
    expect(await screen.findByText('Nothing matches')).toBeInTheDocument()
  })
})
