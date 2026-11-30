import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Navigate, Route, Routes } from 'react-router'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from './helpers/render'

/** Live OTP verification: the server's English refusal is mapped to catalogue
 *  copy, transport failures stay distinct, and auto-submit cannot overlap a
 *  manual submission. API_URL is read at module load, so it is substituted
 *  before the screen and SessionProvider are imported. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { OTPVerification } = await import('@/screens/auth/VerificationScreens')

const DESTINATION = '+966501234567'
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function mount(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <Routes>
      <Route
        path="/"
        element={<Navigate to="/otpverification" replace state={{ destination: DESTINATION }} />}
      />
      <Route path="/otpverification" element={<OTPVerification />} />
    </Routes>,
    { route: '/', language },
  )
}

const field = () => screen.getByTestId('one-time-code') as HTMLInputElement

describe('OTPVerification — live API', () => {
  it('maps the server refusal and attempts count into the reader’s language', async () => {
    /* A fresh response per call: the channel picker's availability read is a
     * fetch too, and a shared Response body can be read only once. */
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ error: { message: 'That code is not correct. 2 attempts left.' } }), {
          status: 400,
        }),
    )
    const user = userEvent.setup()
    mount('ar')

    await user.click(field())
    await user.keyboard('123456')

    const message = document.getElementById('otp-code-message')
    await vi.waitFor(() => {
      expect(message).toHaveTextContent(arabic('That code is not correct.'))
    })
    expect(message).toHaveTextContent(arabic('Attempts left'))
    expect(message).toHaveTextContent('2')
    expect(screen.queryByText(/That code is not correct\. 2 attempts left/)).toBeNull()
    expect(field()).toHaveValue('')
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/auth/verify-otp',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ destination: DESTINATION, otp: '123456' }),
      }),
    )
  })

  it('says a transport failure without exposing the thrown English error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const user = userEvent.setup()
    mount()

    await user.click(field())
    await user.keyboard('123456')

    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    expect(screen.queryByText(/Failed to fetch/)).toBeNull()
    expect(field()).toHaveValue('')
  })

  it('disables a second submit while the live request is pending', async () => {
    let resolveResponse!: (response: Response) => void
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveResponse = resolve
        }),
    )
    const user = userEvent.setup()
    mount()

    await user.click(field())
    await user.keyboard('123456')

    const verifying = await screen.findByRole('button', { name: 'Verifying…' })
    expect(verifying).toBeDisabled()
    await user.click(verifying)
    expect(verifyCalls()).toHaveLength(1)

    resolveResponse(new Response(JSON.stringify({ verified: true }), { status: 200 }))
    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(verifyCalls()).toHaveLength(1)
  })

  it('re-sends the code by the channel the reader picks, offering only what the server carries', async () => {
    fetchMock.mockImplementation(async (url: unknown) =>
      String(url).endsWith('/auth/providers')
        ? new Response(JSON.stringify({ providers: [], otpChannels: { sms: true, whatsapp: true, email: false } }))
        : new Response(JSON.stringify({ message: 'A one-time code has been sent.', resendAfterSeconds: 60 }), {
            status: 202,
          }),
    )
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      mount()
      const whatsapp = await screen.findByRole('radio', { name: 'WhatsApp' })
      await vi.advanceTimersByTimeAsync(61_000)
      await vi.waitFor(() => expect(whatsapp).toBeEnabled())
      await user.click(whatsapp)
      await user.click(screen.getByRole('button', { name: 'Resend Code' }))
      await vi.waitFor(() => expect(requestCalls()).toHaveLength(1))
      expect(JSON.parse((requestCalls()[0]?.[1] as RequestInit).body as string)).toEqual({
        channel: 'whatsapp',
        destination: DESTINATION,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('greys out WhatsApp when the server has no WhatsApp provider', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ providers: [], otpChannels: { sms: true, whatsapp: false, email: true } })),
    )
    mount()
    await screen.findByText('Channels that are greyed out are not set up on this server yet.')
    expect(screen.getByRole('radio', { name: 'WhatsApp' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Text message (SMS)' })).toBeChecked()
  })
})

function verifyCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/verify-otp'))
}

function requestCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/request-otp'))
}
