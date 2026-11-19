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
    fetchMock.mockResolvedValue(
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
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveResponse(new Response(JSON.stringify({ verified: true }), { status: 200 }))
    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
