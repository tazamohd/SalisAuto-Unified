import { afterEach, describe, expect, it, vi } from 'vitest'
import { Navigate, Route, Routes } from 'react-router'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccountLocked, SessionExpired } from '@/screens/auth/StatusScreens'
import { Splash, SPLASH_MS } from '@/screens/auth/Splash'
import { Login } from '@/screens/auth/Login'
import { REDUCED_MOTION_QUERY } from '@/lib/useReducedMotion'
import { renderWithProviders } from './helpers/render'

describe('AccountLocked', () => {
  /* Login opens this screen with the server's 429 `retry-after`; the
   * default lockout is LOGIN_LOCKOUT_SECONDS = 300. */
  function mount(state?: { retryAfterSeconds: number }) {
    return renderWithProviders(
      <Routes>
        <Route path="/" element={<Navigate to="/account-locked" replace state={state} />} />
        <Route path="/account-locked" element={<AccountLocked />} />
      </Routes>,
      { route: '/' }
    )
  }

  it('counts down the server lock time in mono mm:ss, pinned LTR, with a polite announcement', () => {
    mount({ retryAfterSeconds: 300 })
    const countdown = screen.getByTestId('lockout-countdown')
    expect(countdown).toHaveTextContent('05:00')
    expect(countdown).toHaveAttribute('dir', 'ltr')
    expect(countdown).toHaveAttribute('role', 'timer')
    expect(countdown.className).toContain('font-mono')

    const live = document.querySelector('[aria-live="polite"]')
    expect(live).toHaveTextContent('Unlocks in 05:00')
  })

  it('is live, not a static number', () => {
    vi.useFakeTimers()
    try {
      mount({ retryAfterSeconds: 300 })
      act(() => {
        vi.advanceTimersByTime(3000)
      })
      expect(screen.getByTestId('lockout-countdown')).toHaveTextContent('04:57')
    } finally {
      vi.useRealTimers()
    }
  })

  it('says sign-in is open again once the lock runs out', () => {
    vi.useFakeTimers()
    try {
      mount({ retryAfterSeconds: 2 })
      act(() => {
        vi.advanceTimersByTime(2000)
      })
      expect(screen.queryByTestId('lockout-countdown')).not.toBeInTheDocument()
      expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent('You can sign in again now.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('invents no unlock time it was not given', () => {
    mount()
    expect(screen.queryByTestId('lockout-countdown')).not.toBeInTheDocument()
    expect(document.body.textContent).toContain('Contact support to unlock your account.')
  })
})

describe('SessionExpired', () => {
  function mount(state?: { email: string }) {
    return renderWithProviders(
      <Routes>
        <Route path="/" element={<Navigate to="/session-expired" replace state={state} />} />
        <Route path="/session-expired" element={<SessionExpired />} />
        <Route path="/login" element={<Login />} />
      </Routes>,
      { route: '/' }
    )
  }

  it('shows the address the session belonged to and hands it to Login', async () => {
    const user = userEvent.setup()
    mount({ email: 'advisor@salis.example' })
    expect(screen.getByText('advisor@salis.example')).toHaveAttribute('dir', 'ltr')

    await user.click(screen.getByRole('link', { name: 'Sign In' }))
    expect((document.getElementById('email') as HTMLInputElement).value).toBe(
      'advisor@salis.example'
    )
  })

  it('says nothing about an address it was not given', () => {
    mount()
    expect(screen.queryByText('Signed in as')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login')
  })
})

describe('Splash', () => {
  const original = window.matchMedia

  afterEach(() => {
    window.matchMedia = original
    vi.useRealTimers()
  })

  function preferReducedMotion() {
    const base = window.matchMedia
    window.matchMedia = (query: string) =>
      query === REDUCED_MOTION_QUERY
        ? ({
            matches: true,
            media: query,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => true,
          } as unknown as MediaQueryList)
        : base(query)
  }

  function mount() {
    return renderWithProviders(
      <Routes>
        <Route path="/splash" element={<Splash />} />
        <Route path="/welcome" element={<h1>Welcome landed</h1>} />
      </Routes>,
      { route: '/splash' }
    )
  }

  it('animates by default', () => {
    mount()
    expect(screen.getByTestId('splash-stage').className).toContain('animate-fade-up')
  })

  it('skips the animation under reduced motion but still moves on after the same wait', () => {
    preferReducedMotion()
    vi.useFakeTimers()
    mount()
    expect(screen.getByTestId('splash-stage').className).not.toContain('animate-')

    act(() => {
      vi.advanceTimersByTime(SPLASH_MS - 100)
    })
    expect(screen.queryByText('Welcome landed')).not.toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByText('Welcome landed')).toBeInTheDocument()
  })
})
