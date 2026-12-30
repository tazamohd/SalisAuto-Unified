import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { TwoFactorVerification } from '@/screens/auth/VerificationScreens'
import { arabic, renderWithProviders } from './helpers/render'

/** The recovery entry of the second factor (`D-TwoFactorVerification`).
 *
 *  A recovery code is ten characters, `xxxxx-xxxxx` (`generateRecoveryCodes`,
 *  `server/src/auth/totp.ts`), and `POST /auth/2fa/verify` takes it through
 *  the same `code` field as an authenticator code, comparing it lower-cased
 *  and without the dash. So nothing new crosses the wire: `verifySecondFactor`
 *  is called with the ticket and what was typed, and the session is mocked the
 *  way `auth-twofactor-live.test.tsx` mocks it. What is under test is the
 *  entry itself — when it is offered, what it sends, and what it says. */

const state = vi.hoisted(() => ({
  verifySecondFactor: vi.fn(),
  /* The session is live unless a test says otherwise: the fixture build is
   * one of the places the entry must not appear. */
  live: true,
}))

vi.mock('@/providers/SessionProvider', async (original) => {
  const actual = await original<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => ({ ...actual.useSession(), live: state.live, verifySecondFactor: state.verifySecondFactor }),
  }
})

const TICKET = 'ticket-signed-by-the-password-step'
const RECOVERY_CODE = 'abcde-fghjk'
const SHORT = 'Enter the 10 characters of your recovery code.'
const WRONG_CODE = 'That code is not correct.'

function mount(options: { mfaToken?: string; language?: 'en' | 'ar' } = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      <Route path="/force-password-change" element={<h1>Change password first</h1>} />
    </Routes>,
    {
      route: '/two-factor-verification',
      routerState: options.mfaToken ? { mfaToken: options.mfaToken } : undefined,
      language: options.language,
    },
  )
}

const recoveryField = () => screen.getByLabelText('Recovery code') as HTMLInputElement
const authenticatorField = () => screen.getByTestId('one-time-code') as HTMLInputElement
const switchToRecovery = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Use a recovery code' }))

beforeEach(() => {
  state.verifySecondFactor.mockReset()
  state.live = true
})

