import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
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

  /** Types the number, asks for a code and waits for the code field. */
  async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '0551234567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    return (await screen.findByLabelText('One-time code')) as HTMLInputElement
  }

  function refuseCodeWith(answer: () => Promise<Response>) {
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) =>
      String(url).endsWith('/auth/verify-otp') ? answer() : base(url, init),
    )
  }

  it('offers a new account on the phone tab too, as the board does', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Find a Garage' })).toHaveAttribute('href', '/find-a-garage')
    expect(screen.getByRole('button', { name: 'Send code' })).toHaveTextContent('Send code · إرسال الرمز')
  })

  it('says a number is well formed as it is typed, tied to the field', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    const phone = screen.getByRole('textbox', { name: 'Mobile number' })
    await user.type(phone, '055123')
    expect(screen.queryByText('The number looks right.')).toBeNull()
    await user.type(phone, '4567')
    expect(phone).toHaveAccessibleDescription('The number looks right.')
  })

  it('turns into the code screen: its own title, one autofill field, no tabs', async () => {
    const user = userEvent.setup()
    mount()
    const code = await toCodeStep(user)
    expect(screen.getByRole('heading', { level: 1, name: 'OTP Verification' })).toBeInTheDocument()
    expect(code).toHaveAttribute('autocomplete', 'one-time-code')
    expect(code).toHaveFocus()
    expect(code).toHaveAccessibleDescription(/\+966551234567/)
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Create account' })).toBeNull()
    expect(screen.getByText('We never ask for this code by phone.')).toBeInTheDocument()
  })

  it('says a refused code under the field, empties it and puts the reader back in it', async () => {
    refuseCodeWith(() => json({ error: { code: 'unauthenticated', message: 'x' } }, 401))
    const user = userEvent.setup()
    mount()
    const code = await toCodeStep(user)
    await user.type(code, '111111')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))

    await vi.waitFor(() =>
      expect(document.getElementById('otp-message')).toHaveTextContent('That phone number or code is not correct.'),
    )
    expect(code).toHaveValue('')
    expect(code).toHaveAttribute('aria-invalid', 'true')
    expect(code).toHaveFocus()
    await user.keyboard('2')
    expect(document.getElementById('otp-message')).toHaveTextContent('1 / 6')
  })

  it('keeps a code the server never judged, so it can be sent again', async () => {
    refuseCodeWith(() => Promise.reject(new TypeError('offline')))
    const user = userEvent.setup()
    mount()
    const code = await toCodeStep(user)
    await user.type(code, '482910')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    await vi.waitFor(() =>
      expect(document.getElementById('otp-message')).toHaveTextContent('The server could not be reached.'),
    )
    expect(code).toHaveValue('482910')
  })

  it('does not send a short code', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(await toCodeStep(user), '123')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    expect(document.getElementById('otp-message')).toHaveTextContent('Enter the six-digit code.')
    expect(requestCall('/auth/verify-otp')).toBeUndefined()
  })

  it('shows the wait as a clock and re-sends by the channel picked, without rewriting where the last code went', async () => {
    const base = fetchMock.getMockImplementation()!
    let wait = 60
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) => {
      if (String(url).endsWith('/auth/request-otp')) return json({ resendAfterSeconds: wait }, 202)
      if (String(url).endsWith('/auth/providers')) {
        return json({ providers: [], otpChannels: { sms: true, whatsapp: true, email: true } })
      }
      return base(url, init)
    })
    const user = userEvent.setup()
    const { unmount } = mount()
    await toCodeStep(user)
    expect(screen.getByTestId('resend-countdown')).toHaveTextContent('01:00')
    expect(screen.getByRole('button', { name: 'Resend Code' })).toBeDisabled()
    unmount()

    wait = 0
    mount()
    await toCodeStep(user)
    await user.click(screen.getByRole('radio', { name: 'WhatsApp' }))
    expect(screen.getByText(/sent to your mobile number/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Resend Code' }))
    expect(await screen.findByText(/sent to your WhatsApp on/)).toBeInTheDocument()
    expect(await screen.findByText('A new code is on its way.')).toBeInTheDocument()
    const sent = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/request-otp'))
    expect(JSON.parse((sent.at(-1)![1] as RequestInit).body as string).channel).toBe('whatsapp')
  })

  it('goes back to the number, kept for correcting', async () => {
    const user = userEvent.setup()
    mount()
    await toCodeStep(user)
    await user.click(screen.getByRole('button', { name: 'Change number' }))
    expect(screen.getByRole('textbox', { name: 'Mobile number' })).toHaveValue('+966551234567')
    expect(screen.getByRole('heading', { level: 1, name: 'Sign In' })).toBeInTheDocument()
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

describe('Login — a number with accounts in more than one organization', () => {
  const choice = {
    orgChoiceRequired: true,
    choiceToken: 'choice-ticket-handed-over-by-the-code-step',
    organizations: [
      { orgId: 'org-a', name: 'Alpha Workshop', nameAr: 'ورشة ألفا', role: 'owner' },
      { orgId: 'org-b', name: 'Beta Workshop', nameAr: null, role: 'customer' },
    ],
  }

  /** Answers the code with `choice` and the picked organization with `answer`. */
  function answering(answer: () => Promise<Response>) {
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) => {
      if (String(url).endsWith('/auth/verify-otp')) return json(choice)
      if (String(url).endsWith('/auth/verify-otp/organization')) return answer()
      return base(url, init)
    })
  }

  async function reachTheChoice() {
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
    await screen.findByRole('heading', { name: 'Choose an account' })
    return user
  }

  it('asks which one, with no session until it is answered', async () => {
    answering(() => json(tokenResponse))
    const user = await reachTheChoice()
    const offered = within(screen.getByRole('list', { name: /more than one account/ }))
    expect(offered.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByText(/more than one account/)).toHaveFocus()
    expect(window.localStorage.getItem('salis-refresh')).toBeNull()
    expect(requestCall('/auth/me')).toBeUndefined()

    await user.click(screen.getByRole('button', { name: /Beta Workshop.*Customer/ }))
    expect(await screen.findByRole('heading', { name: 'Dashboard landed' })).toBeInTheDocument()
    const picked = requestCall('/auth/verify-otp/organization')
    expect(JSON.parse((picked?.[1] as RequestInit).body as string)).toEqual({
      choiceToken: choice.choiceToken,
      orgId: 'org-b',
    })
  })

  it('goes on to the authenticator when the picked account has one', async () => {
    answering(() => json({ mfaRequired: true, mfaToken: 'second-ticket', methods: ['totp'] }))
    const user = await reachTheChoice()
    await user.click(screen.getByRole('button', { name: /Alpha Workshop/ }))
    expect(await screen.findByTestId('ticket')).toHaveTextContent('second-ticket')
  })

  it('returns to the code step when the ticket is no longer good', async () => {
    answering(() => json({ error: { code: 'unauthenticated', message: 'Expired.' } }, 401))
    const user = await reachTheChoice()
    await user.click(screen.getByRole('button', { name: /Alpha Workshop/ }))
    expect(await screen.findByText('That sign-in has expired. Request a new code.')).toBeInTheDocument()
    expect(screen.getByLabelText('One-time code')).toHaveValue('')
    expect(screen.queryByText('Alpha Workshop')).toBeNull()
  })

  it('keeps the list when the server cannot be reached', async () => {
    answering(() => Promise.reject(new TypeError('offline')))
    const user = await reachTheChoice()
    await user.click(screen.getByRole('button', { name: /Alpha Workshop/ }))
    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Beta Workshop/ })).toBeEnabled()
  })

  it('never adopts a choice it cannot read as a session', async () => {
    const base = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url: unknown, init?: RequestInit) =>
      String(url).endsWith('/auth/verify-otp') ? json({ orgChoiceRequired: true }) : base(url, init),
    )
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('tab', { name: 'Mobile number' }))
    await user.type(screen.getByRole('textbox', { name: 'Mobile number' }), '055 123 4567')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('One-time code'), '482910')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Verify and sign in' })).toBeEnabled())
    expect(screen.queryByText('Dashboard landed')).toBeNull()
    expect(requestCall('/auth/me')).toBeUndefined()
  })
})
