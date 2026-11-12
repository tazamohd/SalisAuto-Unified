import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { AppShell } from '@/components/shell/AppShell'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { Button } from '@/components/ui/Button'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The Workshop Flow shell (MASTER §4, §5, §10): the navy design sidebar and
 *  header on desktop; the navy app bar, the four-tab bar and the bottom action
 *  bar under 860px. */

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>
}

function mount(
  route: string,
  options: { role?: Parameters<typeof renderWithProviders>[1]['role']; body?: React.ReactNode } = {}
) {
  return renderWithProviders(
    <Routes>
      <Route
        path="*"
        element={
          <AppShell>
            <Where />
            {options.body}
          </AppShell>
        }
      />
    </Routes>,
    { route, role: options.role ?? 'owner' }
  )
}

/** A screen's action bar whose primary action finishes the step and takes
 *  the bar away, as a detail screen does when the job moves on. */
function ActionBarToggle() {
  const [shown, setShown] = useState(true)
  if (!shown) return null
  return (
    <BottomActionBar secondary={{ label: 'Call customer', icon: 'Phone', onClick: () => undefined }}>
      <Button variant="primary" onClick={() => setShown(false)}>
        Start work
      </Button>
    </BottomActionBar>
  )
}

const bottomBarHeight = () => document.documentElement.style.getPropertyValue('--bottom-bar-h')

describe('AppShell — desktop', () => {
  it('draws the three design groups with each link in both languages', () => {
    mount('/dashboard')
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    for (const group of [/التشغيل/, /الأعمال/, /المزيد/]) expect(within(nav).getByText(group)).toBeInTheDocument()
    const jobs = within(nav).getByRole('link', { name: /Job cards\s*بطاقات العمل/ })
    expect(jobs).toHaveAttribute('href', '/job-cards')
  })

  it('leads with the Arabic name in an Arabic session', () => {
    renderWithProviders(<AppShell><Where /></AppShell>, { route: '/dashboard', role: 'owner', language: 'ar' })
    const nav = screen.getByRole('navigation', { name: 'التنقل الرئيسي' })
    expect(within(nav).getByRole('link', { name: /^بطاقات العمل\s*Job cards$/ })).toHaveAttribute('href', '/job-cards')
    expect(within(screen.getByRole('banner')).getByRole('button', { name: /استلام مركبة/ })).toBeInTheDocument()
  })

  it('marks the current route with aria-current and the blue fill', () => {
    mount('/job-cards/JC-1042')
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    const current = within(nav).getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveAttribute('href', '/job-cards')
    expect(current[0].className).toContain('bg-salis-blue')
  })

  it('leaves out links the role cannot open', () => {
    mount('/dashboard', { role: 'technician' })
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).queryByRole('link', { name: /Invoices/ })).toBeNull()
    expect(within(nav).getByRole('link', { name: /Job cards/ })).toBeInTheDocument()
  })

  it('has one orange primary in the header, and it opens check-in', async () => {
    mount('/dashboard')
    const header = screen.getByRole('banner')
    const checkIn = within(header).getByRole('button', { name: /New check-in/ })
    await userEvent.click(checkIn)
    expect(screen.getByTestId('where')).toHaveTextContent('/workshop-check-in')
  })

  it('opens the global search palette from the header search field', async () => {
    mount('/dashboard')
    await userEvent.click(screen.getByRole('button', { name: /Search job, plate, VIN, customer/ }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})

describe('AppShell — mobile', () => {
  it('swaps the sidebar for the app bar and the four-tab bar', () => {
    setViewportWidth(375)
    mount('/job-cards')
    // The closed drawer stays mounted for its slide transition; `invisible`
    // takes it out of the tab order and the accessibility tree in a browser.
    expect(document.getElementById('app-nav-drawer')?.className).toContain('invisible')
    const tabs = screen.getByRole('navigation', { name: 'Bottom navigation' })
    const links = within(tabs).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/dashboard', '/job-cards', '/workshop-check-in'])
    expect(within(tabs).getByRole('link', { name: /Job cards/ })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('button', { name: 'More' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens the nav drawer from «المزيد»', async () => {
    setViewportWidth(375)
    mount('/dashboard')
    const more = within(screen.getByRole('navigation', { name: 'Bottom navigation' })).getByRole('button', { name: 'More' })
    await userEvent.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    const drawer = document.getElementById('app-nav-drawer')
    expect(drawer?.className).not.toContain('invisible')
    expect(within(drawer as HTMLElement).getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
  })

  it('titles a nav screen in the app bar and gives a deeper one a back button', () => {
    setViewportWidth(375)
    mount('/job-cards/JC-1042')
    const bar = screen.getByRole('banner')
    expect(within(bar).getByText('Job cards')).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Back' })).toBeInTheDocument()
  })

  it('publishes the tab bar height so the Toast stacks above it', () => {
    setViewportWidth(375)
    mount('/dashboard')
    expect(bottomBarHeight()).toBe('calc(3.5rem + 1px)')
  })

  it('lets a screen action bar take the bottom edge, then hands it back', async () => {
    setViewportWidth(375)
    const { unmount } = mount('/job-cards/JC-1042', { body: <ActionBarToggle /> })
    expect(screen.queryByRole('navigation', { name: 'Bottom navigation' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Start work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Call customer' })).toBeInTheDocument()
    expect(bottomBarHeight()).toBe('calc(4.75rem + 1px)')

    await userEvent.click(screen.getByRole('button', { name: 'Start work' }))
    expect(screen.getByRole('navigation', { name: 'Bottom navigation' })).toBeInTheDocument()
    expect(bottomBarHeight()).toBe('calc(3.5rem + 1px)')

    unmount()
    expect(bottomBarHeight()).toBe('')
  })

  it('returns to the sidebar when the viewport widens', () => {
    setViewportWidth(375)
    mount('/dashboard')
    act(() => setViewportWidth(1280))
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Bottom navigation' })).toBeNull()
    expect(bottomBarHeight()).toBe('')
  })
})
