import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer sign-up after the texted code: an optional PIN sent with the code,
 *  and an optional passkey once the account is signed in. Both can be skipped
 *  and neither is ever required. */
const h = vi.hoisted(() => ({
  verify: vi.fn(),
  enrol: vi.fn(),
  requestCode: vi.fn(),
  passkeySupported: true,
  configured: true as boolean | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    API_URL: 'https://api.test',
    get publicApi() {
      return {
        registerCustomer: vi.fn(),
        verifyCustomer: (...args: unknown[]) => h.verify(...args),
        resendCustomerCode: vi.fn(),
      }
    },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/lib/passkeyEnrolment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/passkeyEnrolment')>()
  return { ...actual, passkeysSupported: () => h.passkeySupported, enrolPasskey: (...args: unknown[]) => h.enrol(...args) }
})

vi.mock('@/lib/customerSigning', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/customerSigning')>()
  return {
    ...actual,
    passkeyConfigured: () => Promise.resolve(h.configured),
    signingApi: { requestEnrolCode: (...args: unknown[]) => h.requestCode(...args) },
  }
})

const { CustomerRegister } = await import('@/screens/auth/CustomerRegister')
const { readPinDevice, forgetPinDevice } = await import('@/lib/customerSigning')
const { RepositoryError } = await import('@/data/repository')
const { writeSession, STORAGE_KEYS } = await import('@/lib/storage')

const PHONE = '+966 50 887 2201'
const session = (role = 'customer') => ({
  verified: true,
  accessToken: 'at',
  refreshToken: 'rt',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: { id: 'u1', email: 'noura@example.com', name: 'Noura', role, orgId: 'o1', branchId: null },
})

beforeEach(() => {
  h.verify.mockReset()
  h.enrol.mockReset()
  h.requestCode.mockReset()
  h.requestCode.mockResolvedValue({ challengeId: '01H', expiresAt: '2026-12-06', destination: '••• 201' })
  h.passkeySupported = true
  h.configured = true
  forgetPinDevice()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'no' } }), { status: 401 })),
  )
  /* Resume on the code step, as a reload would. */
  writeSession(STORAGE_KEYS.pendingRegistration, JSON.stringify({ garageId: 'garage-1', phone: PHONE }))
})
afterEach(() => vi.unstubAllGlobals())

const mount = () =>
  renderWithProviders(
    <Routes>
      <Route path="/customer-register" element={<CustomerRegister />} />
      <Route path="/customer-portal" element={<h1>Customer landed</h1>} />
      <Route path="/login" element={<h1>Login page</h1>} />
    </Routes>,
    { route: '/customer-register?garage=garage-1' },
  )

async function enterCode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Verification code'), '123456')
}

