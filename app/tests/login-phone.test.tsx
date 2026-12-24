import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { renderWithProviders } from './helpers/render'

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')

let fetchMock: ReturnType<typeof vi.fn>

const tokenResponse = {
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: {
    id: 'owner-id',
    email: 'owner@example.sa',
    name: 'Workshop Owner',
    role: 'owner',
    baseRole: 'owner',
    orgId: 'org-id',
    branchId: 'branch-id',
    mustChangePassword: false,
  },
}

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers }))
}

function requestCall(path: string) {
  return fetchMock.mock.calls.find(([url]) => String(url).endsWith(path))
}

beforeEach(() => {
  fetchMock = vi.fn()
  fetchMock.mockImplementation((url: unknown) => {
    const path = String(url)
    if (path.endsWith('/auth/request-otp')) {
      return json({ message: 'A one-time code has been sent.', resendAfterSeconds: 60, transport: 'memory' }, 202)
    }
    if (path.endsWith('/auth/verify-otp')) return json(tokenResponse)
    if (path.endsWith('/auth/me')) {
      return json({ user: tokenResponse.user, entitlements: null, impersonation: null })
    }
    if (path.endsWith('/feature-flags')) return json({ flags: {} })
    return json({ error: { code: 'not_found', message: 'Not found.' } }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function mount() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route: '/login' },
  )
}

describe('Login — mobile OTP', () => {
  it('normalizes the number, sends a login code, and opens the returned session', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '055 123 4567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    const otpInput = await screen.findByLabelText('One-time code')
    const request = requestCall('/auth/request-otp')
    expect(JSON.parse((request?.[1] as RequestInit).body as string)).toEqual({
      channel: 'sms',
      destination: '+966551234567',
      locale: 'en',
      purpose: 'login',
    })

    await user.type(otpInput, '482910')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    expect(await screen.findByRole('heading', { name: 'Dashboard landed' })).toBeInTheDocument()
    const verification = requestCall('/auth/verify-otp')
    expect(JSON.parse((verification?.[1] as RequestInit).body as string)).toEqual({
      destination: '+966551234567',
      otp: '482910',
      purpose: 'login',
    })
  })

  it('hands an owed second factor to the code screen and opens no session', async () => {
    /* A texted code is one factor. An account with an authenticator gets the
     * same ticket a password sign-in does, and the reader lands on the code
     * screen rather than a dashboard (MfaChallenge, server/src/auth/service.ts). */
    const ticket = 'ticket-handed-over-by-the-phone-step'
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) =>
      String(url).endsWith('/auth/verify-otp')
        ? json({ mfaRequired: true, mfaToken: ticket, methods: ['totp', 'recovery_code'] })
        : base(url, init),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/two-factor-verification" element={<TicketProbe />} />
        <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      </Routes>,
      { route: '/login' },
    )
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '055 123 4567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('One-time code'), '482910')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))

    expect(await screen.findByTestId('ticket')).toHaveTextContent(ticket)
    expect(screen.queryByText('Dashboard landed')).toBeNull()
    expect(window.localStorage.getItem('salis-refresh')).toBeNull()
    expect(requestCall('/auth/me')).toBeUndefined()
  })

  it('validates the number without calling the API', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '1234')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText('Enter a valid mobile number, including the country code.')).toBeInTheDocument()
    /* The picker reads channel availability on mount; no code may be asked for. */
    expect(requestCall('/auth/request-otp')).toBeUndefined()
  })

  it('sends the login code by WhatsApp when the reader picks it', async () => {
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) =>
      String(url).endsWith('/auth/providers')
        ? json({ providers: [], otpChannels: { sms: true, whatsapp: true, email: true } })
        : base(url, init),
    )
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '0551234567')
    await user.click(await screen.findByRole('radio', { name: 'WhatsApp' }))
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText(/sent to your WhatsApp on/)).toBeInTheDocument()
    const request = requestCall('/auth/request-otp')
    expect(JSON.parse((request?.[1] as RequestInit).body as string)).toEqual({
      channel: 'whatsapp',
      destination: '+966551234567',
      locale: 'en',
      purpose: 'login',
    })
  })

  it('greys out a channel the server cannot carry and opens on one it can', async () => {
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) =>
      String(url).endsWith('/auth/providers')
        ? json({ providers: [], otpChannels: { sms: false, whatsapp: true, email: false } })
        : base(url, init),
    )
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    const sms = await screen.findByRole('radio', { name: 'Text message (SMS)' })
    await vi.waitFor(() => expect(sms).toBeDisabled())
    expect(screen.getByRole('radio', { name: 'WhatsApp' })).toBeChecked()
    expect(screen.getByText('Channels that are greyed out are not set up on this server yet.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '0551234567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await screen.findByLabelText('One-time code')
    const request = requestCall('/auth/request-otp')
    expect(JSON.parse((request?.[1] as RequestInit).body as string).channel).toBe('whatsapp')
  })

  it('explains an unconfigured SMS provider and keeps the number editable', async () => {
    fetchMock.mockImplementation((url: unknown) => {
      if (String(url).endsWith('/auth/request-otp')) {
        return json(
          { error: { code: 'external_dependency_unavailable', message: 'Provider credentials are missing.' } },
          503,
        )
      }
      return json({})
    })
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '+966551234567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText(/SMS delivery is not configured on this server/)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Mobile number' })).toHaveValue('+966551234567')
    expect(screen.queryByLabelText('One-time code')).not.toBeInTheDocument()
  })

  it('localizes a refused code instead of displaying the server sentence', async () => {
    fetchMock.mockImplementation((url: unknown) => {
      const path = String(url)
      if (path.endsWith('/auth/request-otp')) return json({ resendAfterSeconds: 60 }, 202)
      if (path.endsWith('/auth/verify-otp')) {
        return json({ error: { code: 'unauthenticated', message: 'That code is not correct. 4 attempts left.' } }, 401)
      }
      return json({})
    })
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '+966551234567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('One-time code'), '111111')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))

    expect(await screen.findByText('That phone number or code is not correct.')).toBeInTheDocument()
    expect(screen.queryByText(/4 attempts left/)).not.toBeInTheDocument()
  })

  it('renders the mobile flow and its validation in Arabic', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Login />, { route: '/login', language: 'ar' })
    await user.click(screen.getByRole('tab', { name: 'رقم الجوال' }))
    expect(screen.getByRole('textbox', { name: 'رقم الجوال' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'إرسال الرمز' }))
    expect(await screen.findByText('يرجى إدخال رقم الجوال.')).toBeInTheDocument()
  })
})

/** Stands in for the code screen: shows the ticket it was handed. */
function TicketProbe() {
  const state = useLocation().state as { mfaToken?: string } | null
  return <span data-testid="ticket">{state?.mfaToken}</span>
}
