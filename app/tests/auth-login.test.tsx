import { describe, expect, it } from 'vitest'
import { Navigate, Route, Routes } from 'react-router'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Login } from '@/screens/auth/Login'
import { STORAGE_KEYS } from '@/lib/storage'
import { renderWithProviders } from './helpers/render'

/** The prototype validated with toasts that vanished before a screen reader
 *  finished them, hid the role picker's purpose, and offered no way to change
 *  the language and region chosen two screens earlier. */

function mount(route = '/login', state?: { email: string }) {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace state={state} />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      <Route path="/technician-portal" element={<h1>Technician landed</h1>} />
    </Routes>,
    { route }
  )
}

const email = () => document.getElementById('email') as HTMLInputElement
const password = () => document.getElementById('pw') as HTMLInputElement

describe('Login', () => {
  it('shows the colour logo artwork, not a text wordmark', () => {
    const { container } = mount()
    const logos = [...container.querySelectorAll('img[alt="SALIS AUTO"]')].map((img) => img.getAttribute('src'))
    // The navy brand panel carries the blue-orange artwork; the form side
    // shows no second logo since the duplicate form-header mark was removed.
    expect(logos).toContain('/assets/logo-blue-orange.png')
    expect(logos).not.toContain('/assets/logo-full-colour.png')
    expect(logos).not.toContain('/assets/logo-reversed-white.png')
  })

  it('refuses an empty submit with a summary, not a toast', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    const summary = screen.getByRole('alert')
    expect(summary).toHaveTextContent('Please fill in all fields')
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your password.')).toBeInTheDocument()
    expect(email()).toHaveAttribute('aria-invalid', 'true')
  })

  it('validates the email inline when the field is left', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(email(), 'not-an-address')
    await user.tab()
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument()
    // No submit yet, so no summary.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.clear(email())
    await user.type(email(), 'owner@salis.example')
    await user.tab()
    expect(screen.queryByText('Please enter a valid email address.')).not.toBeInTheDocument()
  })

  it('marks the email for autofill and pins it left-to-right', () => {
    mount()
    expect(email()).toHaveAttribute('autocomplete', 'email')
    expect(email()).toHaveAttribute('dir', 'ltr')
    expect(password()).toHaveAttribute('autocomplete', 'current-password')
  })

  it('summarises what the first three steps chose, with a way back', () => {
    window.localStorage.setItem(STORAGE_KEYS.region, 'Jeddah')
    mount()
    expect(screen.getByText('English · Jeddah')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Change' })).toHaveAttribute('href', '/region-selection')
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/region-selection')
  })

  /* The demo panel, the role cards that filled the shared password, and the
   * "pick a demo role" refusal were removed when the client-side demo
   * credential path went: an account comes from `POST /auth/register` now, and
   * sign-in posts to `POST /auth/login`. What replaced those specs lives in
   * tests/test-account.test.tsx ("sign-in, with the demo credentials gone")
   * and tests/login-live.test.tsx. */

  it('prefills the email a session-expired screen passed along', () => {
    mount('/', { email: 'advisor@salis.example' })
    expect(email().value).toBe('advisor@salis.example')
  })

  it('pairs Remember me, Sign in and Create account with their Arabic in an English session', () => {
    mount()
    const remember = screen.getByRole('checkbox', { name: 'Remember me' })
    expect(remember).toHaveTextContent('Remember me · تذكرني')
    // The pair is visual only: the control keeps the session's own name.
    expect(screen.getByRole('button', { name: 'Sign In' })).toHaveTextContent('Sign In · تسجيل الدخول')
    const create = screen.getByRole('link', { name: 'Create account' })
    expect(create).toHaveTextContent('Create account · إنشاء حساب')
    expect(create).toHaveAttribute('href', '/register')
  })

  it('starts Remember me unticked, and ticks only when the reader asks for it', async () => {
    const user = userEvent.setup()
    mount()
    const remember = screen.getByRole('checkbox', { name: 'Remember me' })
    /* How long a session lives is the server's decision (6.3.1, PR #562): a
     *  box ticked by default would ask for the longer-lived session on every
     *  sign-in, without the reader ever choosing it. */
    expect(remember).toHaveAttribute('aria-checked', 'false')
    await user.click(remember)
    expect(remember).toHaveAttribute('aria-checked', 'true')
  })

  it('pairs the same labels with their English in an Arabic session', () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
      </Routes>,
      { route: '/login', language: 'ar' }
    )
    expect(screen.getByRole('checkbox', { name: 'تذكرني' })).toHaveTextContent('تذكرني · Remember me')
    expect(screen.getByRole('button', { name: 'تسجيل الدخول' })).toHaveTextContent('تسجيل الدخول · Sign in')
    expect(screen.getByRole('link', { name: 'إنشاء حساب' })).toHaveTextContent('إنشاء حساب · Create account')
  })

  it('says sign-in needs the live server, never developer wording, when no server is connected', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(email(), 'owner@salis.example')
    await user.type(password(), 'a-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByText(/Needs the live server/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/API configured|VITE_API_URL/)
  })
})