describe('Customer sign-up — the optional PIN', () => {
  it('is optional: the code alone verifies, with the session asked for and no PIN sent', async () => {
    const user = userEvent.setup()
    h.passkeySupported = false
    h.verify.mockResolvedValue(session())
    mount()
    await enterCode(user)
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    await waitFor(() => expect(h.verify).toHaveBeenCalledWith({ phone: PHONE, code: '123456', signIn: true }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
  })

  it('refuses a trivial PIN, a repeated digit or a run, before sending anything', async () => {
    const user = userEvent.setup()
    mount()
    await enterCode(user)
    for (const trivial of ['1111', '1234', '4321', '654321']) {
      await user.clear(screen.getByLabelText('PIN'))
      await user.type(screen.getByLabelText('PIN'), trivial)
      await user.type(screen.getByLabelText('Confirm PIN'), trivial)
      expect(screen.getByRole('alert')).toHaveTextContent('not all one digit')
      expect(screen.getByRole('button', { name: 'Verify and finish' })).toBeDisabled()
      await user.clear(screen.getByLabelText('Confirm PIN'))
    }
  })

  it('refuses a PIN that is not 4 to 6 digits, or not typed twice the same, before sending anything', async () => {
    const user = userEvent.setup()
    mount()
    await enterCode(user)
    const submit = screen.getByRole('button', { name: 'Verify and finish' })

    await user.type(screen.getByLabelText('PIN'), '12')
    expect(screen.getByRole('alert')).toHaveTextContent('A PIN is 4 to 6 digits.')
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText('PIN'), '37')
    expect(screen.getByRole('alert')).toHaveTextContent('Type the PIN again to confirm it.')
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText('Confirm PIN'), '1239')
    expect(screen.getByRole('alert')).toHaveTextContent('The two PINs do not match.')
    expect(submit).toBeDisabled()

    await user.clear(screen.getByLabelText('Confirm PIN'))
    await user.type(screen.getByLabelText('Confirm PIN'), '1237')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(submit).toBeEnabled()
    expect(h.verify).not.toHaveBeenCalled()
  })

  it('sends the PIN with the code and keeps the device token it is given', async () => {
    const user = userEvent.setup()
    h.passkeySupported = false
    h.verify.mockResolvedValue({
      ...session(),
      pinDevice: { deviceToken: 't'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' },
    })
    mount()
    await enterCode(user)
    await user.type(screen.getByLabelText('PIN'), '4826')
    await user.type(screen.getByLabelText('Confirm PIN'), '4826')
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    await waitFor(() =>
      expect(h.verify).toHaveBeenCalledWith({ phone: PHONE, code: '123456', signIn: true, pin: '4826' }),
    )
    await screen.findByRole('heading', { name: 'Customer landed' })
    expect(readPinDevice()?.deviceToken).toBe('t'.repeat(48))
  })

  it('falls back to the old hand-over to sign-in when the server opens no session', async () => {
    const user = userEvent.setup()
    h.verify.mockResolvedValue({ verified: true })
    mount()
    await enterCode(user)
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument()
  })
})

describe('Customer sign-up — the optional passkey', () => {
  async function toPasskeyStep() {
    const user = userEvent.setup()
    h.verify.mockResolvedValue(session())
    mount()
    await enterCode(user)
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    await screen.findByText('Skip the code next time')
    return user
  }

  it('can be skipped, and skipping lands on the portal with nothing enrolled', async () => {
    const user = await toPasskeyStep()
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
    expect(h.enrol).not.toHaveBeenCalled()
  })

  it('can be completed: the passkey is saved, then Continue lands on the portal', async () => {
    const user = await toPasskeyStep()
    h.enrol.mockResolvedValue({ id: 'cred-1' })
    await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
    await user.type(await screen.findByLabelText('One-time code'), '482913')
    await user.click(screen.getByRole('button', { name: 'Verify and add passkey' }))
    expect(await screen.findByText('Passkey saved')).toBeInTheDocument()
    expect(h.enrol).toHaveBeenCalledWith(expect.any(String), { challengeId: '01H', code: '482913' })
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
  })

  it('stays on the step with a plain sentence when the device step fails', async () => {
    const user = await toPasskeyStep()
    const { PasskeyDeviceError } = await import('@/lib/passkeyEnrolment')
    h.enrol.mockRejectedValue(new PasskeyDeviceError('cancelled'))
    await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
    await user.type(await screen.findByLabelText('One-time code'), '482913')
    await user.click(screen.getByRole('button', { name: 'Verify and add passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The passkey was not saved')
    expect(screen.getByRole('button', { name: 'Skip for now' })).toBeEnabled()
  })

  it('offers a new code after a short wait, and uses the new one', async () => {
    await toPasskeyStep()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      h.enrol.mockResolvedValue({ id: 'cred-1' })
      await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
      await user.type(await screen.findByLabelText('One-time code'), '111111')
      /* Right after a send the button waits out the cooldown. */
      expect(screen.getByRole('button', { name: /Resend code \(\d+s\)/ })).toBeDisabled()
      act(() => {
        vi.advanceTimersByTime(31_000)
      })
      h.requestCode.mockResolvedValue({ challengeId: '01J', expiresAt: '2026-12-06', destination: '••• 201' })
      await user.click(screen.getByRole('button', { name: 'Resend code' }))
      await waitFor(() => expect(h.requestCode).toHaveBeenCalledTimes(2))
      /* The old code is cleared; the new code goes with the new challenge. */
      expect(screen.getByLabelText('One-time code')).toHaveValue('')
      await user.type(screen.getByLabelText('One-time code'), '482913')
      await user.click(screen.getByRole('button', { name: 'Verify and add passkey' }))
      expect(await screen.findByText('Passkey saved')).toBeInTheDocument()
      expect(h.enrol).toHaveBeenCalledWith(expect.any(String), { challengeId: '01J', code: '482913' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('says passkeys are unavailable when the server refuses with 503', async () => {
    const user = await toPasskeyStep()
    h.enrol.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable' as never, 'WEBAUTHN_RP_ID is not set', { status: 503 }),
    )
    await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
    await user.type(await screen.findByLabelText('One-time code'), '482913')
    await user.click(screen.getByRole('button', { name: 'Verify and add passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Passkeys are not available on this service')
  })

  it('is not offered when the browser has no WebAuthn', async () => {
    const user = userEvent.setup()
    h.passkeySupported = false
    h.verify.mockResolvedValue(session())
    mount()
    await enterCode(user)
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
    expect(screen.queryByText('Skip the code next time')).toBeNull()
  })

  it('is not offered when the server says no relying party is configured', async () => {
    const user = userEvent.setup()
    h.configured = false
    h.verify.mockResolvedValue(session())
    mount()
    await enterCode(user)
    await user.click(screen.getByRole('button', { name: 'Verify and finish' }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
    expect(screen.queryByText('Skip the code next time')).toBeNull()
  })
})
