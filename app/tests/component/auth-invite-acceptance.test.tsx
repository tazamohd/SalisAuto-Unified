import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { InviteAcceptance } from '@/screens/auth/InviteAcceptance'

/** Invite Acceptance at phone width (390px). It reads the invite when it
 *  opens, so it owes the three states of that read - loading, an error with a
 *  retry, and the invalid-or-expired empty answer - and then the accept
 *  itself, against a stubbed `fetch`. */

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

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

describe('InviteAcceptance at 390px', () => {
  const ROUTE = '/invite-acceptance?token=abc123'

  it('shows a loading state while the invite is read, then the invite', async () => {
    const pending = deferred()
    fetchMock.mockReturnValueOnce(pending.promise)
    const { container } = renderWithProviders(<InviteAcceptance />, { route: ROUTE })

    expectPhoneFrame(container)
    expect(screen.getByTestId('state-loading')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Loading invitation...')
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe('https://api.test/auth/invite/abc123')

    await act(async () => pending.release(json(200, { name: 'New Hire', email: 'new@example.com' })))
    expect(await screen.findByText('Set your password')).toBeInTheDocument()
    expect(screen.queryByTestId('state-loading')).not.toBeInTheDocument()
  })

  it('accepts the invite and confirms the password was set', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { name: 'New Hire', email: 'new@example.com' }))
      .mockResolvedValueOnce(json(200, { message: 'ok' }))
    const user = userEvent.setup()
    renderWithProviders(<InviteAcceptance />, { route: ROUTE })

    await screen.findByText('Set your password')
    await user.type(screen.getByLabelText('New password'), 'a-long-enough-new-password')
    await user.type(screen.getByLabelText('Confirm password'), 'a-long-enough-new-password')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    expect(await screen.findByText('Password set')).toBeInTheDocument()
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe('https://api.test/auth/invite/abc123/accept')
  })

  it('shows an error state with a retry when the invite cannot be read, and recovers', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(json(200, { name: 'New Hire', email: 'new@example.com' }))
    const user = userEvent.setup()
    renderWithProviders(<InviteAcceptance />, { route: ROUTE })

    expect(await screen.findByTestId('state-error')).toHaveTextContent("Couldn't load this invitation")
    /* A network failure is not a verdict on the link. */
    expect(screen.queryByText('Invalid invitation')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry/i }))
    expect(await screen.findByText('Set your password')).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  })

  it('shows the invalid-or-expired empty state when the server knows no such invite', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }))
    renderWithProviders(<InviteAcceptance />, { route: '/invite-acceptance?token=expired' })

    const empty = await screen.findByTestId('state-empty')
    expect(empty).toHaveTextContent('Invalid invitation')
    expect(empty).toHaveTextContent('That invite link is invalid or has expired.')
    expect(screen.getByRole('link', { name: 'Back to Sign In' })).toHaveAttribute('href', '/login')
  })

  it('shows the same empty state, without a request, when the link carries no token', () => {
    renderWithProviders(<InviteAcceptance />, { route: '/invite-acceptance' })
    expect(screen.getByTestId('state-empty')).toHaveTextContent('Invalid invitation')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
