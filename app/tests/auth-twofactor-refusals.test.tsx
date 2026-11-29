import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { TwoFactorVerification } from '@/screens/auth/VerificationScreens'
import { arabic, renderWithProviders } from './helpers/render'

/** The refusals of a live second factor (`D-TwoFactorVerification`) that
 *  `auth-twofactor-live.test.tsx` does not reach: a ticket the server has
 *  refused for good, the refusals said from their code, and what must never
 *  leave the request — the code, the ticket — reaching neither the console nor
 *  the page. The session is mocked the same way, so the screen's reading of
 *  each answer is what is under test. */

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

const TICKET = 'ticket-signed-by-the-password-step'
const EXPIRED = 'That sign-in has expired. Enter your password again.'
const WRONG_CODE = 'That code is not correct.'

function mount(options: { mfaToken?: string; language?: 'en' | 'ar' } = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      <Route path="/force-password-change" element={<h1>Change password first</h1>} />
      <Route path="/login" element={<h1>Sign-in screen</h1>} />
    </Routes>,
    {
      route: '/two-factor-verification',
      routerState: options.mfaToken ? { mfaToken: options.mfaToken } : undefined,
      language: options.language,
    },
  )
}

/** The one field, whichever language names it. */
const field = () => screen.getByTestId('one-time-code') as HTMLInputElement

async function typeCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.click(field())
  await user.keyboard(code)
}

beforeEach(() => {
  state.verifySecondFactor.mockReset()
})

describe('TwoFactorVerification (a ticket the server has refused for good)', () => {
  it('is said as written, ends the retries and offers the way back to the password', async () => {
    /* `redeem` in `server/src/auth/mfa.ts`: the same envelope code as a wrong
     * code, so the sentence is all that tells them apart. */
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: EXPIRED, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await typeCode(user, '123456')

    expect(await screen.findByText(EXPIRED)).toBeInTheDocument()
    expect(screen.queryByText(WRONG_CODE)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Verify' })).toBeNull()

    /* Nothing sent against a spent ticket can succeed, so nothing is sent. */
    await typeCode(user, '111111')
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('link', { name: 'Back to sign in' }))
    expect(await screen.findByText('Sign-in screen')).toBeInTheDocument()
  })

  it('says it in Arabic too, with the way back translated', async () => {
    /* The sentence reaches `t()` through a variable, so no gate checks that
     * the catalogue has it: this does. */
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: EXPIRED, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET, language: 'ar' })
    await typeCode(user, '123456')

    expect(await screen.findByText(arabic(EXPIRED))).toBeInTheDocument()
    expect(screen.queryByText(EXPIRED)).toBeNull()
    expect(screen.getByRole('link', { name: arabic('Back to sign in') })).toBeInTheDocument()
  })
})

describe('TwoFactorVerification (a refused redemption the ticket survives)', () => {
  it('says a lockout from its code, never the server’s seconds', async () => {
    state.verifySecondFactor.mockResolvedValue({
      ok: false,
      message: 'Too many incorrect codes. Try again in 840s.',
      code: 'rate_limited',
    })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await typeCode(user, '123456')

    expect(await screen.findByText('Too many attempts. Wait a minute and try again.')).toBeInTheDocument()
    expect(screen.queryByText(/840s/)).toBeNull()
    expect(field()).toHaveValue('')

    await typeCode(user, '111111')
    expect(state.verifySecondFactor).toHaveBeenLastCalledWith(TICKET, '111111')
  })

  it('says an unreachable server as such, not as a wrong code', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: 'The server could not be reached.', code: 'network' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await typeCode(user, '123456')

    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    expect(screen.queryByText(WRONG_CODE)).toBeNull()
  })

  it('says a wrong code in Arabic', async () => {
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET, language: 'ar' })
    await typeCode(user, '000000')

    expect(await screen.findByText(arabic(WRONG_CODE))).toBeInTheDocument()
    expect(screen.queryByText(WRONG_CODE)).toBeNull()
  })
})

describe('TwoFactorVerification (one redemption at a time)', () => {
  it('holds a second code while the first is with the server', async () => {
    let answer!: (value: unknown) => void
    state.verifySecondFactor.mockReturnValue(new Promise<unknown>((resolve) => {
      answer = resolve
    }))
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await typeCode(user, '123456')
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('button', { name: 'Verifying…' })).toBeDisabled()

    /* Correcting one digit re-completes the field; the server's attempt budget
     * is not something a second request should spend behind the first. */
    await user.keyboard('{Backspace}1')
    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)

    await act(async () => {
      answer({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    })
    expect(await screen.findByText(WRONG_CODE)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify' })).toBeEnabled()
    expect(field()).toHaveValue('')
  })
})

describe('TwoFactorVerification (what stays out of the page and the console)', () => {
  it('puts the code and the ticket in the request, and nowhere else', async () => {
    const printed = ['log', 'info', 'warn', 'error', 'debug'].map((method) => vi.spyOn(console, method as 'log'))
    state.verifySecondFactor.mockResolvedValue({ ok: false, message: WRONG_CODE, code: 'unauthenticated' })
    const user = userEvent.setup()
    mount({ mfaToken: TICKET })
    await typeCode(user, '000000')
    expect(await screen.findByText(WRONG_CODE)).toBeInTheDocument()

    expect(state.verifySecondFactor).toHaveBeenCalledTimes(1)
    expect(state.verifySecondFactor).toHaveBeenCalledWith(TICKET, '000000')
    const written = printed.flatMap((spy) => spy.mock.calls.flat().map((value) => String(value)))
    expect(written.filter((line) => line.includes(TICKET) || line.includes('000000'))).toEqual([])
    /* Not in an attribute, a hidden field or the DOM either. */
    expect(document.body.innerHTML).not.toContain(TICKET)
  })
})