describe('TwoFactorVerification (the recovery entry)', () => {
  it('is offered only where it can work', () => {
    /* A live API and a ticket still standing. */
    const withTicket = mount({ mfaToken: TICKET })
    expect(screen.getByRole('button', { name: 'Use a recovery code' })).toBeInTheDocument()
    withTicket.unmount()

    /* No ticket: nothing can be checked, so there is nothing to switch to. */
    const withoutTicket = mount()
    expect(screen.queryByRole('button', { name: 'Use a recovery code' })).toBeNull()
    withoutTicket.unmount()

    /* The fixture build has no server to check a recovery code against. */
    state.live = false
    mount({ mfaToken: TICKET })
    expect(screen.queryByRole('button', { name: 'Use a recovery code' })).toBeNull()
  })

  it('switches to one field for the code, and back to the six cells', async () => {
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    expect(authenticatorField()).toBeInTheDocument()

    await switchToRecovery(user)
    expect(recoveryField()).toHaveFocus()
    expect(screen.queryByTestId('one-time-code')).toBeNull()
    expect(screen.getByText('Enter a recovery code you saved when you turned on two-factor authentication.')).toBeInTheDocument()
    /* The 30-second hint is about the other kind of code. */
    expect(screen.queryByText('Code refreshes every 30 seconds')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Use an authenticator code' }))
    expect(authenticatorField()).toHaveFocus()
    expect(screen.queryByLabelText('Recovery code')).toBeNull()
    expect(screen.getByText('Code refreshes every 30 seconds')).toBeInTheDocument()
  })

  it('forgets what was typed and what was refused of it when it switches', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await user.click(authenticatorField())
    await user.keyboard('000000')
    expect(await screen.findByText(WRONG_CODE)).toBeInTheDocument()

    await switchToRecovery(user)
    expect(screen.queryByText(WRONG_CODE)).toBeNull()
    await user.type(recoveryField(), 'abc')
    await user.click(screen.getByRole('button', { name: 'Use an authenticator code' }))
    expect(authenticatorField()).toHaveValue('')
  })

  it('sends a recovery code with the ticket and lands the session', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: false })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.keyboard(`${RECOVERY_CODE}{Enter}`)

    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)
    expect(state.verifySecondFactor).toHaveBeenCalledWith(TICKET, RECOVERY_CODE)
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('takes the code in capitals or without its dash, as typed', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: false })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.keyboard('  ABCDEFGHJK  ')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    /* The server lower-cases it and drops the dash; the field sends what was typed. */
    expect(state.verifySecondFactor).toHaveBeenCalledWith(TICKET, 'ABCDEFGHJK')
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('refuses a code of the wrong length before anything is sent', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: false })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.type(recoveryField(), 'abcde-fgh')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText(SHORT)).toBeInTheDocument()
    expect(recoveryField()).toHaveAttribute('aria-invalid', 'true')
    expect(state.verifySecondFactor).not.toHaveBeenCalled()

    /* Typing clears the refusal; the right length then goes through. */
    await user.type(recoveryField(), 'jk')
    expect(screen.queryByText(SHORT)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(state.verifySecondFactor).toHaveBeenLastCalledWith(TICKET, RECOVERY_CODE)
  })

  it('says a used or unknown code is not correct, and keeps the ticket for another', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.type(recoveryField(), RECOVERY_CODE)
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText(WRONG_CODE)).toBeInTheDocument()
    expect(screen.queryByText(SHORT)).toBeNull()
    expect(recoveryField()).toHaveValue('')

    await user.type(recoveryField(), 'zzzzz-zzzzz')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(2)
    expect(state.verifySecondFactor).toHaveBeenLastCalledWith(TICKET, 'zzzzz-zzzzz')
  })

  it('routes a redemption that must change the password to that screen', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: true, role: 'owner', mustChangePassword: true })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.type(recoveryField(), RECOVERY_CODE)
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText('Change password first')).toBeInTheDocument()
  })

  it('is withdrawn once the ticket is spent', async () => {
    const expired = 'That sign-in has expired. Enter your password again.'
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: expired, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.type(recoveryField(), RECOVERY_CODE)
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(await screen.findByText(expired)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Use an authenticator code' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toBeInTheDocument()
  })

  it('names the entry, the field and the refusal in Arabic', async () => {
    const user = userEvent.setup()
    mount({ mfaToken: TICKET, language: 'ar' })
    await user.click(screen.getByRole('button', { name: arabic('Use a recovery code') }))
    expect(screen.getByLabelText(arabic('Recovery code'))).toHaveFocus()
    expect(screen.getByText(arabic('Enter a recovery code you saved when you turned on two-factor authentication.'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Use an authenticator code') })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: arabic('Verify') }))
    expect(await screen.findByText(arabic(SHORT))).toBeInTheDocument()
    expect(screen.queryByText(SHORT)).toBeNull()
  })

  it('keeps the recovery code out of the console and the page', async () => {
    const printed = ['log', 'info', 'warn', 'error', 'debug'].map((method) => vi.spyOn(console, method as 'log'))
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await switchToRecovery(user)
    await user.type(recoveryField(), RECOVERY_CODE)
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText(WRONG_CODE)).toBeInTheDocument()

    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)
    const written = printed.flatMap((spy) => spy.mock.calls.flat().map((value) => String(value)))
    expect(written.filter((line) => line.includes(RECOVERY_CODE) || line.includes(TICKET))).toEqual([])
    /* Not in an attribute or a hidden field: the field is cleared, and holds only what is typed. */
    expect(document.body.innerHTML).not.toContain(TICKET)
    expect(document.body.innerHTML).not.toContain(RECOVERY_CODE)
  })
})
