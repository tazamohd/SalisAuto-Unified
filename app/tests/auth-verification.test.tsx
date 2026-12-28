import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OTPVerification, TwoFactorVerification } from '@/screens/auth/VerificationScreens'
import { renderWithProviders } from './helpers/render'

/** The code screens used to be six loose boxes: no autofill from the SMS, no
 *  paste, and a button to press after typing the sixth digit. They are one
 *  field now, drawn as six cells. A verified code leads to the board's second
 *  state (`VerifyCode.dc.html`): the branch choice, drawn as not available
 *  because verifying a code opens no session and the server has no branch
 *  list to offer before sign-in. */

function mount(route: '/otpverification' | '/two-factor-verification') {
  return renderWithProviders(
    <Routes>
      <Route path="/otpverification" element={<OTPVerification />} />
      <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route }
  )
}

const field = () => screen.getByLabelText('Verification code') as HTMLInputElement
const localCode = () => screen.getByTestId('local-code').textContent ?? ''
const wrongCode = () => (localCode() === '000000' ? '111111' : '000000')

describe('OTPVerification', () => {
  it('is one numeric field the phone can autofill, pinned left-to-right', () => {
    mount('/otpverification')
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(field()).toHaveAttribute('inputmode', 'numeric')
    expect(field()).toHaveAttribute('autocomplete', 'one-time-code')
    expect(field()).toHaveAttribute('pattern', '[0-9]*')
    expect(field()).toHaveAttribute('maxlength', '6')
    expect(field()).toHaveAttribute('dir', 'ltr')
  })

  it('strips the punctuation an SMS pastes in', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    // Five digits, so the paste lands without tripping the auto-submit.
    await user.paste('482 91')
    expect(field().value).toBe('48291')
  })

  it('refuses letters', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.keyboard('4a8')
    expect(field().value).toBe('48')
  })

  it('ignores the overflow of a pasted code and verifies the first six digits', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.paste(`${localCode()}99`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose a branch' })).toBeInTheDocument()
  })

  it('verifies as soon as the sixth digit lands, then continues without promising a signed-in dashboard', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.keyboard(localCode())
    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(screen.queryByText('Dashboard landed')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /dashboard/i })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('draws the branch choice as not available instead of inventing branches', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.keyboard(localCode())
    const region = await screen.findByRole('group', { name: 'Branch · Not available yet' })
    expect(region).toHaveTextContent('the server has no branch choice before sign-in')
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('says a wrong code under the field, in the catalogue wording', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.keyboard(wrongCode())
    expect(await screen.findByText('That code is not correct.')).toBeInTheDocument()
    expect(document.getElementById('otp-code-message')).toHaveTextContent('That code is not correct.')
  })

  it('offers no WhatsApp send in a build with no API, where nothing could deliver it', () => {
    mount('/otpverification')
    expect(screen.queryByRole('radio', { name: 'WhatsApp' })).toBeNull()
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).toBeNull()
  })

  it('links back to sign-in to change the number', () => {
    mount('/otpverification')
    expect(screen.getByRole('link', { name: 'Change number' })).toHaveAttribute('href', '/login')
  })

  it('pairs Change number and Verify with their Arabic, and ties the message to the field', () => {
    mount('/otpverification')
    expect(screen.getByRole('link', { name: 'Change number' })).toHaveTextContent('Change number · تغيير الرقم')
    expect(screen.getByRole('button', { name: 'Verify' })).toHaveTextContent('Verify · تحقق')
    expect(field()).toHaveAccessibleDescription('0 / 6')
  })

  it('clears a rejected code so the next attempt starts empty', async () => {
    const user = userEvent.setup()
    mount('/otpverification')
    await user.click(field())
    await user.keyboard(wrongCode())
    await waitFor(() => expect(field().value).toBe(''))
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(field()).toHaveFocus()
    expect(screen.queryByText('Dashboard landed')).not.toBeInTheDocument()
  })

  it('throttles resend for a minute and announces the wait politely', () => {
    mount('/otpverification')
    const resend = screen.getByRole('button', { name: /Resend Code/ })
    expect(resend).toBeDisabled()
    // A clock, not "60s": the unit letter would be English on an Arabic page.
    expect(screen.getByTestId('resend-countdown')).toHaveTextContent('01:00')
    expect(screen.getByTestId('resend-countdown')).toHaveAttribute('dir', 'ltr')
    const live = document.querySelector('span[aria-live="polite"]')
    expect(live).toHaveTextContent('A new code can be requested when the timer ends.')
  })
})

describe('TwoFactorVerification', () => {
  it('auto-submits the authenticator code', async () => {
    const user = userEvent.setup()
    mount('/two-factor-verification')
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    await user.click(field())
    await user.keyboard(localCode())
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })
})
