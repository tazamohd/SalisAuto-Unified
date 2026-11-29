import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
import { APPOINTMENTS } from '@/data/generated/tables'
import { ClientPortalAppointments } from '@/screens/portals/client/ClientPortalAppointments'

/** Section 1 — the customer portal at phone width (390 px).
 *
 *  `setViewportWidth` drives the same `(max-width: 860px)` query `useIsMobile`
 *  reads, so these render the real phone branch of each screen rather than a
 *  mocked one. Each case pins what the phone composition owes the customer:
 *  the compact page header, the content as cards (never the wide table), and
 *  the screen's own loading / empty / error states still reachable. The
 *  390×844 overflow itself is measured in a browser by
 *  `scripts/mobile-audit.mjs`; jsdom has no layout. */

beforeEach(() => {
  setViewportWidth(390)
})

afterEach(() => {
  setViewportWidth(1280)
})

/** The phone header is `MobilePageHeader`'s h1; the wide one carries a
 *  `page-header` test id, which must be absent on a phone. */
function expectPhoneHeader(title: string) {
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  expect(screen.queryByTestId('page-header')).toBeNull()
}

describe('ClientPortalAppointments — phone', () => {
  it('shows the bookings as cards under a status filter rail', async () => {
    renderScreen(ClientPortalAppointments, { role: 'customer' })
    const first = APPOINTMENTS[0]!
    expect((await screen.findAllByText(first.veh)).length).toBeGreaterThan(0)
    expectPhoneHeader('Appointments')
    expect(screen.queryByRole('table')).toBeNull()

    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    const all = within(rail).getByRole('tab', { name: new RegExp(`All\\s*${APPOINTMENTS.length}`) })
    expect(all).toHaveAttribute('aria-selected', 'true')
  })

  it('narrows the cards to the status picked on the rail', async () => {
    renderScreen(ClientPortalAppointments, { role: 'customer' })
    await screen.findAllByText(APPOINTMENTS[0]!.veh)
    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    const noShows = APPOINTMENTS.filter((a) => a.status === 'no-show')
    const others = APPOINTMENTS.filter((a) => a.status !== 'no-show')

    fireEvent.click(within(rail).getByRole('tab', { name: /No-show/ }))

    expect(within(rail).getByRole('tab', { name: /No-show/ })).toHaveAttribute('aria-selected', 'true')
    for (const row of noShows) expect(screen.getAllByText(row.veh).length).toBeGreaterThan(0)
    const hidden = others.find((row) => !noShows.some((n) => n.veh === row.veh))
    if (hidden) expect(screen.queryByText(hidden.veh)).toBeNull()
  })
})
