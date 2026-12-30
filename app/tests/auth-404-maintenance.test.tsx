import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { Error404 } from '@/screens/auth/Error404'
import { Maintenance } from '@/screens/auth/Maintenance'
import { RequireAccess } from '@/routes/RequireAccess'
import { arabic, renderWithProviders } from './helpers/render'

/** The two ungated terminal pages: the 404 an unknown URL lands on, and the
 *  maintenance notice.
 *
 *  Both answer whether the reader is signed in or not — a reader who mistypes
 *  a URL and a reader whose session was never there are both lost, and both
 *  deserve a page that says what happened and offers a way out. The 404's
 *  recovery link points at `/dashboard`, which `RequireAccess` gates, so
 *  what a signed-out reader actually reaches is asserted here rather than
 *  assumed: the link is real, and the guard is what decides where it lands.
 *
 *  The maintenance page is a content route: nothing in the product sends a
 *  reader to it (there is no health banner wired to it), so what is proved
 *  here is the page itself — what it says, what it offers, and that it is
 *  reachable and operable from the keyboard in both languages. */

function mount404(signedIn: boolean) {
  return renderWithProviders(
    <Routes>
      <Route path="/error404" element={<Error404 />} />
      <Route
        path="/dashboard"
        element={
          <RequireAccess screen="Dashboard">
            <h1>Dashboard landed</h1>
          </RequireAccess>
        }
      />
      <Route path="/login" element={<h1>Sign in landed</h1>} />
    </Routes>,
    { route: '/error404', ...(signedIn ? { role: 'owner' as const } : {}) }
  )
}

describe('Error404 — the page an unknown URL lands on', () => {
  it('explains what happened to a signed-in reader', () => {
    mount404(true)
    expect(screen.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeInTheDocument()
    expect(
      screen.getByText("The page you're looking for doesn't exist or has been moved.")
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument()
  })

  it('shows the same page to a signed-out reader', () => {
    mount404(false)
    expect(screen.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeInTheDocument()
    expect(
      screen.getByText("The page you're looking for doesn't exist or has been moved.")
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toBeInTheDocument()
  })

  it('takes a signed-in reader to the dashboard from the recovery link', async () => {
    const user = userEvent.setup()
    mount404(true)
    await user.click(screen.getByRole('link', { name: 'Go to Dashboard' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('sends a signed-out reader to sign in from the recovery link, because the dashboard is gated', async () => {
    /* The link is the same one in both cases; `RequireAccess` is what decides
     * where it lands. A signed-out reader who follows it reaches the sign-in
     * page, not the dashboard — which is the honest outcome, and the reason
     * the 404 has to offer more than that one link. */
    const user = userEvent.setup()
    mount404(false)
    await user.click(screen.getByRole('link', { name: 'Go to Dashboard' }))
    expect(await screen.findByText('Sign in landed')).toBeInTheDocument()
    expect(screen.queryByText('Dashboard landed')).toBeNull()
  })

  it('is understandable in Arabic', () => {
    renderWithProviders(<Error404 />, { route: '/error404', language: 'ar' })
    expect(
      screen.getByRole('heading', { level: 1, name: arabic('Page Not Found') })
    ).toBeInTheDocument()
    expect(
      screen.getByText(arabic("The page you're looking for doesn't exist or has been moved."))
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: arabic('Go to Dashboard') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Go Back') })).toBeInTheDocument()
  })
})

describe('Maintenance — the notice the platform shows while it is down', () => {
  it('says the system is under maintenance and when it is expected back', () => {
    renderWithProviders(<Maintenance />, { route: '/maintenance' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'System Under Maintenance' })
    ).toBeInTheDocument()
    expect(
      screen.getByText("We're upgrading the system to serve you better. We'll be back shortly.")
    ).toBeInTheDocument()
    expect(screen.getByText('Est. Return')).toBeInTheDocument()
  })

  it('offers support as a reachable, focusable link', () => {
    renderWithProviders(<Maintenance />, { route: '/maintenance' })
    const support = screen.getByRole('link', { name: 'support@salisauto.com' })
    expect(support).toHaveAttribute('href', 'mailto:support@salisauto.com')
    /* Keyboard reachable: a link the reader can tab to, not a dead span. */
    support.focus()
    expect(document.activeElement).toBe(support)
  })

  it('says the same in Arabic', () => {
    renderWithProviders(<Maintenance />, { route: '/maintenance', language: 'ar' })
    expect(
      screen.getByRole('heading', { level: 1, name: arabic('System Under Maintenance') })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        arabic("We're upgrading the system to serve you better. We'll be back shortly.")
      )
    ).toBeInTheDocument()
    expect(screen.getByText(arabic('Est. Return'))).toBeInTheDocument()
  })
})
