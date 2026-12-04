import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { ResetPassword } from '@/screens/auth/PasswordScreens'

/** Reset Password at phone width (390px). It posts a form and reads nothing,
 *  so what is shown is the save in flight, the success, and the refusal -
 *  against a stubbed `fetch`, so the request is the real one. */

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

describe('ResetPassword at 390px', () => {
  const NEW_PASSWORD = 'a-long-enough-new-password'

  async function setPassword() {
    const user = userEvent.setup()
    const view = renderWithProviders(<ResetPassword />, { route: '/reset-password?token=recovery-token' })
    await user.type(screen.getByLabelText('New Password'), NEW_PASSWORD)
    await user.type(screen.getByLabelText('Confirm Password'), NEW_PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Reset Password' }))
    return view
  }

  it('shows the save in flight, then reports every device signed out', async () => {
    const pending = deferred()
    fetchMock.mockReturnValueOnce(pending.promise)
    const { container } = await setPassword()

    expectPhoneFrame(container)
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/auth/reset-password')
    expect(JSON.parse(init.body as string)).toEqual({ token: 'recovery-token', password: NEW_PASSWORD })

    await act(async () => pending.release(json(200, { message: 'ok' })))
    expect(await screen.findByText('Password updated. Every device has been signed out.')).toBeInTheDocument()
  })

  it('shows the server refusal for a spent link', async () => {
    fetchMock.mockResolvedValueOnce(json(400, { error: { message: 'This reset link has expired.' } }))
    await setPassword()

    expect(await screen.findByRole('alert')).toHaveTextContent('This reset link has expired.')
    expect(screen.getByRole('button', { name: 'Reset Password' })).toBeEnabled()
  })
})
