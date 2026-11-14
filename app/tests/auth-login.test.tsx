import { describe, expect, it } from 'vitest'
import { Navigate, Route, Routes } from 'react-router-dom'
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
})
