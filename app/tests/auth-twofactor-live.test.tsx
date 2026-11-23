import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TwoFactorVerification } from '@/screens/auth/VerificationScreens'
import { renderWithProviders } from './helpers/render'

/** The second factor's live path (D-TwoFactorVerification). A password
 *  sign-in that met an enrolled TOTP factor lands here carrying the server's
 *  five-minute ticket; the screen redeems it through
 *  `POST /auth/2fa/verify` and adopts the session it returns. Without a
 *  ticket there is nothing left to verify, and the screen says so instead of
 *  accepting a code nothing could check — the refusal the old screen always
 *  gave, now reserved for the arrival that genuinely has no factor. */

const state = vi.hoisted(() => ({
  verifySecondFactor: vi.fn(),
}))

vi.mock('@/providers/SessionProvider', async (original) => {
  const actual = await original<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => ({ ...actual.useSession(), live: true, verifySecondFactor: state.verifySecondFactor }),
  }
})

function mount(initialState?: { mfaToken: string }) {
  return renderWithProviders(
    <Routes>
      <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      <Route path="/force-password-change" element={<h1>Change password first</h1>} />
    </Routes>,
    { route: '/two-factor-verification', routerState: initialState },
  )
}

const field = () => screen.getByLabelText('Verification code') as HTMLInputElement

beforeEach(() => {
  state.verifySecondFactor.mockReset()
})

describe('TwoFactorVerification (live, with a sign-in ticket)', () => {
  it('redeems the ticket through /auth/2fa/verify and lands the session', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: false })
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket-issued-by-the-password-sign-in' })

    await user.click(field())
    await user.keyboard('123456')

    expect(state.verifySecondFactor).toHaveBeenCalledWith('ticket-issued-by-the-password-sign-in', '123456')
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('routes a must-change-password redemption to the change-password screen', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: true })
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket' })

    await user.click(field())
    await user.keyboard('123456')

    expect(await screen.findByText('Change password first')).toBeInTheDocument()
  })

  it('shows the refusal beside the field and keeps the ticket for a retry', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: 'That code is not correct.', code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket' })

    await user.click(field())
    await user.keyboard('000000')

    expect(await screen.findByText('That code is not correct.')).toBeInTheDocument()
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)

    await user.click(field())
    await user.keyboard('111111')
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(2)
  })
})

describe('TwoFactorVerification (live, recovery code)', () => {
  it('accepts a recovery code the six-digit field cannot hold and sends it whole', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: false })
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket' })

    await user.click(screen.getByRole('button', { name: 'Use a recovery code instead' }))
    await user.type(screen.getByLabelText('Recovery code'), 'abcd2-efgh3')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(state.verifySecondFactor).toHaveBeenCalledWith('ticket', 'abcd2-efgh3')
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('refuses a short recovery code before asking the server', async () => {
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket' })

    await user.click(screen.getByRole('button', { name: 'Use a recovery code instead' }))
    await user.type(screen.getByLabelText('Recovery code'), 'abcd2{Enter}')

    expect(await screen.findByText('Enter the 10-character recovery code')).toBeInTheDocument()
    expect(state.verifySecondFactor).not.toHaveBeenCalled()
  })

  it('switches back to the authenticator code', async () => {
    const user = userEvent.setup()
    mount({ mfaToken: 'ticket' })

    await user.click(screen.getByRole('button', { name: 'Use a recovery code instead' }))
    await user.click(screen.getByRole('button', { name: 'Use the code from your authenticator app instead' }))
    expect(field()).toBeInTheDocument()
  })

  it('is not offered without a ticket, where no code can be checked', () => {
    mount()
    expect(screen.queryByRole('button', { name: 'Use a recovery code instead' })).toBeNull()
  })
})

describe('TwoFactorVerification (live, no ticket)', () => {
  it('says the factor is unavailable rather than accepting an unverifiable code', async () => {
    const user = userEvent.setup()
    mount()

    await user.click(field())
    await user.keyboard('123456')

    expect(await screen.findByText(/no authenticator has been enrolled/i)).toBeInTheDocument()
    expect(state.verifySecondFactor).not.toHaveBeenCalled()
  })
})

describe('TwoFactorVerification (live, expired ticket)', () => {
  it('says the sign-in expired, in Arabic, and links back to the password step', async () => {
    state.verifySecondFactor.mockResolvedValue({
      ok: false,
      message: 'That sign-in has expired. Enter your password again.',
      code: 'unauthenticated',
    })
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
        <Route path="/login" element={<h1>Password step</h1>} />
      </Routes>,
      { route: '/two-factor-verification', routerState: { mfaToken: 'stale-ticket' }, language: 'ar' },
    )

    await user.click(screen.getByLabelText('رمز التحقق'))
    await user.keyboard('123456')

    expect(await screen.findByText('انتهت صلاحية عملية الدخول هذه. أدخل كلمة المرور مرة أخرى.')).toBeInTheDocument()
    expect(state.verifySecondFactor).toHaveBeenCalledWith('stale-ticket', '123456')
    await user.click(screen.getByRole('link', { name: 'العودة للدخول' }))
    expect(await screen.findByText('Password step')).toBeInTheDocument()
  })
})
