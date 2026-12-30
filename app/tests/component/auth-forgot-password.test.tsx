import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { ForgotPassword } from '@/screens/auth/PasswordScreens'

/** Forgot Password at phone width (390px). It posts a form and reads nothing,
 *  so what is shown is the request in flight, the confirmation, and the
 *  refusal - against a stubbed `fetch`, so the request is the real one. */

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

vi.mock('@/providers/SessionProvider', async (original) => {
  const actual = await original<typeof import('@/providers/SessionProvider')>()
  return { ...actual, useSession: () => ({ ...actual.useSession(), live: true }) }
})

const PHONE = 390
const DESKTOP = 1280
const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  act(() => setViewportWidth(PHONE))
})

afterEach(() => {
  vi.unstubAllGlobals()
  act(() => setViewportWidth(DESKTOP))
})

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

/** A response the test releases when it chooses, so the waiting state can be
 *  read while the request is in flight. */
function deferred() {
  let release: (response: Response) => void = () => {}
  const promise = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

/** The bordered frame every auth card sits in drops its desktop width. */
function expectPhoneFrame(container: HTMLElement) {
  expect(container.innerHTML).toContain('max-w-full')
  expect(container.innerHTML).not.toContain('max-w-[420px]')
}

describe('ForgotPassword at 390px', () => {
  async function requestLink() {
    const user = userEvent.setup()
    const view = renderWithProviders(<ForgotPassword />, { route: '/forgot-password' })
    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }))
    return view
  }

  it('shows the request in flight, then confirms the email was sent', async () => {
    const pending = deferred()
    fetchMock.mockReturnValueOnce(pending.promise)
    const { container } = await requestLink()

    expectPhoneFrame(container)
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/auth/forgot-password')
    expect(JSON.parse(init.body as string)).toEqual({ email: 'owner@example.com' })

    await act(async () => pending.release(json(200, { message: 'ok' })))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
  })

  it("says why when the server refuses, and keeps the form", async () => {
    fetchMock.mockResolvedValueOnce(json(429, { error: { message: 'Too many requests. Try again later.' } }))
    await requestLink()

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests. Try again later.')
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeEnabled()
    expect(screen.queryByText('Check your email')).not.toBeInTheDocument()
  })
})
