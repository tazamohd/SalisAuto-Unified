import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ForgotPassword, ResetPassword } from '@/screens/auth/PasswordScreens'
import { arabic, renderScreen } from './helpers/render'

/** Password recovery in a build with no API behind it.
 *
 *  There is no server to send a recovery mail and no server to change a
 *  password on, so both screens have to say that rather than play the part:
 *  "check your email" for a mail nobody sent, and "password updated" for a
 *  password nobody changed, are the two lies this file exists to keep out.
 *
 *  The repository is not mocked here — `API_URL` is empty, which is what a
 *  build without a server looks like, and the screens decide from that. */

describe('ForgotPassword — a build with no API', () => {
  it('says plainly that no email was sent', async () => {
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password' })

    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This build has no API configured, so no email was sent. Recovery needs the server.'
    )
    /* No "check your email": nothing was sent. */
    expect(screen.queryByText('Check your email')).toBeNull()
    expect(screen.queryByText('We sent a password reset link to your email address')).toBeNull()
  })

  it('says the same in Arabic', async () => {
    const user = userEvent.setup()
    renderScreen(ForgotPassword, { route: '/forgot-password', language: 'ar' })

    await user.type(screen.getByLabelText(arabic('Email')), 'owner@example.sa')
    await user.click(screen.getByRole('button', { name: arabic('Send Reset Link') }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      arabic('This build has no API configured, so no email was sent. Recovery needs the server.')
    )
    expect(screen.queryByText(arabic('Check your email'))).toBeNull()
  })
})

describe('ResetPassword — a build with no API', () => {
  it('says plainly that no password was changed', async () => {
    const user = userEvent.setup()
    renderScreen(ResetPassword, { route: '/reset-password?token=recovery-token-1' })

    await user.type(screen.getByLabelText('New Password'), 'a-long-enough-password')
    await user.type(screen.getByLabelText('Confirm Password'), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This build has no API configured, so no password was changed. Recovery needs the server.'
    )
    /* No success, and the reader stays on the form with what they typed. */
    expect(screen.queryByText('Success')).toBeNull()
    expect(screen.getByLabelText('New Password')).toHaveValue('a-long-enough-password')
  })

  it('says the same in Arabic', async () => {
    const user = userEvent.setup()
    renderScreen(ResetPassword, { route: '/reset-password?token=recovery-token-1', language: 'ar' })

    await user.type(screen.getByLabelText(arabic('New Password')), 'a-long-enough-password')
    await user.type(screen.getByLabelText(arabic('Confirm Password')), 'a-long-enough-password')
    await user.click(screen.getByRole('button', { name: arabic('Reset Password') }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      arabic('This build has no API configured, so no password was changed. Recovery needs the server.')
    )
    expect(screen.queryByText(arabic('Success'))).toBeNull()
  })
})
