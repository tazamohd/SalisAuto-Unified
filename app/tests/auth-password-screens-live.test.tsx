import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { renderScreen, renderWithProviders } from './helpers/render'

/** Password recovery, with the API configured.
 *
 *  Two screens live here: the one that asks for a reset link
 *  (`/forgot-password`) and the one that takes the new password
 *  (`/reset-password`). Both post to the server and both have to be honest
 *  about three things — what was asked, what was refused, and what did not
 *  happen. A reset screen that says "check your email" when no mail went out,
 *  or "password updated" when the server refused, is worse than no screen.
 *
 *  The repository is mocked before the screens are imported because `LIVE` is
 *  decided when the module loads, and the mock has to be in place before
 *  that. Every response is a fresh `Response`, because a body can only be
 *  read once. */

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { ForgotPassword, ResetPassword } = await import('@/screens/auth/PasswordScreens')

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ForgotPassword — with the API configured', () => {
  it('spends no request on an empty address', async () => {
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))

    /* The form refuses an empty address before it asks the server anything. */
    expect(fetchMock).not.toHaveBeenCalled()
    /* And it does not claim a link was sent. */
    expect(screen.queryByText('Check your email')).toBeNull()
    /* Known gap, asserted as it stands: the screen's own guard returns without
     * saying anything (app/src/screens/auth/PasswordScreens.tsx:65), so there
     * is no alert of the app's own. In a browser the `required` attribute on
     * the field is what tells the reader; the screen itself is silent. */
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('posts the address to the password recovery route', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse(202, {
        message: 'If that address belongs to an account, a recovery link is on its way.',
        resendAfterSeconds: 60,
      })
    )
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/auth/forgot-password')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ email: 'owner@example.sa' })
  })

  it('answers the same way for an address that exists and one that does not', async () => {
    /* The server answers 202 with the same sentence either way
     * (server/src/auth/routes.ts:445), and the screen says the same thing
     * either way — so the screen cannot be used to find out whether an address
     * has an account. */
    fetchMock.mockImplementation(async () =>
      jsonResponse(202, {
        message: 'If that address belongs to an account, a recovery link is on its way.',
        resendAfterSeconds: 60,
      })
    )
    const user = userEvent.setup()
    const { unmount } = renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(
      screen.getByText('We sent a password reset link to your email address')
    ).toBeInTheDocument()
    const known = document.body.textContent
    unmount()

    renderScreen(ForgotPassword, { route: '/forgot-password' })
    await user.type(screen.getByLabelText('Email'), 'nobody@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(document.body.textContent).toBe(known)
  })

  it('shows a refused delivery and no confirmation that a link is on its way', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse(503, {
        error: { code: 'unavailable', message: 'The mail transport is not configured.' },
      })
    )
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The mail transport is not configured.'
    )
    expect(screen.queryByText('Check your email')).toBeNull()
    /* The address is still there, so the reader can try again. */
    expect(screen.getByLabelText('Email')).toHaveValue('owner@example.sa')
  })

  it('says the server could not be reached rather than claiming a link was sent', async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error('network down')
    })
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server could not be reached.'
    )
    expect(screen.queryByText('Check your email')).toBeNull()
  })
})

describe('ResetPassword — with the API configured', () => {
  it('posts the new password and the recovery token to the reset route', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse(200, {
        message: 'Your password has been changed and every session has been signed out.',
      })
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<h1>Sign in landed</h1>} />
      </Routes>,
      { route: '/reset-password?token=recovery-token-1' }
    )

    await user.type(screen.getByLabelText('New Password'), 'a-long-enough-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/auth/reset-password')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      token: 'recovery-token-1',
      password: 'a-long-enough-password',
    })
  })

  it('refuses a token the server says has expired, and reports nothing as changed', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse(400, {
        error: {
          code: 'bad_request',
          message: 'That recovery link is invalid or has expired.',
        },
      })
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<h1>Sign in landed</h1>} />
      </Routes>,
      { route: '/reset-password?token=expired-token' }
    )

    await user.type(screen.getByLabelText('New Password'), 'a-long-enough-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That recovery link is invalid or has expired.'
    )
    /* No success, and no move to the sign-in page: nothing was changed. */
    expect(screen.queryByText('Success')).toBeNull()
    expect(screen.queryByText('Sign in landed')).toBeNull()
    expect(screen.getByLabelText('New Password')).toHaveValue('a-long-enough-password')
  })

  it('refuses a token the server has already used, and a second attempt reports nothing as changed', async () => {
    /* The server answers a consumed token exactly as it answers an expired
     * one (server/src/auth/service.ts:2598) — the client cannot tell them
     * apart, so what is proved here is that neither is reported as a change,
     * and that trying again does not produce a second success. */
    fetchMock.mockImplementation(async () =>
      jsonResponse(400, {
        error: {
          code: 'bad_request',
          message: 'That recovery link is invalid or has expired.',
        },
      })
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<h1>Sign in landed</h1>} />
      </Routes>,
      { route: '/reset-password?token=used-token' }
    )

    await user.type(screen.getByLabelText('New Password'), 'a-long-enough-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That recovery link is invalid or has expired.'
    )

    await user.click(screen.getByRole('button', { name: 'Reset Password' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent(
      'That recovery link is invalid or has expired.'
    )
    expect(screen.queryByText('Success')).toBeNull()
    expect(screen.queryByText('Sign in landed')).toBeNull()
  })

  it('enforces the password length rule before it asks the server', async () => {
    const user = userEvent.setup()
    renderScreen(ResetPassword, { route: '/reset-password?token=recovery-token-1' })

    /* Eleven characters — one short of the rule the server enforces. */
    await user.type(screen.getByLabelText('New Password'), 'eleven-char')
    await user.type(screen.getByLabelText('Confirm Password'), 'eleven-char')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Must be at least 12 characters'
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says a link with no token needs a new one', async () => {
    const user = userEvent.setup()
    renderScreen(ResetPassword, { route: '/reset-password' })

    await user.type(screen.getByLabelText('New Password'), 'a-long-enough-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This link is missing its recovery token. Request a new reset link.'
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
