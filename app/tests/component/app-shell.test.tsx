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
  it('draws the option B groups with one-line links in the reading language', () => {
    mount('/dashboard')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    for (const group of [/Front desk/, /Workshop/, /Finance/, /Reports & AI/, /Settings/]) {
      expect(within(nav).getByRole('button', { name: group })).toBeInTheDocument()
    }
    const jobs = within(nav).getByRole('link', { name: 'Job cards' })
    expect(jobs).toHaveAttribute('href', '/job-cards')
    expect(within(nav).queryByRole('link', { name: /Approvals/ })).toBeNull()
  })

  it('leads with the Arabic name in an Arabic session', () => {
    renderWithProviders(<AppShell><Where /></AppShell>, { route: '/dashboard', role: 'owner', language: 'ar' })
    const nav = screen.getByRole('navigation', { name: /التنقل الرئيسي/ })
    expect(within(nav).getByRole('link', { name: 'بطاقات العمل' })).toHaveAttribute('href', '/job-cards')
    // The language switch shows the OTHER language's name, so in Arabic it reads "English".
    expect(within(screen.getByRole('banner')).getByRole('button', { name: 'English' })).toBeInTheDocument()
  })

  it('starts every group open and toggles a group from its heading', async () => {
    mount('/dashboard')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    const settings = within(nav).getByRole('button', { name: /Settings/ })
    expect(settings).toHaveAttribute('aria-expanded', 'true')
    expect(within(nav).getByRole('link', { name: 'Users & roles' })).toHaveAttribute('href', '/users-teams')
    await userEvent.click(settings)
    expect(settings).toHaveAttribute('aria-expanded', 'false')
    expect(within(nav).queryByRole('link', { name: 'Users & roles' })).toBeNull()
    const finance = within(nav).getByRole('button', { name: /Finance/ })
    await userEvent.click(finance)
    expect(within(nav).queryByRole('link', { name: 'Expenses' })).toBeNull()
  })

  it('filters the menu by a link name or a page folded into it', async () => {
    mount('/dashboard')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    await userEvent.type(within(nav).getByRole('searchbox', { name: 'Search the menu' }), 'receipts')
    expect(within(nav).getAllByRole('link').map((l) => l.getAttribute('href'))).toContain('/invoices')
    expect(within(nav).queryByRole('link', { name: 'Job cards' })).toBeNull()
    await userEvent.type(within(nav).getByRole('searchbox', { name: 'Search the menu' }), 'zzz')
    expect(within(nav).getByRole('status')).toHaveTextContent('No menu items match')
  })

  it('draws the folded-in pages as tabs and keeps the owning link lit', () => {
    mount('/payments')
    const tabs = screen.getByRole('navigation', { name: 'Page sections' })
    expect(within(tabs).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/invoices', '/payments', '/receipts'])
    expect(within(tabs).getByRole('link', { name: 'Payments' })).toHaveAttribute('aria-current', 'page')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    expect(within(nav).getByRole('link', { name: 'Invoices & payments' })).toHaveAttribute('aria-current', 'page')
  })

  it('keeps the selected job card when moving between job-journey steps', () => {
    mount('/workshop-inspection?id=A3F8B2C1')
    const tabs = screen.getByRole('navigation', { name: 'Page sections' })
    expect(within(tabs).getByRole('link', { name: 'Quality check' })).toHaveAttribute('href', '/workshop-qc?id=A3F8B2C1')
    expect(within(tabs).getByRole('link', { name: 'Inspection' })).toHaveAttribute('aria-current', 'page')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    expect(within(nav).getByRole('link', { name: 'Job journey' }).getAttribute('href')).not.toContain('?')
  })

  it('opens a journey step with no card when none was chosen, and carries nothing elsewhere', () => {
    mount('/workshop-inspection')
    const journey = screen.getByRole('navigation', { name: 'Page sections' })
    expect(within(journey).getByRole('link', { name: 'Quality check' })).toHaveAttribute('href', '/workshop-qc')
  })

  it('does not carry a query into tabs of an item that does not ask for it', () => {
    mount('/payments?id=PAY-1')
    const tabs = screen.getByRole('navigation', { name: 'Page sections' })
    expect(within(tabs).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/invoices', '/payments', '/receipts'])
  })

  it('draws no tab strip on a record below a tab', () => {
    mount('/job-cards/JC-1042')
    expect(screen.queryByRole('navigation', { name: 'Page sections' })).toBeNull()
  })

  it('opens the approvals inbox from the header', async () => {
    mount('/dashboard')
    await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: /Approval Inbox/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('/approval-inbox')
  })

  it('marks the current route with aria-current and the blue fill', () => {
    mount('/job-cards/JC-1042')
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    const current = within(nav).getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveAttribute('href', '/job-cards')
    expect(current[0].className).toContain('bg-salis-blue')
  })

  it('leaves out links the role cannot open', () => {
    mount('/dashboard', { role: 'technician' })
    const nav = screen.getByRole('navigation', { name: /Main navigation/ })
    expect(within(nav).queryByRole('link', { name: /Invoices/ })).toBeNull()
    expect(within(nav).getByRole('link', { name: /Job cards/ })).toBeInTheDocument()
  })

  it('carries the signed-in user and the language switch at the start of the header', async () => {
    mount('/dashboard')
    const header = screen.getByRole('banner')
    // The check-in button left the header; its place holds identity + language.
    expect(within(header).queryByRole('button', { name: /New check-in/ })).toBeNull()
    expect(within(header).getByRole('button', { name: 'عربي' })).toBeInTheDocument()
    await userEvent.click(within(header).getByRole('button', { name: 'عربي' }))
    expect(within(header).getByRole('button', { name: 'English' })).toBeInTheDocument()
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
    expect(within(drawer as HTMLElement).getByRole('navigation', { name: /Main navigation/ })).toBeInTheDocument()
  })

  it('titles a nav screen in the app bar and gives a deeper one a back button', () => {
    setViewportWidth(375)
    mount('/job-cards/JC-1042')
    const bar = screen.getByRole('banner')
    expect(within(bar).getByText('Job cards')).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Back' })).toBeInTheDocument()
  })

  it('carries the approvals inbox in the drawer, for a role that may open it', async () => {
    setViewportWidth(375)
    mount('/dashboard')
    const drawer = document.getElementById('app-nav-drawer') as HTMLElement
    expect(within(drawer).getByRole('link', { name: 'Approval Inbox' })).toHaveAttribute('href', '/approval-inbox')
  })

  it('leaves approvals out of the drawer for a role that may not open it', () => {
    setViewportWidth(375)
    mount('/dashboard', { role: 'technician' })
    const drawer = document.getElementById('app-nav-drawer') as HTMLElement
    expect(within(drawer).queryByRole('link', { name: 'Approval Inbox' })).toBeNull()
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
    expect(screen.getByRole('navigation', { name: /Main navigation/ })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Bottom navigation' })).toBeNull()
    expect(bottomBarHeight()).toBe('')
  })
})
