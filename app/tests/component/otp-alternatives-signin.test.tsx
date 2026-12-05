import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Sign-in beside "send me a code": a passkey where the browser can run one,
 *  and a PIN only on a device a code already trusted. The code and password
 *  forms stay exactly where they were. API_URL is read at module load, so it
 *  is substituted before the screen is imported. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const assert = vi.hoisted(() => ({ run: vi.fn(), supported: true }))
vi.mock('@/lib/customerSigning', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/customerSigning')>()
  return {
    ...mod,
    passkeyAssertionSupported: () => assert.supported,
    assertPasskey: (...args: unknown[]) => assert.run(...args),
  }
})

const { Login } = await import('@/screens/auth/Login')
const { rememberPinDevice, forgetPinDevice } = await import('@/lib/customerSigning')

let fetchMock: ReturnType<typeof vi.fn>
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const tokens = (role: string) => ({
  accessToken: 'at',
  refreshToken: 'rt',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: { id: 'u1', email: 'a@b.sa', name: 'Noura', role, orgId: 'o1', branchId: null },
})

beforeEach(() => {
  assert.supported = true
  assert.run.mockReset()
  fetchMock = vi.fn(async (url: string) => {
    if (String(url).endsWith('/auth/providers')) return json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } })
    return json(401, { error: { code: 'unauthenticated', message: 'no' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  forgetPinDevice()
})
afterEach(() => {
  vi.unstubAllGlobals()
  forgetPinDevice()
})

const mount = () =>
  renderWithProviders(
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/customer-portal" element={<h1>Customer landed</h1>} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route: '/login' },
  )

const calls = (suffix: string) => fetchMock.mock.calls.filter(([url]) => String(url).endsWith(suffix))

describe('Login — passkey', () => {
  it('offers a passkey beside the code and password forms', async () => {
    mount()
    expect(await screen.findByRole('button', { name: 'Sign in with passkey' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument()
  })

  it('does not offer a passkey in a browser that cannot run one', () => {
    assert.supported = false
    mount()
    expect(screen.queryByRole('button', { name: 'Sign in with passkey' })).toBeNull()
  })

  it('signs in with the server’s challenge and assertion and lands on the role’s page', async () => {
    const user = userEvent.setup()
    assert.run.mockResolvedValue({ challengeId: 'ch1', response: { id: 'cred' } })
    fetchMock.mockImplementation(async (url: string) => {
      const path = String(url)
      if (path.endsWith('/auth/providers')) return json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } })
      if (path.endsWith('/auth/biometric/challenge')) return json(200, { challengeId: 'ch1', options: { challenge: 'abc' } })
      if (path.endsWith('/auth/biometric/verify')) return json(200, tokens('customer'))
      if (path.endsWith('/auth/me')) return json(200, {})
      return json(401, { error: { code: 'unauthenticated', message: 'no' } })
    })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with passkey' }))
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
    expect(JSON.parse(calls('/auth/biometric/verify')[0]![1].body as string)).toEqual({ challengeId: 'ch1', response: { id: 'cred' } })
  })

  it('says the check was cancelled and signs nobody in', async () => {
    const user = userEvent.setup()
    const { PasskeyDeviceError } = await import('@/lib/passkeyEnrolment')
    assert.run.mockRejectedValue(new PasskeyDeviceError('cancelled'))
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/biometric/challenge')
        ? json(200, { challengeId: 'ch1', options: { challenge: 'abc' } })
        : json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } }),
    )
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('cancelled or did not match')
    expect(calls('/auth/biometric/verify')).toHaveLength(0)
  })

  it('says passkeys are unavailable when the deployment has no relying party', async () => {
    const user = userEvent.setup()
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/biometric/challenge')
        ? json(503, { error: { code: 'external_dependency_unavailable', message: 'WEBAUTHN_RP_ID unset' } })
        : json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } }),
    )
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Passkey sign-in is not available on this service')
  })
})

describe('Login — PIN', () => {
  it('is not offered on a device that was never trusted', async () => {
    mount()
    await screen.findByRole('button', { name: 'Sign in with passkey' })
    expect(screen.queryByRole('button', { name: 'Sign in with PIN' })).toBeNull()
  })

  it('is offered on a trusted device, validates the PIN and sends the device token with it', async () => {
    const user = userEvent.setup()
    rememberPinDevice({ deviceToken: 'd'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' })
    fetchMock.mockImplementation(async (url: string) => {
      const path = String(url)
      if (path.endsWith('/auth/customer/pin/sign-in')) return json(200, tokens('customer'))
      if (path.endsWith('/auth/me')) return json(200, {})
      return json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } })
    })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with PIN' }))
    const field = screen.getByLabelText('Your PIN')
    const submit = screen.getAllByRole('button', { name: 'Sign In' }).at(-1)!
    await user.type(field, '12')
    expect(submit).toBeDisabled()
    await user.type(field, '34')
    expect(submit).toBeEnabled()
    await user.click(submit)
    expect(await screen.findByRole('heading', { name: 'Customer landed' })).toBeInTheDocument()
    expect(JSON.parse(calls('/auth/customer/pin/sign-in')[0]![1].body as string)).toEqual({
      deviceToken: 'd'.repeat(48),
      pin: '1234',
    })
  })

  it('refuses with one sentence and clears the PIN', async () => {
    const user = userEvent.setup()
    rememberPinDevice({ deviceToken: 'd'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' })
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/customer/pin/sign-in')
        ? json(401, { error: { code: 'unauthenticated', message: 'no' } })
        : json(200, { providers: [], otpChannels: { sms: true, whatsapp: true, email: false } }),
    )
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with PIN' }))
    await user.type(screen.getByLabelText('Your PIN'), '9999')
    await user.click(screen.getAllByRole('button', { name: 'Sign In' }).at(-1)!)
    expect(await screen.findByRole('alert')).toHaveTextContent('That PIN is not correct, or this device is no longer trusted')
    expect(screen.getByLabelText('Your PIN')).toHaveValue('')
  })

  it('forgets the device on request, which hides the PIN option', async () => {
    const user = userEvent.setup()
    rememberPinDevice({ deviceToken: 'd'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Sign in with PIN' }))
    await user.click(screen.getByRole('button', { name: 'Forget this device' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sign in with PIN' })).toBeNull())
  })
})
